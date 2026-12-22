import { MongoClient } from "mongodb";
import { createClient } from "redis";

const db = new MongoClient(
  process.env.MONGO_URL || "mongodb://127.0.0.1:27017",
).db("iotguard");
const cache = createClient({
  url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
});
cache.on("error", console.error);
await cache.connect();
if (!(await db.listCollections({ name: "sensors" }).hasNext()))
  await db.createCollection("sensors", {
    timeseries: {
      timeField: "timestamp",
      metaField: "device_id",
      granularity: "minutes",
    },
    expireAfterSeconds: 7776000,
  });
const s = db.collection("sensors"),
  f = db.collection("forecasts"),
  a = db.collection("alerts");
await s.createIndex({ device_id: 1, timestamp: -1 });
await f.createIndex({ device_id: 1 }, { unique: true });
await a.createIndex({ created: -1 });
const fields = { projection: { _id: 0 } };
export const store = {
  insert: (rows) => s.insertMany(rows),
  async history(device_id) {
    const last = await s.findOne({ device_id }, { sort: { timestamp: -1 } });
    return s
      .find(
        {
          device_id,
          timestamp: { $gte: new Date(+last.timestamp - 86400000) },
        },
        fields,
      )
      .sort({ timestamp: -1 })
      .limit(10000)
      .toArray();
  },
  async get(device_id) {
    return (
      JSON.parse(await cache.get("forecast:" + device_id)) ||
      f.findOne({ device_id }, fields)
    );
  },
  async put(row) {
    await f.replaceOne({ device_id: row.device_id }, row, { upsert: true });
    await cache.set("forecast:" + row.device_id, JSON.stringify(row), {
      EX: 300,
    });
  },
  all: () => f.find({}, fields).toArray(),
  alert: (row) => a.insertOne(row),
  alerts: (severity, skip) =>
    a
      .find(
        {
          created: { $gte: new Date(Date.now() - 86400000) },
          ...(severity ? { severity } : {}),
        },
        fields,
      )
      .sort({ created: -1 })
      .skip(skip)
      .limit(20)
      .toArray(),
};
