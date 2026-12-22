import { api } from "./api.mjs";
const temporary = process.argv.includes("--memory");
const { store } = await import(temporary ? "./memory.mjs" : "./mongo.mjs");
console.log(temporary ? "Temporary demo storage" : "MongoDB and Redis connected");
const threshold = Number(process.env.THRESHOLD || 0.8);
if (!(threshold > 0.1 && threshold <= 1)) throw Error("Invalid THRESHOLD");
api(
  store,
  async (batch) => {
    const response = await fetch("http://127.0.0.1:8000/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) throw Error(await response.text());
    return response.json();
  },
  threshold,
).listen(3000, "127.0.0.1");
