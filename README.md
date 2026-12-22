# IoTGuard-Predictive-Maintenance-for-CNC-Machines

## Predictive maintenance for CNC machines

**Vaishnavi Manikeri** · Embed Square Solutions Pvt. Ltd. · AI/ML Full-Stack Assignment

IoTGuard uses 24 hourly observations of vibration, temperature and pressure to estimate the chance of a failure in the next day. The data is synthetic.

## Quick review

Open **IoTGuard.html** in a browser. This standalone snapshot needs no server. Select High, click a machine, compare its sensor contributions and change the trend chart to pressure.

Check the hosted demo: [IoTGuard dashboard](https://vaishnavimanikeri.github.io/IoTGuard-Predictive-Maintenance-for-CNC-Machines/IoTGuard.html).

![Dashboard](dashboard.png)

## Live demo without Docker

The full live demo runs a React dashboard and Express API on port 3000, plus a Python prediction service on port 8000. `npm run demo` stores readings and forecasts in memory. The included `guard.h5` and matching `prep.joblib` supply the trained model and preprocessing. Only load trusted model files.

If your environment already has the Python environment, JavaScript dependencies and frontend build installed, follow the three-terminal startup below when restarting the project. For a fresh checkout, complete the one-time installation further down first.

1. Open three terminal tabs or windows.
2. Start each terminal in the project directory shown in its command block.
3. Keep Terminal 1 and Terminal 2 running while using the dashboard.

**Terminal 1 runs the prediction service.**

~~~sh
cd /path/to/your/project
source .venv/bin/activate
python -m uvicorn service:app --host 127.0.0.1 --port 8000
~~~

Wait for `Application startup complete` and `Uvicorn running on http://127.0.0.1:8000`. The prediction API documentation is available at http://127.0.0.1:8000/docs.

**Terminal 2 runs the dashboard and application API.**

~~~sh
cd /path/to/your/project
npm run demo
~~~

The terminal prints `Temporary demo storage`. Open http://127.0.0.1:3000 and wait for the dashboard status to show **Live**. The fleet starts empty after each Node server restart.

**Terminal 3 loads the simulated fleet.**

~~~sh
cd /path/to/your/project
source .venv/bin/activate
python demo.py --seed
~~~

The seed command returns to the prompt after ingestion succeeds. With the supplied CSV it loads 3,138 readings for 50 machines. The browser receives forecasts over Socket.IO. Select a machine to inspect its risk, sensor contributions and trend chart. The verified run with the supplied model produced 12 high-risk alerts.

**For a paced replay, start with a fresh demo server and run the following in Terminal 3.**

~~~sh
python demo.py --stream
~~~

The replay sends batches of 100 observations with a target interval of six seconds, waiting for each request to complete. Early forecasts show unknown risk until sufficient hourly history arrives. Use either seeding or streaming for a fresh demo. Repeating ingestion appends the readings again.

**One-time installation for a fresh checkout**

Use Python 3.12 and Node.js with npm. The original setup targets Linux x86-64 with Node 24. This project was also built and tested on Apple Silicon with Python 3.12.13 and Node 22.23.2. Installation requires internet access. Docker is used for the persistent storage option below.

Run these commands from your checkout. Change the `cd` path if you saved the project elsewhere.

~~~sh
cd /path/to/your/project
python3.12 --version
node --version
npm --version
python3.12 -m venv .venv
source .venv/bin/activate
~~~

Choose the dependency command for your platform.

- Linux x86-64 uses the supplied requirements directly.

  ~~~sh
  python -m pip install -r requirements.txt
  ~~~

- Apple Silicon macOS uses `tensorflow==2.22.0`. The following command substitutes that package name while reading the requirements.

  ~~~sh
  python -c "from pathlib import Path; print(Path('requirements.txt').read_text().replace('tensorflow_cpu==', 'tensorflow=='))" | python -m pip install -r /dev/stdin
  ~~~

After installing the Python dependencies, install the locked JavaScript dependencies and build the dashboard.

~~~sh
npm ci
npm run build
python -m pip check
~~~

Then follow the three-terminal startup above. Run `npm run build` again after changing the frontend source to serve the updated dashboard through port 3000.

**Check the running application from Terminal 3.**

~~~sh
curl -f http://127.0.0.1:3000/api/devices
curl -f 'http://127.0.0.1:3000/api/predict/1?horizon=24h'
curl -f 'http://127.0.0.1:3000/api/alerts?severity=high&page=1'
~~~

After seeding, the first request returns 50 device forecasts. The other requests return machine 1's forecast and recent high-severity alerts.

**Stop and restart the application.**

Press `Ctrl+C` in Terminal 1 and Terminal 2 to stop their servers. Press `Ctrl+C` in Terminal 3 if a replay is running. To restart, repeat the three-terminal startup and seed once. Restarting the demo server clears its in-memory readings, forecasts and alerts.

**Resolve common startup problems.**

| Symptom | Action |
|---|---|
| `python3.12` is unavailable | Install Python 3.12, reopen the terminal and repeat the one-time setup. The prepared environment on the current Mac can be started with `source .venv/bin/activate`. |
| `.venv/bin/activate` cannot be found | Check the project directory and complete the one-time Python environment setup. |
| `ModuleNotFoundError` | Activate `.venv` and run the Python dependency installation for your platform. |
| Installation fails for `tensorflow_cpu` on Apple Silicon | Use the macOS dependency command above. |
| `vite` or a Node package cannot be found | Run `npm ci`, then `npm run build`. |
| Port 3000 or 8000 is already in use | Check `lsof -nP -iTCP:3000 -iTCP:8000 -sTCP:LISTEN`. Reuse the existing project servers or stop them with `Ctrl+C` in their terminals before starting again. |
| The dashboard fleet is empty | Wait for both services to start, then run `python demo.py --seed` once. |
| The dashboard shows unknown risk during replay | Allow the replay to accumulate 24 hourly buckets with at least 20 observed vibration buckets. |
| Ingestion fails with a connection error | Check the logs in both service terminals and confirm the prediction service is listening on port 8000. |
| The dashboard shows Offline | Start the Node server, reload http://127.0.0.1:3000 and check its terminal output. |

## Persistent storage option

Install Docker with Docker Compose and start its engine. Keep the Python prediction service running in Terminal 1. Press `Ctrl+C` in Terminal 2 to stop the in-memory demo server, then run the following commands there.

~~~sh
cd /path/to/your/project
docker compose up -d
docker compose ps
docker compose exec mongo mongosh --quiet --eval 'db.adminCommand({ ping: 1 })'
docker compose exec redis redis-cli ping
~~~

Wait for MongoDB to return an `ok` value of `1` and Redis to return `PONG`. If either check fails while the containers are starting, wait briefly and repeat the checks.

Start the application in Terminal 2.

~~~sh
npm start
~~~

Wait for `MongoDB and Redis connected`. In Terminal 3, activate the Python environment and seed once if the database is empty.

~~~sh
cd /path/to/your/project
source .venv/bin/activate
python demo.py --seed
~~~

Open http://127.0.0.1:3000. MongoDB uses port 27017 and the named `data` volume. Redis uses port 6379. `MONGO_URL` and `REDIS_URL` can override the defaults through the Node process environment.

Previously stored readings and forecasts remain in MongoDB across application restarts, so seed an existing database only when you intend to append the data again. An ingest request stores readings before prediction runs, so check the server logs and stored data before retrying a failed request.

To stop this configuration, press `Ctrl+C` in the application and prediction terminals, then run the following command. The MongoDB volume is retained.

~~~sh
docker compose down
~~~

This configuration is provided for local evaluation and still needs a database integration test. The verified local run used in-memory storage.

## Training and data audit

The included model is ready for normal startup. To regenerate the dataset, retrain the model and rebuild the standalone snapshot, activate the Python environment in the project directory and run the following sequence. These commands replace the generated CSV, model, preprocessing objects, metrics, snapshot, SHAP image and standalone HTML.

~~~sh
source .venv/bin/activate
python simulate.py
python train.py
python onset.py
python demo.py
npm run build
python offline.py
~~~

Restart FastAPI after training to load the new `guard.h5` and `prep.joblib`. Open `IoTGuard.html` to review the regenerated standalone snapshot. For a fresh live demo after regeneration, restart the Node demo server and seed it once.

For the original data audit, run `python simulate.py --original`. The original branch seeds both random generators and saves original.csv. The supplied time step gives only 92.55 minutes per device. Independent failure draws also lack a predictive precursor. The adjusted simulator instead draws two 36-hour failures per machine over 30 days with a 48-hour exponential ramp, daily vibration cycles and exponential spikes during failure. Each device has 2,000 scheduled samples spaced 21.6 minutes apart. Random omissions leave 95,190 of 100,000 rows. Labels are synthetic.

UTC hourly means use vibration (mm/s), temperature (°C) and pressure (PSI). Forward fill covers three missing hours. KNN uses training donors only, falling back to column means for fully missing rows. Online inference abstains below 20 observed buckets or fewer than 24 elapsed hour buckets. Latest bucket can be partial. The standard scaler and imputer fit on devices 1–40. Stride-one windows of 24 hours predict any failed hour in the following 24, including sustained failures. Skip labels with fewer than 22 observed future hours. The stacked 32/16-unit LSTM has 20% dropout and one sigmoid output.

## Held-out results

Devices 41–50 supplied 6,730 windows. The training set had 26,920. See metrics.json.

| Horizon | Probability MAE | Positive-window MAE | Probability RMSE | Median single forward pass |
|---|---:|---:|---:|---:|
| 24 h | 1.07% | 2.70% | 0.0742 | 184 ms |

At 0.80, precision was 97.96% and recall 97.46%. With the last hour failure-free, 479 of 6,007 windows were positive. Precision was 98.71% and recall 96.03%. These are overlapping window metrics from a predictable simulator. They do not establish field reliability or distinct incident detection. No sensor-value regression was trained, so engineering-unit RMSE is unavailable. Timing excludes preprocessing, SHAP, dropout, storage and HTTP.

Exact grouped SHAP enumerates all eight coalitions of three complete sensor histories against standardized zero. The baseline plus signed contributions equals the deterministic probability. Largest positive contribution identifies the leading risk driver. Correlated channels can share credit. Attribution does not establish cause. The middle 95% of 50 stochastic dropout passes is an approximate uncertainty range without calibrated coverage.

![SHAP for five highest risk machines](shap.png)

## Interfaces

- POST /api/sensors/ingest accepts 1–5,000 JSON readings. Example body is `[{"device_id":1,"timestamp":"2026-12-21T12:00:00Z","vibration":12,"temperature":41,"pressure":98}]`. Send ISO timestamps with zone. Writes precede inference, so a failed request may already have persisted data.
- GET /api/devices returns latest states. GET /api/predict/1?horizon=24h returns the cached forecast, one-element horizon probability array, attribution, interval, trend and alert state or a history issue.
- GET /api/alerts?severity=high&page=1 returns 20 newest matching events per page from the last 24 hours by creation time. The UI shows the first page. THRESHOLD defaults to 0.8 with reset below 0.7. Unknown history clears the latch. Tune on local maintenance costs before deployment.
- Socket.IO namespace /realtime emits readings arrays and individual forecast objects. Reconnect reloads state. FastAPI POST /predict accepts an array of objects with device_id and readings. See http://localhost:8000/docs.
- MONGO_URL and REDIS_URL override local defaults. Raw samples expire after 90 days. Redis caches forecasts for five minutes. Forecasts and alerts are separate Mongo collections.

## Scale and limitations

Compose uses standalone Mongo. For a provisioned sharded cluster, connect through mongos and run the following in mongosh after provisioning the collection and before ingesting.

~~~js
sh.enableSharding("iotguard")
db.getSiblingDB("iotguard").sensors.createIndex({device_id:"hashed"})
sh.shardCollection("iotguard.sensors",{device_id:"hashed"})
~~~

The service batches 50 devices and serializes writes in a single Node process. For larger deployments partition durable jobs by device, deduplicate events, enforce stale-data rules, aggregate hourly in storage and load-test. History is capped at 10,000 samples per device. No 1,000-device throughput guarantee. This localhost prototype needs authentication, TLS, secret management, monitoring and operator review before plant use. Never automate shutdowns from this score alone.

## Verification

Run the Python and Node tests from the project directory with the Python environment active.

~~~sh
source .venv/bin/activate
python -m pytest --cov=service --cov=pipeline
npm test
~~~

With the prediction service running on port 8000, check the Node-to-Python integration.

~~~sh
node integration.mjs
~~~

The Cypress browser test uses `/?demo` and fetches `/snapshot.json` through Vite. Cypress is an optional tool outside the locked application dependencies. With Cypress available, start `npx vite --host 127.0.0.1 --port 5173 --strictPort` in an additional terminal, then run `npx cypress run` from the project directory. Port 5173 must be available for Vite. Cypress execution remains unverified in this environment.

The unit runs covered 100% of executable lines in pipeline.py, service.py and api.mjs. Node route tests use in-memory storage and simulated predictions with a real Socket.IO client. integration.mjs uses in-memory storage and real FastAPI inference. Coverage excludes training scripts, database adapters and UI. Chromium smoke checks covered 50 tiles, selection, search and mobile width. A live Chromium test using temporary storage received 50 device forecasts, including 12 high-risk machines, and restored the fleet after reload. Cypress, Docker storage and cluster configuration remain unverified.
