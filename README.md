# Sunshift

**Water can wait. Students can’t.**

Sunshift explores when a campus pump should fill a water tank. Three models forecast rooftop solar production, building demand and water use. An hourly controller can move the next fill when clouds arrive or the tank runs low.

[Project Understanding](docs/guide.pdf) · [Explore the data](data/year.csv) · [Inspect the test results](data/evaluation.csv) · [Read the methodology](docs/methodology.md)

![Sunshift simulator showing the Ettimadai campus, rooftop panels and an interactive water tank](docs/preview.png)

## What changed in the simulation?

Over 92 held-out days, the controller bought **29.1% less grid electricity for pumping than a noon timer**. Compared with the best fixed timer chosen on the training period, the saving was **11.2%**. All four schedules delivered 1,472 m³ using 1,104 kWh at the motor. The difference is how much of that electricity came from the grid.

| Schedule | Pump grid energy | How it works |
| --- | ---: | --- |
| Noon timer | 788.54 kWh | Runs from 12:00 to 14:00 every day |
| Tuned timer | 629.44 kWh | Runs from 10:00 to 12:00 every day |
| Day ahead | 575.75 kWh | Keeps the initial two-hour plan |
| Hourly control | **558.83 kWh** | Replans after each new reading |

The tuned timer beat hourly control on 13 days. The project is a student simulation inspired by Amrita Ettimadai. All hourly data is synthetic. Campus savings, water pressure and equipment suitability still require field measurements.

## Try it locally

Open [public/index.html](public/index.html) in a browser after downloading the repository. No API keys or installation are needed. The dashboard works offline. The optional About images and external references require internet access.

1. Play the 24-hour timeline. Watch the tank fill during the pumping window.
2. Choose **Low tank** and disable separate runs. See why waiting until noon can break the reserve limit.
3. Select **No solar**. With the panels offline, the pump draws its full 12 kWh from the grid.
4. Visit **Forecast lab** to compare all four schedules, or **Play the story** for the 11-slide presentation.

## How it works

```mermaid
flowchart TD
    A[Weather and occupancy inputs] --> B[Three boosted tree models]
    B --> C[Forecast solar, load and demand]
    C --> D[Check candidate pumping hours]
    E[Tank and power readings] --> D
    D --> F{Feasible plan?}
    F -->|Yes| G[Rank by grid energy and starts]
    F -->|No| H[Pause for operator review]
    G --> I[Simulate one hour]
    I --> E
```

The scheduler considers up to 276 pairs of hours a day. The simulated tank must stay between 4 and 34 m³. Each run hour moves 8 m³. The controller tests normal and early demand and checks how much water could be drawn during the next commitment. This advisory demo has no hardware connection.

## Reproduce the results

Use Node.js 22 or newer from the repository root. The project has no third-party runtime dependencies. Training and benchmarking regenerate the model, report and CSV files.

```sh
npm run train
npm run benchmark
npm test
npm run test:sweep
npm run bundle
```

| Directory | Contents |
| --- | --- |
| [public](public) | Static website, controller, trained models, slides and artwork |
| [scripts](scripts) | Training, evaluation, consistency tests and offline bundling |
| [data](data) | 8,760 hourly observations and 92 daily comparisons |
| [docs](docs) | Illustrated guide, assumptions, references and preview |

The trainer implements regularised gradient-boosted regression trees in JavaScript using the XGBoost squared-error objective. The first 273 days train the models. The final 92 days test them. See [methodology](docs/methodology.md) for assumptions and limitations.

## Deploy

Import this repository into Vercel using the repository root. The included configuration serves the `public` directory directly. No environment variables are needed. For a single-file demo, run `npm run bundle` and open `Sunshift-Campus.html`.
