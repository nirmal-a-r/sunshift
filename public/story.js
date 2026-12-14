const s = summary;
const comparison = () => bars([['Noon timer', s.noon], ['10:00 timer', s.fixed], ['Day-ahead forecast', s.ahead], ['Hourly MPC', s.mpc]]);
$('lab').innerHTML = '<article><small>DEFAULT EQUIPMENT · OCT–DEC 2025 · SIMULATION</small><h3>Can we outsmart a timer?</h3><p>On 92 held-out days, hourly control used <b>' + pct(s.mpc, s.noon) + ' less grid energy than noon</b> and ' + pct(s.mpc, s.fixed) + ' less than a 10:00 start. It missed the 20% target against the stronger timer.</p>' + comparison() + '<p>The controller changed the original hours on ' + s.changes + ' days and lost to the tuned timer on ' + s.loss + '. All 92 adaptive runs stayed between ' + fmt(s.minimum) + ' and ' + fmt(s.maximum) + ' m³. Pump consumption remained 1,104 kWh for 1,472 m³ of water.</p><label>Inspect a test day<select id="testday">' + report.days.slice(1).map((row, i) => '<option value="' + (i + 1) + '">' + row[0] + '</option>').join('') + '</select></label><div id="oneday"></div><button id="openDay" class="black">Replay with default inputs ↗</button></article><article><small>3 MODELS / 144 TREES</small><h3>What the models learn</h3><p>Each model learns from 6,552 simulated hours from January through September. Its inputs are hour, monthly sunlight, temperature forecast, cloud forecast, planned occupancy, weekend flag, daylight shape and a typical water-use pattern. The water forecast is rescaled to 16 m³ per day.</p>' + table(['Target', 'Mean absolute error', 'Evaluation'], ['Rooftop power', 'Other building load', 'Water demand'].map((n, i) => [n, report.err[i].toFixed(3) + (i === 2 ? ' m³/h' : ' kW'), i ? '2,208 hours' : '1,104 daylight hours'])) + '<p>Each model uses 48 regularised gradient-boosted trees of depth up to four. This is a custom JavaScript implementation of the squared-error XGBoost algorithm. The official package was unavailable. The browser runs the fitted trees locally.</p><h3>Five extra weather and demand simulations</h3>' + table(['Seed', 'Tuned timer kWh', 'MPC kWh', 'Reduction'], report.repeats.map(t => [t.seed, fmt(t.fixed), fmt(t.mpc), pct(t.mpc, t.fixed)])) + '<p>All runs share the same simulator. They test sensitivity to its random draws. Campus performance requires measured data.</p><button class="black" id="year">Year CSV ↓</button><button id="scores">Test results ↓</button><button id="climate">Climate CSV ↓</button><button id="weights">Models JSON ↓</button></article>';
$('testday').onchange = () => {
    let a = report.days[+$('testday').value];
    $('oneday').innerHTML = '<p><b>' + period([a[7], a[8]]) + '</b> · ' + fmt(a[4]) + ' grid kWh with MPC · ' + fmt(a[2]) + ' kWh at 10:00</p>';
};
$('testday').value = 87;
$('testday').onchange();
$('openDay').onclick = () => { p = { ...Sun.defaults, day: 273 + Number($('testday').value) }; view(0); };
$('year').onclick = () => {
    let data = [header];
    for (let day = 1; day <= 365; day++) {
        let q = { ...Sun.defaults, day }, d = Sun.forecast(q, models);
        data.push(...exportRows(q, d, Sun.run(q, d)));
    }
    save('reference-year', data);
};
$('scores').onclick = () => save('test', report.days);
$('climate').onclick = () => save('climate', [['month', 'GHI_kWh_m2_day', 'mean_C'], ...Sun.climate.map((a, i) => [i + 1, ...a])]);
$('weights').onclick = () => { let a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ features: Sun.names, models })], { type: 'application/json' })); a.download = 'sunshift-models.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const pages = () => [
    ['The question', 'Water can wait. Students can’t.', 'Could one campus tank fill up on spare sunshine and still deliver 16,000 litres a day? Our target is 20% less grid electricity for pumping than a noon timer.', '<div class="art"></div>'],
    ['Ettimadai · field context', '41,195 m³', 'Amrita reports this campus water use in May in its FY 2023–24 account. Our example is a single proposed transfer circuit.', '<div class="big">16 m³<em>Daily pilot volume, simulated</em></div>'],
    ['Physical system', 'Start at the sump.', 'Start at a documented pumped sump such as Nachiketha Bhavanam. Trace the outlet and verify a separate non-potable tank and a shared electrical meter.', pipe],
    ['Energy balance', 'Classrooms get first dibs.', 'Only spare rooftop power offsets pumping. The example motor uses 6 kW for two hours, regardless of timing.', '<div class="equation">10 kW roof − 5 kW load<br> = 5 kW spare<br><strong>1 grid kWh in one hour</strong></div>'],
    ['Model architecture', 'Sun. Load. Water.', 'Each forecast uses 48 boosted trees trained on simulated January–September data. Hourly control revises the plan using current readings.', flow([['Solar', 'Forecast rooftop kW'], ['Load', 'Estimate other building kW'], ['Water', 'Estimate hourly draw in m³'], ['MPC', 'Replan the remaining hours']])],
    ['Control loop', 'The tank gets a veto.', 'Keep 4–34 m³ under two demand profiles. Reject unsafe pairs. Rank the remaining choices by grid energy with a small penalty for an extra start.', route],
    r.blocked ? ['Operating checks', 'Plan paused', r.blocked + '. Leave operation to facilities.', '<div class="big">Hold<em>Review the inputs</em></div>'] : ['Selected day · ' + Sun.iso(p.day), period(r.mpc.slots), 'The first plan was ' + period(r.ahead.slots) + '. The replay reached a minimum of ' + fmt(r.mpc.min) + ' m³. ' + (r.noon.safe ? 'Compare grid demand for the same volume.' : 'Noon would violate the tank limits.'), bars([['MPC', r.mpc.grid], ...(r.ahead.safe ? [['Day ahead', r.ahead.grid]] : []), ...(r.noon.safe ? [['Noon', r.noon.grid]] : [])])],
    ['Separate example · 26 December', 'Running on reserve.', 'From a low tank, run 04:00–05:00 and 12:00–13:00. The first fill protects supply. The second can wait for sunlight.', bars([['Continuous 04:00–06:00', 12], ['Separate runs', 9.522777]])],
    ['Reference test · 92 simulated days', pct(s.mpc, s.noon) + ' less grid energy', 'That’s against noon. We also tested a 10 am timer chosen on training days. Against it, savings fall to ' + pct(s.mpc, s.fixed) + '. The motor still uses 12 kWh each day.', comparison()],
    ['What changed?', '34 changes of plan.', 'Hourly feedback saved ' + fmt(s.ahead - s.mpc) + ' grid kWh over day-ahead scheduling. On 13 days, the tuned timer beat the controller.', '<div class="big">0%<em>Reduction in total motor energy</em></div>'],
    ['Field trial', 'One pump. One meter.', 'Confirm that spare solar and a flexible pump share the same meter. Check water delivery, pressure, motor starts and the net bill before expanding.', flow([['Inspect', 'Trace outlets and wiring'], ['Measure', 'Record 15-minute data'], ['Compare', 'Evaluate the tuned timer'], ['Decide', 'Verify service and cost']])]
];
$('about').onclick = () => { slide = -1; $('modal').className = ''; $('modal').style.background = 'white'; $('slide').innerHTML = '<img onerror="this.hidden=true" src="https://etimg.etb2bimg.com/thumb/msid-121182559%2Cwidth-1200%2Cheight-900%2Cresizemode-4/.jpg" alt="Amrita Vishwa Vidyapeetham"><img onerror="this.hidden=true" src="https://static.wixstatic.com/media/17dae6_94ad4b64120145c8955526372755ca20~mv2.jpg/v1/fill/w_980%2Ch_551%2Cal_c%2Cq_85%2Cusm_0.66_1.00_0.01%2Cenc_avif%2Cquality_auto/17dae6_94ad4b64120145c8955526372755ca20~mv2.jpg" alt="Amma"><h3>Amrita Vishwa Vidyapeetham</h3><p>Ettimadai, Coimbatore · Energy Conservation Day</p>Chancellor Mata Amritanandamayi Devi (Amma). Independent student demonstration. <a href="https://www.amrita.edu/">University</a> · <a href="https://www.amma.ch/">Portrait source</a> · <a href="https://education.economictimes.indiatimes.com/news/amrita-vishwa-vidyapeetham-announces-aeee-2025-results-and-commences-csap-2025-counselling-process/121182559">Logo source</a>'; $('modal').showModal(); };
function show(i) {
    let list = pages();
    slide = i;
    let [tag, title, desc, art] = list[i];
    if (i === 0)
        tag = 'The challenge';
    $('modal').className = 'story tone' + i % 5 + (i === 0 ? ' introStory' : '');
    $('slide').innerHTML = '<div class="progress">' + list.map((_, j) => '<button aria-label="Slide ' + (j + 1) + '" data-j="' + j + '" class="' + (j <= i ? 'lit' : '') + '"></button>').join('') + '</div><div class="storytop">SUNSHIFT &nbsp; / &nbsp; AMRITA ETTIMADAI &nbsp; · &nbsp; ' + (i + 1) + ' / ' + list.length + '</div><div class="spread"><div><small>' + tag.toUpperCase() + '</small><h2>' + title + '</h2><p>' + desc + '</p></div><div class="graphic">' + art + '</div></div><div class="line"><button id="left">' + (i ? '← Back' : 'Close') + '</button><button id="jump">' + (i == 8 ? 'Forecast lab' : 'Open planner') + '</button><button class="black" id="right">' + (i == list.length - 1 ? 'Finish' : 'Next →') + '</button></div>';
    $('slide').querySelectorAll('[data-j]').forEach(e => e.onclick = () => show(+e.dataset.j));
    $('left').onclick = () => i ? show(i - 1) : $('modal').close();
    $('right').onclick = () => i == list.length - 1 ? $('modal').close() : show(i + 1);
    $('jump').onclick = () => { $('modal').close(); i == 8 ? view(2) : view(0); };
    $('modal').scrollTop = 0;
}
$('present').onclick = () => { $('modal').removeAttribute('style'); stop(); show(0); $('modal').showModal(); };
$('close').onclick = () => $('modal').close();
let start;
$('modal').ontouchstart = e => start = e.touches[0].clientX;
$('modal').ontouchend = e => { let d = start - e.changedTouches[0].clientX; if (slide >= 0 && Math.abs(d) > 60)
    show(Math.max(0, Math.min(pages().length - 1, slide + Math.sign(d)))); };
