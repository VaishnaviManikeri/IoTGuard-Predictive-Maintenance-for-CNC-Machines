import { api } from "./api.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { io } from "socket.io-client";
import { once } from "node:events";
test("ingest, socket delivery, cooldown and queries", async (t) => {
  const list = [],
    events = [],
    map = new Map();
  const server = api(
    {
      insert: (r) => list.push(...r),
      history: () => list,
      get: (id) => map.get(id),
      put: (r) => map.set(r.device_id, r),
      alert: (r) => events.push(r),
      alerts: () => events,
      all: () => [...map.values()],
    },
    (batch) =>
      batch.map((r) => ({
        device_id: r.device_id,
        risk: list.at(-1).vibration,
      })),
  );
  server.listen(0);
  await once(server, "listening");
  const root = "http://localhost:" + server.address().port;
  const socket = io(root + "/realtime");
  t.after(() => {
    socket.close();
    server.close();
  });
  await once(socket, "connect");
  const forecast = once(socket, "forecast");
  const get = (url) => fetch(root + "/api/" + url);
  const send = (v) =>
    fetch(root + "/api/sensors/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([
        {
          device_id: 1,
          temperature: 2,
          pressure: 1,
          timestamp: new Date(),
          vibration: v,
        },
      ]),
    });
  assert.equal((await send(null)).status, 400);
  assert.equal((await get("predict/1")).status, 404);
  for (const v of [0.9, 0.75, 0.85, 0.4, 0.9])
    assert.equal((await send(v)).status, 200);
  assert.equal((await forecast)[0].risk, 0.9);
  assert.equal((await (await get("alerts?severity=high")).json()).length, 2);
  assert.equal((await get("alerts?page=-1")).status, 400);
  assert.equal((await get("predict/1?horizon=1h")).status, 400);
  assert.equal((await (await get("devices")).json()).length, 1);
  assert.equal((await (await get("predict/1")).json()).alert, true);
});
