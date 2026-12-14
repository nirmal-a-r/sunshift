const S = require('../public/engine'), M = require('../public/models'), assert = require('node:assert/strict');
let cases = 0, paused = 0;
for (let day = 1; day <= 365; day++)
    for (let mode of ['normal', 'cloud', 'rush']) {
        let rows = S.forecast({ ...S.defaults, mode, day }, M);
        for (let tank = 4; tank <= 34; tank++)
            for (let split of [false, true]) {
                let p = { ...S.defaults, day, mode, tank, split }, r = S.run(p, rows);
                cases++;
                if (r.blocked) {
                    assert(!r.blocked.includes('breach'), JSON.stringify(p));
                    paused++;
                    continue;
                }
                assert(r.mpc.safe);
                assert(r.mpc.levels.every(S.limits));
            }
    }
console.log({ cases, paused, completed: cases - paused });
