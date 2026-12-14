'use strict';
// All times are local IST. The simulator generates exogenous inputs, never real telemetry.
const Sun = (() => {
    const climate = [[5.51, 22.8], [6.20, 25.1], [6.39, 27.7], [6.11, 28.4], [5.58, 26.6], [4.55, 24.5], [4.14, 23.8], [4.36, 23.7], [4.97, 23.9], [4.72, 23.8], [4.62, 22.8], [4.88, 22]];
    const H = Array.from({ length: 24 }, (_, i) => i), sum = a => a.reduce((x, y) => x + y, 0), clip = (x, a, b) => Math.max(a, Math.min(b, x));
    const date = d => new Date(Date.UTC(2025, 0, d)), iso = d => date(d).toISOString().slice(0, 10);
    const defaults = { day: 360, tank: 18, pv: 20, load: 5, mode: 'normal', split: true, source: true, level: true, manual: false };
    const draw = [1, 1, 1, 1, 1, 2, 5, 9, 9, 6, 4, 4, 8, 7, 4, 4, 3, 4, 7, 7, 5, 4, 2, 1];
    const shape = H.map(h => Math.max(0, Math.sin((h - 5.5) * Math.PI / 12)) ** 1.6);
    const names = ['hour', 'GHI', 'temperatureForecast', 'cloudForecast', 'occupancyPlan', 'weekend', 'sunHeightProxy', 'demandProfile'];
    function sample(p, seed = 8753) {
        let s = (seed + Math.imul(p.day, 0x9e3779b9)) >>> 0;
        function rnd() { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
        const [g, t] = climate[date(p.day).getUTCMonth()], weekend = +(date(p.day).getUTCDay() % 6 === 0);
        let occ = (weekend ? .58 : .86) + .14 * rnd(), actualOcc = clip(occ + .22 * (rnd() - .5), .2, 1);
        let front = 8 + 8 * rnd(), depth = .2 + .75 * rnd(), width = .7 + 1.6 * rnd(), cover = rnd() * .32;
        let trueFront = front + 3 * (rnd() - .5), trueDepth = clip(depth + .5 * (rnd() - .5), 0, 1);
        let heat = 5 * (rnd() - .5), rush = .8 + .4 * rnd();
        let rows = H.map(h => {
            let sun = shape[h], temp = t + heat + 5 * Math.cos((h - 14) * Math.PI / 12);
            let cloud = (c, d) => clip(cover + d * Math.exp(-.5 * ((h - c) / width) ** 2), 0, 1);
            let cf = cloud(front, depth), ca = clip(cloud(trueFront, trueDepth) + .2 * (rnd() - .5), 0, 1);
            if (p.mode === 'cloud' && h >= 10 && h <= 13)
                ca = 1;
            let daytime = h >= 8 && h < 17, profile = daytime ? 1 : .55;
            let use = draw[h] * (.88 + .24 * rnd()) * (h <= 9 ? rush * (p.mode === 'rush' ? 1.75 : 1) : 1) * (h >= 10 && h <= 16 ? .5 + .6 * actualOcc : 1);
            let base = p.load * profile * (daytime ? .36 + .74 * actualOcc : 1) * (h === 12 || h === 13 ? 1.23 : 1) * (.94 + .12 * rnd());
            let actual = clip(p.pv * g * sun / sum(shape) * .80 * (1 - .8 * ca) * (1 - .004 * (temp - 25)), 0, p.pv);
            return { h, x: [h, g, temp, cf, occ, weekend, sun, draw[h]], actual, base, use, instantPV: clip(actual * (.87 + .26 * rnd()), 0, p.pv), instantLoad: base * (.9 + .2 * rnd()) };
        });
        let total = sum(rows.map(r => r.use));
        rows.forEach(r => r.use = 16 * r.use / total);
        return rows;
    }
    function predict(model, x) {
        let y = model.base;
        for (let t of model.trees) {
            while (Array.isArray(t))
                t = x[t[0]] <= t[1] ? t[2] : t[3];
            y += t;
        }
        return y;
    }
    function forecast(p, models, seed) {
        let rows = sample(p, seed);
        for (let r of rows) {
            r.solar = r.x[6] === 0 ? 0 : clip(predict(models[0], r.x) * p.pv / 20, 0, p.pv);
            r.load = Math.max(0, predict(models[1], r.x) * p.load / 5);
            r.water = Math.max(.04, predict(models[2], r.x));
        }
        let total = sum(rows.map(r => r.water));
        for (let r of rows)
            r.water *= 16 / total;
        return rows;
    }
    const need = (pv, load) => clip(6 - Math.max(0, pv - load), 0, 6);
    const limits = (x) => x >= 4 - 1e-7 && x <= 34 + 1e-7;
    function inspect(rows, p, slots) {
        let volume = p.tank, min = volume, max = volume, grid = 0, levels = [], energy = [];
        for (let r of rows) {
            let on = slots.includes(r.h), k = on ? need(r.actual, r.base) : 0;
            grid += k;
            volume += (on ? 8 : 0) - r.use;
            min = Math.min(min, volume);
            max = Math.max(max, volume);
            levels.push(volume);
            energy.push(k);
        }
        return { slots, min, max, grid, levels, energy, safe: slots.length === 2 && limits(min) && limits(max) && Math.abs(volume - p.tank) < 1e-6 };
    }
    // Independent conservative bounds from allowed profile weights, not future readings.
    // At h we know the remaining quota. Include a possible rush even in normal mode.
    function drawBounds(rows, h, remaining, count = 1) {
        let lower = [], upper = [];
        for (let i = h; i < 24; i++) {
            let occ = rows[i].x[4];
            lower.push(draw[i] * .88 * (i <= 9 ? .8 : i <= 16 ? .5 + .6 * clip(occ - .11, .2, 1) : 1));
            upper.push(draw[i] * 1.12 * (i <= 9 ? 1.2 * 1.75 : i <= 16 ? .5 + .6 * clip(occ + .11, .2, 1) : 1));
        }
        let lo = sum(lower), hi = sum(upper);
        let l = sum(lower.slice(0, count)), u = sum(upper.slice(0, count));
        return [remaining * l / (l + hi - u), remaining * u / (u + lo - l)];
    }
    function choose(p, rows, h, volume, done, live) {
        // At hour h only current power and past water readings are known.
        let left = 2 - done.length, rest = rows.slice(h), remaining = 16 + volume - p.tank - 8 * done.length;
        let expected = sum(rest.map(r => r.water)), normal = rest.map(r => r.water * remaining / expected);
        let stressed = normal.map((x, i) => x * (h + i < 10 ? 1.25 : 1)), scale = remaining / sum(stressed);
        stressed = stressed.map(x => x * scale);
        let now = rows[h], prices = rest.map((r, i) => {
            let weight = live ? Math.pow(.5, i) : 0;
            return need(r.x[6] === 0 ? 0 : clip(r.solar + weight * (now.instantPV - now.solar), 0, p.pv), Math.max(0, r.load + weight * (now.instantLoad - now.load)));
        });
        let [least, most] = drawBounds(rows, h, remaining);
        let [leastTwo, mostTwo] = drawBounds(rows, h, remaining, 2);
        let all = [], best = null;
        function check(extra) {
            let slots = done.concat(extra);
            let a = volume, b = volume, min = a, max = a, grid = 0;
            for (let i = 0; i < rest.length; i++) {
                let on = extra.includes(i + h);
                a += 8 * on - normal[i];
                b += 8 * on - stressed[i];
                min = Math.min(min, a, b);
                max = Math.max(max, a, b);
                if (on)
                    grid += prices[i];
            }
            let start = volume + (extra.includes(h) ? 8 : 0);
            let locked = !p.split && extra.length === 2 && extra[0] === h;
            let safe = (!locked || (limits(volume + 16 - leastTwo) && limits(volume + 16 - mostTwo))) && limits(min) && limits(max) && limits(start - least) && limits(start - most), gap = slots[1] - slots[0], score = grid + (gap > 1 ? .15 : 0);
            let v = { slots, grid, min, max, safe, score, gap };
            all.push(v);
            if (safe && (!best || score < best.score - 1e-8 || (Math.abs(score - best.score) < 1e-8 && (gap < best.gap || gap === best.gap && Math.abs(slots[0] - 12) < Math.abs(best.slots[0] - 12)))))
                best = v;
        }
        if (left === 2) {
            for (let i = h; i < 23; i++)
                for (let j = i + 1; j < 24 && (p.split || j === i + 1); j++)
                    check([i, j]);
        }
        if (left === 1) {
            for (let i = h; i < 24; i++)
                if (p.split || i === done[0] + 1)
                    check([i]);
        }
        return { best, all };
    }
    function run(p, rows) {
        let block = !p.source ? 'Source water unavailable' : !p.level ? 'Level reading unavailable' : p.manual ? 'Manual override active' : !limits(p.tank) ? 'Initial volume outside limits' : '';
        if (block)
            return { blocked: block };
        let plan = choose(p, rows, 0, p.tank, [], false);
        if (!plan.best)
            return { blocked: 'No feasible day-ahead plan' };
        let done = [], log = [], volume = p.tank;
        for (let h = 0; h < 24; h++) {
            let pick = done.length === 2 ? null : choose(p, rows, h, volume, done, true).best;
            if (!pick && done.length < 2)
                return { blocked: 'No feasible continuation at ' + h + ':00', log };
            let on = !!pick && pick.slots.includes(h);
            log.push({ h, start: volume, slots: pick ? pick.slots : done.slice(), on, remaining: pick ? pick.grid : 0 });
            if (on)
                done.push(h);
            volume += 8 * on - rows[h].use;
            if (!limits(volume))
                return { blocked: 'Tank limit breached after hour ' + h, log };
        }
        return { plan, log, mpc: inspect(rows, p, done), ahead: inspect(rows, p, plan.best.slots), noon: inspect(rows, p, [12, 13]), eve: inspect(rows, p, [18, 19]) };
    }
    return { sample, forecast, run, choose, inspect, need, defaults, date, iso, climate, H, sum, names, limits, predict };
})();
if (typeof module !== 'undefined')
    module.exports = Sun;
