'use strict';
const S = require('../public/engine'), M = require('../public/models'), assert = require('node:assert/strict');
let cases = 0, paused = 0;
function near(a, b) { assert(Math.abs(a - b) < 1e-6, [a, b].join(' vs ')); }
for (const m of M)
    assert.equal(m.trees.length, 48);
for (let day = 1; day <= 365; day++) {
    let p = { ...S.defaults, day }, rows = S.forecast(p, M), r = S.run(p, rows);
    assert(!r.blocked);
    assert.equal(r.plan.all.length, 276);
    near(S.sum(rows.map(t => t.water)), 16);
    for (let x of rows)
        assert([x.solar, x.load, x.water].every(z => Number.isFinite(z) && z >= 0));
    // Future replay values and future meter readings cannot alter the current action.
    let h = day % 14, used = r.mpc.slots.filter(t => t < h);
    if (used.length < 2) {
        let changed = rows.map(t => ({ ...t, actual: 0, base: 10, use: 100, instantPV: t.h > h ? 0 : t.instantPV, instantLoad: t.h > h ? 9 : t.instantLoad }));
        assert.deepEqual(S.choose(p, changed, h, r.log[h].start, used, true).best.slots, r.log[h].slots);
    }
    for (let variant of [{}, { split: false }, { pv: 0 }, { mode: 'cloud' }, { tank: 5 }, { tank: 10, mode: 'rush' }, { tank: 4 }, { tank: 34 }, { tank: 32, split: false }]) {
        let q = { ...p, ...variant }, d = S.forecast(q, M), a = S.run(q, d);
        cases++;
        if (a.blocked) {
            assert(/feasible/.test(a.blocked));
            assert(!a.mpc);
            paused++;
            continue;
        }
        assert(a.mpc.safe && a.mpc.slots.length === 2);
        if (!q.split) {
            assert.equal(a.plan.all.length, 23);
            assert.equal(a.mpc.slots[1] - a.mpc.slots[0], 1);
        }
        if (q.pv === 0)
            near(a.mpc.grid, 12);
        near(a.mpc.levels[23], q.tank);
        assert(a.mpc.levels.every(S.limits));
        let grid = 0;
        for (let t of d)
            if (a.mpc.slots.includes(t.h))
                grid += Math.max(0, t.base + 6 - t.actual) - Math.max(0, t.base - t.actual);
        near(grid, a.mpc.grid);
    }
}
for (let v of [{ source: false }, { level: false }, { manual: true }, { tank: 3 }, { tank: 35 }]) {
    let q = { ...S.defaults, ...v }, r = S.run(q, S.forecast(q, M));
    assert(r.blocked && !r.mpc);
}
console.log('PASS:', cases, 'scenario-days;', paused, 'withheld;', cases - paused, 'completed. All 365 default days, information timing and five gate tests passed.');
