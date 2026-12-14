const metric = (title, val, note) => '<div><span>' + title + '</span><strong>' + val + '</strong><span>' + note + '</span></div>';
function table(header, body) { return '<div class="scroll"><table><thead><tr>' + header.map(x => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' + body.map(row => '<tr>' + row.map(x => '<td>' + x + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'; }
function save(name, rows) { let a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(row => row.join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'Sunshift-' + name + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }
const flow = (list) => '<div class="route">' + list.map((z, i) => '<div><small>0' + (i + 1) + '</small><b>' + z[0] + '</b><span>' + z[1] + '</span></div>').join('') + '</div>';
const pipe = flow([['Source', 'Approved non-potable sump'], ['Transfer', '8 m³ each run hour'], ['Store', 'Tank with 4 m³ reserve'], ['Serve', '16 m³ daily demand']]);
const bars = items => '<div class="bars">' + items.map(([k, v]) => '<div><label>' + k + '<b>' + fmt(v) + ' kWh</b></label><div><div style="width:' + 100 * v / Math.max(...items.map(r => r[1]), .0001) + '%"></div></div></div>').join('') + '</div>';
const $ = id => document.getElementById(id), fmt = n => n.toFixed(2), hr = n => String(n).padStart(2, '0') + ':00';
const period = ([a, b]) => b === a + 1 ? hr(a) + '–' + hr(b + 1) : hr(a) + '–' + hr(a + 1) + ' / ' + hr(b) + '–' + hr(b + 1);
const pct = (a, b) => b < 1e-6 ? 'N/A' : (100 * (1 - a / b)).toFixed(1) + '%';
const route = flow([['Forecast', 'Solar, load and water'], ['Observe', 'Tank and power readings'], ['Filter', 'Test both water profiles'], ['Rank', 'Grid use and extra starts'], ['Repeat', 'Apply one hour and update']]);
$('pipe').innerHTML = pipe;
$('architecture').innerHTML = route;
const fields = [['tank', 'Initial water', 4, 34, 'm³'], ['load', 'Building load scale', 0, 15, 'kW'], ['pv', 'Solar capacity', 0, 40, 'kWp']];
const switches = ['split', 'source', 'level', 'manual'], sections = ['planner', 'results', 'lab', 'how'], summary = report.summary;
let p = { ...Sun.defaults }, rows, r, v = 0, signal = 0, slide = 0, timer = null;
for (let [key, label, min, max] of fields) {
    $('sliders').insertAdjacentHTML('beforeend', '<label for="' + key + '">' + label + '<b id="' + key + 'Val"></b></label><input type="range" id="' + key + '" min="' + min + '" max="' + max + '">');
    $(key).oninput = e => { p[key] = +e.target.value; update(); };
}
for (let k of switches)
    $(k).onchange = e => { p[k] = e.target.checked; update(); };
function stop() { clearInterval(timer); timer = null; $('play').textContent = '▶ Play'; }
function view(i) {
    if (typeof stopDay === 'function')
        stopDay();
    document.body.classList.remove('atHome');
    $('home').hidden = true;
    document.querySelector('main').hidden = false;
    $('menu').setAttribute('aria-expanded', 'false');
    v = i;
    sections.forEach((k, j) => $(k).hidden = i !== j);
    document.querySelectorAll('nav button').forEach((el, j) => el.className = i === j ? 'active' : '');
    $('title').textContent = ['Pump planner', 'Same water. Different timing.', 'Forecast lab', 'How it works'][i];
    document.querySelector('.dates').hidden = i >= 2;
    update();
    window.scrollTo(0, 0);
}
document.querySelectorAll('nav button').forEach((el, i) => el.onclick = () => view(i));
$('compare').onclick = () => view(1);
$('prev').onclick = () => { p.day = p.day == 1 ? 365 : p.day - 1; update(); };
$('next').onclick = () => { p.day = p.day % 365 + 1; update(); };
$('date').onchange = e => { let d = (e.target.valueAsNumber - Date.UTC(2025, 0, 1)) / 86400000 + 1; if (d >= 1 && d <= 365)
    p.day = d; update(); };
$('reset').onclick = () => { p = { ...Sun.defaults }; signal = 0; $('hour').value = 11; update(); };
Array.from($('scenarios').children).forEach((el, i) => el.onclick = () => {
    Object.assign(p, { tank: 18, pv: 20, load: 5, mode: 'normal', split: true }, [{ tank: 5 }, { mode: 'cloud' }, { tank: 10, mode: 'rush' }, { pv: 0 }][i]);
    signal = [3, 0, 2, 0][i];
    $('hour').value = [5, 11, 8, 11][i];
    update();
});
function update() {
    stop();
    rows = Sun.forecast(p, models);
    r = Sun.run(p, rows);
    $('date').value = Sun.iso(p.day);
    for (let [k, , , , u] of fields) {
        $(k).value = p[k];
        $(k + 'Val').textContent = p[k] + ' ' + u;
    }
    for (let k of switches)
        $(k).checked = p[k];
    Array.from($('scenarios').children).forEach((el, i) => el.className = [p.tank === 5, p.mode === 'cloud', p.mode === 'rush', p.pv === 0][i] ? 'active' : '');
    const b = r.mpc, n = r.noon;
    $('badge').textContent = r.blocked ? 'OPERATOR REVIEW' : 'SIMULATED FILL · ' + (p.day >= 274 ? 'TEST DAY' : 'TRAINING DAY');
    $('run').className = r.blocked || b.slots[1] > b.slots[0] + 1 ? 'two' : '';
    $('run').innerHTML = r.blocked ? 'Plan paused' : period(b.slots).replace(' / ', '<br>');
    $('reason').textContent = r.blocked ? r.blocked + '. Check the water system before scheduling.' : ('We planned for ' + period(r.ahead.slots) + '. ' + (String(b.slots) === String(r.ahead.slots) ? 'Both hours still fit.' : 'Fresh readings shifted the fill.') + ' The tank received 16 m³.');
    $('compare').hidden = !!r.blocked;
    $('metrics').hidden = !!r.blocked;
    $('metrics').innerHTML = r.blocked ? '' : metric('Pump grid draw', fmt(b.grid) + ' kWh', 'of 12 kWh total') + metric(n.safe && b.grid > n.grid + 1e-6 ? 'Grid increase' : 'Grid reduction', n.safe ? pct(b.grid, n.grid).replace('-', '') : 'N/A', n.safe ? (n.grid < 1e-6 ? 'zero noon grid use' : 'vs noon timer') : 'noon fails limits') + metric('Solar share', pct(b.grid, 12), 'of pump electricity') + metric('Minimum volume', fmt(b.min) + ' m³', '4 m³ reserve');
    $('log').hidden = !!r.blocked;
    $('detail').hidden = !!r.blocked;
    if (!r.blocked)
        $('log').innerHTML = '<div class="line"><h3>Decision log</h3><button class="black" id="exportday">Day CSV ↓</button></div><p class="sub">Each row shows the plan at the start of the hour. The controller commits only to the current hour. The last two columns show the simulated outcome.</p>' + table(['Time', 'Start m³', 'Plan at this hour', 'Decision', 'End m³', 'Grid kWh'], r.log.map((l, i) => [hr(i), fmt(l.start), period(l.slots), l.on ? 'Pump' : i > r.mpc.slots[1] ? 'Complete' : 'Wait', fmt(b.levels[i]), fmt(b.energy[i])]));
    if (!r.blocked)
        $('exportday').onclick = () => save('day-' + Sun.iso(p.day), [header, ...exportRows(p, rows, r)]);
    if (r.blocked && signal === 3)
        signal = 0;
    $('signals').lastElementChild.disabled = !!r.blocked;
    graph();
    if (v === 1)
        results();
}
const header = ['date', 'hour', 'solar_forecast_kW', 'solar_replay_kW', 'load_forecast_kW', 'load_replay_kW', 'water_forecast_m3', 'water_replay_m3', 'instant_pv_kW', 'instant_load_kW', 'start_m3', 'slot1', 'slot2', 'pump_on', 'end_m3', 'grid_kWh', 'status'];
function exportRows(config, d, a) { return d.map((x, i) => [Sun.iso(config.day), i, x.solar, x.actual, x.load, x.base, x.water, x.use, x.instantPV, x.instantLoad, ...(a.blocked ? ['', '', '', '', '', '', a.blocked] : [a.log[i].start, ...a.log[i].slots, +a.log[i].on, a.mpc.levels[i], a.mpc.energy[i], 'OK'])]); }
$('detail').onclick = () => $('log').scrollIntoView();
Array.from($('signals').children).forEach((el, i) => el.onclick = () => { signal = i; graph(); });
function graph() {
    let h = +$('hour').value, o = rows[h], a = signal === 3 ? Sun.H.map(() => 4) : rows.map(t => t[['solar', 'load', 'water'][signal]]), b = signal === 3 ? r.mpc.levels : rows.map(t => t[['actual', 'base', 'use'][signal]]);
    let unit = ['kW', 'kW', 'm³', 'm³'][signal], max = signal === 3 ? 36 : Math.max(1, Math.ceil(Math.max(...a, ...b))), x = i => 41 + 24 * i, y = z => 186 - 160 * z / max;
    Array.from($('signals').children).forEach((el, i) => el.className = i === signal ? 'active' : '');
    $('legend').innerHTML = '<b style="color:#6047bd">● Replay</b> &nbsp; <b style="color:#ae4018">┄ ' + (signal === 3 ? 'Reserve' : 'Forecast') + '</b> &nbsp; ' + (r.blocked ? '' : '<span class="green">Pump on</span>') + ' &nbsp; ' + unit;
    let svg = '<svg viewBox="0 0 630 220" role="img" aria-label="Hourly forecast and simulation"><g fill="#575269" font-size="14">';
    for (let j = 0; j <= 4; j++) {
        let z = max * j / 4;
        svg += '<text x="0" y="' + (y(z) + 4) + '">' + z + '</text><path d="M41 ' + y(z) + 'h576" stroke="#e2dff2"/>';
    }
    for (let j = 0; j <= 24; j += 4)
        svg += '<text x="' + (x(j) - 10) + '" y="210">' + String(j).padStart(2, '0') + '</text>';
    if (!r.blocked)
        for (let i of r.mpc.slots)
            svg += '<rect x="' + x(i) + '" y="26" width="24" height="160" fill="#ceff72"/>';
    const line = (s, c, d) => '<polyline points="' + s.map((z, i) => (x(i) + 12) + ',' + y(z)).join(' ') + '" stroke="' + c + '" stroke-width="3" stroke-dasharray="' + d + '" fill="none"/>';
    $('chart').innerHTML = svg + line(a, '#fd6636', '6 4') + line(b, '#6745da', 'none') + '<path stroke="#15162e" d="M' + (x(h) + 12) + ' 12v175"/><circle cx="' + (x(h) + 12) + '" cy="' + y(b[h]) + '" r="6" fill="#17162c"/></g></svg>';
    $('clock').textContent = hr(h);
    $('read').innerHTML = '<b>' + fmt(b[h]) + ' ' + unit + '</b> replay · ' + fmt(a[h]) + ' ' + unit + (signal === 3 ? ' reserve' : ' forecast') + '<br>' + (r.blocked ? 'Plan paused. ' + r.blocked : ('Plan at ' + hr(h) + ' · ' + period(r.log[h].slots) + '<br><strong>' + (r.log[h].on ? 'Pump on' : 'Pump off') + '</strong> · ' + fmt(r.log[h].start) + ' m³ at start · ' + fmt(r.mpc.energy[h]) + ' grid kWh'));
}
$('hour').oninput = () => { stop(); graph(); };
$('chart').onclick = e => { let rect = $('chart').getBoundingClientRect(); $('hour').value = Math.floor(((e.clientX - rect.left) / rect.width * 630 - 41) / 24); stop(); graph(); };
$('play').onclick = () => { if (timer)
    return stop(); $('hour').value = 0; graph(); $('play').textContent = 'Ⅱ Pause'; timer = setInterval(() => { $('hour').value = +$('hour').value + 1; graph(); if (+$('hour').value === 23)
    stop(); }, 750); };
function results() {
    if (r.blocked) {
        $('results').innerHTML = '<article><h3>Plan paused</h3><p>' + r.blocked + '</p><button onclick="view(0)">Check inputs ↗</button></article>';
        return;
    }
    let fixed = Sun.inspect(rows, p, [report.fixed, report.fixed + 1]);
    let list = [r.mpc, r.ahead, fixed, r.noon, r.eve];
    let days = [];
    for (let i = Math.max(1, p.day - 6); i <= p.day; i++) {
        let q = { ...p, day: i }, d = Sun.forecast(q, models);
        days.push({ q, d, t: Sun.run(q, d) });
    }
    $('results').innerHTML = '<article><small>SIMULATED · ' + Sun.iso(p.day) + '</small><h3>Which schedule wins?</h3><p>Each feasible schedule pumps 16 m³ using 12 kWh. The grid supplies what spare solar cannot cover. Total motor energy savings are 0%.</p>' + table(['Method', 'Schedule', 'Grid kWh', 'Minimum m³', 'Maximum m³', 'Service'], list.map((a, i) => [['Adaptive MPC', 'Day ahead', 'Tuned timer', 'Noon', 'Evening'][i], period(a.slots), a.safe ? fmt(a.grid) : 'Excluded', fmt(a.min), fmt(a.max), a.safe ? 'Pass' : 'Fails limits'])) + '<p>' + r.plan.all.filter(t => t.safe).length + ' of ' + r.plan.all.length + ' day-ahead pairs passed both forecast checks. Negative volumes indicate unmet demand in a hypothetical schedule.</p><button class="black" onclick="view(0)">Adjust inputs</button> <button id="pairs">Candidate CSV ↓</button></article><article><h3>Last ' + days.length + ' simulated days</h3><p>Current settings apply to every day. The selected date ends the period.</p>' + table(['Date', 'Adaptive hours', 'MPC kWh', 'Noon kWh', 'Reduction'], days.map(({ q, t }) => [Sun.iso(q.day), ...(t.blocked ? ['Paused', '—', '—', '—'] : [period(t.mpc.slots), fmt(t.mpc.grid), t.noon.safe ? fmt(t.noon.grid) : 'Excluded', t.noon.safe ? pct(t.mpc.grid, t.noon.grid) : 'N/A'])])) + '<button id="period">Period CSV ↓</button></article>';
    $('pairs').onclick = () => save('pairs', [['hour1', 'hour2', 'grid_forecast_kWh', 'minimum_m3', 'maximum_m3', 'safe', 'score'], ...r.plan.all.map(t => [...t.slots, t.grid, t.min, t.max, t.safe, t.score])]);
    $('period').onclick = () => save('period', [header, ...days.flatMap(({ q, d, t }) => exportRows(q, d, t))]);
}
