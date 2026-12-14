# Model inputs and assumptions

The year is synthetic. Coimbatore monthly climate inputs come from https://www.sunveyor.com/solar/coimbatore . The weather generator creates cloud fronts and forecast errors, a daily solar curve and temperature variation. Simulated solar production assumes an 80% performance factor. Other load responds to occupancy, hour, lunch and random variation. Water profile weights vary with early demand, occupancy and noise. They are normalised to exactly 16 cubic metres daily. The rush scenario shifts demand earlier, and the cloud scenario alters simulated cloud cover during hours 10 through 13. The time series are generated for explanation and software testing. There are no real campus meter traces, occupancy records or site-calibrated pump curves.

data/year.csv has 8,760 local hourly rows. The sample column marks train and test. Inputs are hour in IST, GHI in kWh/m²/day, temperatureForecast in °C, cloudForecast and occupancyPlan as fractions, weekend as 0/1, sunHeightProxy as a dimensionless curve and demandProfile as a weight. The targets are pv_kW, building_kW and draw_m3. start_pv_kW and start_load_kW are noisy synthetic snapshot proxies correlated with the same hour’s average. They are available only to feedback. This is an optimistic assumption requiring real-time validation. Forecast columns precede feedback. MPC_on, end_m3 and pump_grid_kWh record the adaptive replay. Training rows are in-sample.

data/evaluation.csv contains one row per held-out day. Sum each grid-energy column independently. The reference motor uses 6 kW for two hours per day. Grid draw is the increase in site imports when the pump is added after other uses. Model nightly forecasts are zero when the solar proxy is zero. Solar MAE uses 06:00–18:00. Water and load MAE use all hours. Revised means the realised pair differs from the initial pair. Run hours are zero-based, each lasting one hour. Score penalties never enter the reported electrical energy.

The controller assumes a known daily quota, sufficient source water, constant flow, uniform within-hour draw and a tank volume signal. It scales future water estimates to the remaining quota, tests normal and early demand and checks the next commitment with bounds derived from simulator weight ranges. Up to two starts are allowed. The split penalty is 0.15 kWh equivalent. Measured equipment limits, pressure, tariffs and export income are outside this example. No real equipment should be driven directly from this advisory simulator.

## Primary references

- https://www.amrita.edu/unsdg-25/sdg6/sustainable-water-extraction-on-campus/coimbatore/
- https://www.amrita.edu/publication/load-management-and-smart-monitoring-for-rooftop-pv-in-academic-building/
- https://xgboost.readthedocs.io/en/stable/tutorials/model.html


The trainer implements the [regularised tree objective](https://xgboost.readthedocs.io/en/stable/tutorials/model.html) in JavaScript. It uses half squared error, 48 rounds, maximum depth 4, a learning rate of 0.12 and L2 penalty 2. The official XGBoost package is not required.
