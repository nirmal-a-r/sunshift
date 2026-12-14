const S = require('../public/engine.js'), fs = require('fs');
const training = Array.from({ length: 273 }, (_, i) => S.sample({ ...S.defaults, day: i + 1 })).flat();
const X = training.map(r => r.x);
// Exact greedy regularized second-order tree boosting. Half squared error: g=prediction-target, h=1.
// Node score G^2/(H+lambda). Leaf weight -G/(H+lambda). No missing features.
const config = { rounds: 48, eta: .12, depth: 4, minChild: 16, lambda: 2, gamma: .001 };
function fit(key, opts = config) {
    const { eta, lambda, minChild, gamma, depth, rounds } = opts;
    const y = training.map(r => r[key]), base = S.sum(y) / y.length, pred = y.map(() => base);
    const sorted = S.names.map((_, f) => X.map((x, i) => i).sort((a, b) => X[a][f] - X[b][f]));
    let trees = [];
    for (let it = 0; it < rounds; it++) {
        let gradients = pred.map((p, i) => p - y[i]);
        function node(lists, d) {
            let ids = lists[0], n = ids.length, G = 0;
            for (let i of ids)
                G += gradients[i];
            let best = gamma, F = -1, T;
            if (d < depth && n >= 2 * minChild)
                for (let f = 0; f < lists.length; f++) {
                    let order = lists[f], g = 0;
                    for (let k = 1; k <= n - minChild; k++) {
                        let id = order[k - 1];
                        g += gradients[id];
                        if (k < minChild || X[id][f] === X[order[k]][f])
                            continue;
                        let gain = .5 * (g * g / (k + lambda) + (G - g) ** 2 / (n - k + lambda) - G * G / (n + lambda));
                        if (gain > best) {
                            best = gain;
                            F = f;
                            T = (X[id][f] + X[order[k]][f]) / 2;
                        }
                    }
                }
            if (F === -1) {
                let w = -eta * G / (n + lambda);
                for (let i of ids)
                    pred[i] += w;
                return w;
            }
            let l = [], r = [];
            for (let list of lists) {
                let a = [], b = [];
                for (let i of list)
                    (X[i][F] <= T ? a : b).push(i);
                l.push(a);
                r.push(b);
            }
            return [F, T, node(l, d + 1), node(r, d + 1)];
        }
        trees.push(node(sorted, 0));
    }
    return { key, base, trees, config: opts };
}
const models = ['actual', 'base', 'use'].map(k => fit(k));
fs.writeFileSync('public/models.js', 'const models=' + JSON.stringify(models) + ';\nif(typeof module!=="undefined")module.exports=models;\n');
console.log('Trained', models.length, 'models on', training.length, 'rows each.');
