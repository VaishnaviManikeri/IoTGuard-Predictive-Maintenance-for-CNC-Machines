import { MongoClient } from "mongodb";

const url = process.env.MONGO_URL;
if (!url) {
  throw new Error(
    "Set MONGO_URL to a mongos connection string before running this command.",
  );
}

const client = new MongoClient(url);
await client.connect();
try {
  const admin = client.db("admin");
  const hello = await admin.command({ hello: 1 });
  if (hello.msg !== "isdbgrid") {
    throw new Error(
      "MONGO_URL must point to mongos. The local Docker Compose database is standalone and cannot be sharded.",
    );
  }

  const config = client.db("config");
  if (!(await config.collection("databases").findOne({ _id: "iotguard" }))) {
    await admin.command({ enableSharding: "iotguard" });
  }

  const db = client.db("iotguard");
  await db.collection("sensors").createIndex({ device_id: "hashed" });
  if (
    !(await config
      .collection("collections")
      .findOne({ _id: "iotguard.sensors", dropped: { $ne: true } }))
  ) {
    await admin.command({
      shardCollection: "iotguard.sensors",
      key: { device_id: "hashed" },
    });
  }
  console.log("iotguard.sensors is sharded by hashed device_id");
} finally {
  await client.close();
}
