# ☀️ Sunshift

**Water can wait. Students can’t.**

### [▶ Open the live demo](https://sunshift-weld.vercel.app/) · [Try the planner](https://sunshift-weld.vercel.app/#/planner) · [See the 92-day test](https://sunshift-weld.vercel.app/#/lab)

One tank. Two hours of pumping. **16,000 litres a day.** Sunshift picks the hours when rooftop solar has power to spare, while keeping enough water in the tank for the morning rush.

[![Open Sunshift — an interactive campus with rooftop panels, a water tower and a 24-hour timeline](docs/preview.png)](https://sunshift-weld.vercel.app/)

**Nirmal · Dheeraj · Meera · Jaswanth**  
AID-A · Amrita Ettimadai · Energy Conservation Day

## Can we beat the noon timer?

In a **92-day simulation**, Sunshift used **29.1% less grid electricity for pumping** than a noon timer. Against the strongest fixed timer chosen on training days, the saving was **11.2%**.

All four schedules delivered **1,472 m³** of water and used **1,104 kWh** at the motor. Shifting the hours let rooftop solar cover more of that electricity.

| Schedule | Grid electricity for pumping | How it picks the hours |
| --- | ---: | --- |
| Noon timer | 788.54 kWh | Runs from noon to 2 pm |
| Tuned timer | 629.44 kWh | Runs from 10 am to noon |
| Day-ahead forecast | 575.75 kWh | Keeps the original two-hour plan |
| **Sunshift** | **558.83 kWh** | Updates the plan every hour |

The 10 am timer still won on 13 days. [Explore the daily results](data/evaluation.csv) to see where the simpler approach worked best. The hourly data is synthetic, so campus savings would need a field trial.

## Give the planner a curveball

1. **Follow the sun.** On the [home page](https://sunshift-weld.vercel.app/), press play or drag the timeline. Watch the rooftop output, tank level and pump status change.
2. **Wake up to a low tank.** Choose **Everyone’s up. The tank’s low.** The first fill protects the morning reserve. The second can wait for sunshine.
3. **Switch off the panels.** Pick **No solar** in the planner. The grid now supplies all 12 kWh. Open [Compare](https://sunshift-weld.vercel.app/#/results) to see what timing can still change.
4. **Present the project.** Select **Play the story** on the home page for an 11-slide walkthrough. Use the arrow keys or swipe between slides.

## How Sunshift picks a pumping hour

**Forecast.** Three gradient-boosted tree models predict rooftop solar output, building electricity demand and water use. They train on the first 273 days of a simulated year. The final 92 days are reserved for testing.

**Check the tank.** The pump moves 8 m³ per hour. The controller checks up to 276 possible pairs of hours against normal and early water demand. It rejects schedules that would take the tank outside 4–34 m³.

**Choose, then check again.** Model predictive control (MPC) ranks feasible schedules by grid electricity use, with a small penalty for an extra motor start. It acts on the next hour, reads the latest conditions and repeats. If no schedule passes, the planner pauses for review.

[Interactive explanation](https://sunshift-weld.vercel.app/#/how) · [Project guide (PDF)](docs/guide.pdf) · [Methodology](docs/methodology.md) · [Hourly dataset](data/year.csv)

## Run it locally

Download the repository, extract it and open [public/index.html](public/index.html) in a browser. The simulator and slides work offline without installation or API keys.

### Reproduce the experiment

Use Node.js 22 or newer from the repository root. The scripts have no third-party runtime dependencies. Training and benchmarking regenerate the model, report and CSV files.

```sh
npm run train
npm run benchmark
npm test
npm run test:sweep
```

For a portable copy, run `npm run bundle` and open `Sunshift-Campus.html`. For Vercel, import the repository root. [vercel.json](vercel.json) serves the `public` directory without environment variables.

| Folder | What’s inside |
| --- | --- |
| [public](public) | Website, scheduler, trained models, slides and illustrations |
| [scripts](scripts) | Model training, benchmarks, verification and offline bundling |
| [data](data) | 8,760 hourly observations and 92 daily comparisons |
| [docs](docs) | Project guide, assumptions, references and preview |