document.onkeydown = e => { if ($('modal').open && slide >= 0 && ['ArrowRight', 'ArrowLeft'].includes(e.key))
    show(Math.max(0, Math.min(pages().length - 1, slide + (e.key == 'ArrowRight' ? 1 : -1)))); };
const baseTrace = Sun.forecast(Sun.defaults, models), demo = Sun.run(Sun.defaults, baseTrace);
let dayTimer = null;
function stopDay() {
    clearInterval(dayTimer);
    dayTimer = null;
    $('dayplay').textContent = '▶';
    $('dayplay').setAttribute('aria-label', 'Play campus day');
}
function drawDay() {
    let t = +$('dayhour').value, x = baseTrace[t], on = demo.mpc.slots.includes(t), level = demo.mpc.levels[t];
    $('dayhour').style.setProperty('--progress', t / 23 * 100 + '%');
    $('homeclock').textContent = hr(t) + '–' + hr(t + 1);
    $('homesun').textContent = fmt(x.actual) + ' kW';
    $('hometank').textContent = fmt(level) + ' m³';
    $('homepump').innerHTML = '<u></u>' + (on ? 'Running' : 'Idle');
    $('homepump').classList.toggle('litup', on);
    $('fillWater').style.transform = 'translateY(' + (140 - 130 * level / 34) + 'px)';
    const phase = t < 6 || t >= 19 ? 'night' : t < 9 || t >= 16 ? 'dusk' : 'noon';
    document.body.dataset.sky = phase;
    $('poster').style.setProperty('--shiftX', Math.round((t - 11) * 5) + 'px');
    $('poster').style.setProperty('--shiftY', Math.round(Math.min(100, (t - 11) ** 2 * 1.7)) + 'px');
    $('dayhour').setAttribute('aria-valuetext', $('homeclock').textContent + ', pump ' + (on ? 'running' : 'idle'));
}
$('dayhour').oninput = () => { stopDay(); drawDay(); };
$('dayplay').onclick = () => {
    if (dayTimer)
        return stopDay();
    $('dayplay').textContent = 'Ⅱ';
    $('dayplay').setAttribute('aria-label', 'Pause campus day');
    let count = 0;
    const tick = () => { $('dayhour').value = (+$('dayhour').value + 1) % 24; drawDay(); if (++count === 24)
        stopDay(); };
    tick();
    dayTimer = setInterval(tick, 1350);
};
function landing() {
    stop();
    v = -1;
    document.body.classList.add('atHome');
    $('home').hidden = false;
    document.querySelector('main').hidden = true;
    document.querySelectorAll('nav button').forEach(el => el.className = '');
    $('menu').setAttribute('aria-expanded', 'false');
    drawDay();
    window.scrollTo(0, 0);
}
function launch(i) {
    $('reset').click();
    if (i !== undefined)
        $('scenarios').children[i].click();
    view(0);
}
$('brand').onclick = landing;
$('launch').onclick = () => { launch(); $('hour').value = $('dayhour').value; graph(); };
$('watch').onclick = () => $('present').click();
$('audit').onclick = () => view(2);
$('menu').onclick = () => { $('menu').setAttribute('aria-expanded', String($('menu').getAttribute('aria-expanded') !== 'true')); };
$('present').addEventListener('click', stopDay);
$('home').querySelectorAll('[data-case]').forEach(el => el.onclick = () => launch(+el.dataset.case));
$('lift').textContent = pct(s.mpc, s.noon);
$('honest').textContent = 'Against a smarter 10 am timer, the saving was ' + pct(s.mpc, s.fixed) + '. Both comparisons use simulated data. The pump still uses 12 kWh a day.';
document.addEventListener('keydown', e => { if (e.key === 'Escape')
    $('menu').setAttribute('aria-expanded', 'false'); });
update();
landing();
