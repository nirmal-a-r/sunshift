const S = require('../public/engine'), M = require('../public/models'), fs = require('fs'), assert = require('node:assert/strict');
const rows = [['date', 'sample', ...S.names, 'pv_kW', 'building_kW', 'draw_m3', 'start_pv_kW', 'start_load_kW', 'forecast_pv_kW', 'forecast_load_kW', 'forecast_draw_m3', 'MPC_on', 'end_m3', 'pump_grid_kWh']];
const days = Array.from({ length: 365 }, (_, i) => S.forecast({ ...S.defaults, day: i + 1 }, M));
let costs = Array(23).fill(0);
for (let d of days.slice(0, 273))
    for (let j = 0; j < 23; j++) {
        let t = S.inspect(d, S.defaults, [j, j + 1]);
        costs[j] += t.safe ? t.grid : Infinity;
    }
let fixed = costs.indexOf(Math.min(...costs));
let table = [['date', 'noon_kWh', 'fixed_kWh', 'ahead_kWh', 'mpc_kWh', 'min_m3', 'max_m3', 'start1', 'start2', 'revised']];
let metrics = () => ({ noon: 0, fixed: 0, ahead: 0, mpc: 0, loss: 0, changes: 0, split: 0, minimum: 34, maximum: 0 });
let err = [0, 0, 0], week = [], summary = metrics();
function record(t, r, d, p) {
    assert(!r.blocked, r.blocked);
    let q = S.inspect(d, p, [fixed, fixed + 1]);
    for (let [k, s] of Object.entries({ noon: r.noon, fixed: q, ahead: r.ahead, mpc: r.mpc })) {
        assert(s.safe);
        t[k] += s.grid;
    }
    t.loss += r.mpc.grid > q.grid + 1e-6;
    t.changes += String(r.ahead.slots) !== String(r.mpc.slots);
    t.split += r.mpc.slots[1] > r.mpc.slots[0] + 1;
    t.minimum = Math.min(t.minimum, r.mpc.min);
    t.maximum = Math.max(t.maximum, r.mpc.max);
    return q;
}
for (let i = 0; i < 365; i++) {
    let d = days[i], p = { ...S.defaults, day: i + 1 }, test = i >= 273, r = S.run(p, d);
    assert(!r.blocked);
    assert(Math.abs(S.sum(d.map(t => t.use)) - 16) < 1e-7);
    if (test) {
        let q = record(summary, r, d, p);
        table.push([S.iso(i + 1), r.noon.grid, q.grid, r.ahead.grid, r.mpc.grid, r.mpc.min, r.mpc.max, ...r.mpc.slots, +(String(r.ahead.slots) !== String(r.mpc.slots))]);
    }
    for (let o of d) {
        if (test) {
            err[0] += Math.abs(o.actual - o.solar) / 1104;
            err[1] += Math.abs(o.base - o.load) / 2208;
            err[2] += Math.abs(o.use - o.water) / 2208;
        }
        rows.push([S.iso(i + 1), test ? 'test' : 'train', ...o.x, o.actual, o.base, o.use, o.instantPV, o.instantLoad, o.solar, o.load, o.water, +r.log[o.h].on, r.mpc.levels[o.h], r.mpc.energy[o.h]]);
    }
}
let repeats = [];
for (let seed of [44, 71, 2026, 6501, 9001]) {
    let t = metrics();
    for (let day = 274; day <= 365; day++) {
        let p = { ...S.defaults, day }, d = S.forecast(p, M, seed);
        record(t, S.run(p, d), d, p);
    }
    repeats.push({ seed, ...t });
}
const report = { fixed, summary, err, repeats, days: table };
fs.writeFileSync('public/report.js', 'const report=' + JSON.stringify(report) + ';');
for (let [name, data] of [['year', rows], ['evaluation', table]])
    fs.writeFileSync('data/' + name + '.csv', data.map(row => row.join(',')).join('\n'));
console.log({ fixed, summary, err, repeats: repeats.map(t => [t.seed, t.fixed, t.mpc]) });
for (let day = 340; day <= 354; day++) {
    let p = { ...S.defaults, day }, d = days[day - 1], r = S.run(p, d);
    console.log(day, r.ahead.slots, r.mpc.slots, r.mpc.grid.toFixed(2), r.noon.grid.toFixed(2));
}
