import express from "express";
import { Server } from "socket.io";
import { createServer } from "node:http";
export function api(store, predict, threshold = 0.8) {
  const app = express(),
    server = createServer(app),
    io = new Server(server).of("/realtime");
  app.use(express.json({ limit: "3mb" }), express.static("dist"));
  let queue = Promise.resolve();
  app.post("/api/sensors/ingest", async (req, res) => {
    const rows = req.body;
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 5000 ||
      rows.some(
        (r) =>
          !r ||
          !Number.isSafeInteger(r.device_id) ||
          r.device_id < 1 ||
          typeof r.timestamp !== "string" ||
          !Number.isFinite(Date.parse(r.timestamp)) ||
          !["temperature", "vibration", "pressure"].every((k) =>
            Number.isFinite(r[k]),
          ),
      )
    )
      return res.sendStatus(400);
    const clean = rows.map(
      ({ device_id, timestamp, vibration, temperature, pressure }) => ({
        device_id,
        timestamp: new Date(timestamp),
        vibration,
        temperature,
        pressure,
      }),
    );
    const task = queue.then(async () => {
      await store.insert(clean);
      io.emit("readings", clean);
      const ids = [...new Set(clean.map((r) => r.device_id))];
      while (ids.length) {
        const batch = await Promise.all(
          ids
            .splice(0, 50)
            .map(async (device_id) => ({
              device_id,
              readings: await store.history(device_id),
            })),
        );
        for (const row of await predict(batch)) {
          const previous = await store.get(row.device_id);
          row.alert =
            row.risk >= threshold ||
            (!!previous?.alert && row.risk >= threshold - 0.1);
          if (row.alert && !previous?.alert)
            await store.alert({
              ...row,
              severity: "high",
              created: new Date(),
            });
          await store.put(row);
          io.emit("forecast", row);
        }
      }
    });
    queue = task.catch(console.error);
    await task;
    res.json({ accepted: rows.length });
  });
  app.get("/api/devices", async (_, res) => res.json(await store.all()));
  app.get("/api/predict/:id", async (req, res) => {
    if (req.query.horizon && req.query.horizon !== "24h")
      return res.sendStatus(400);
    const row = await store.get(Number(req.params.id));
    if (!row) return res.sendStatus(404);
    res.json(row);
  });
  app.get("/api/alerts", async (req, res) => {
    const page = Number(req.query.page || 1);
    if (!Number.isSafeInteger(page) || page < 1) return res.sendStatus(400);
    res.json(await store.alerts(req.query.severity, (page - 1) * 20));
  });
  return server;
}
