import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import cypress from "cypress";

const host = "http://127.0.0.1:5173";
const vite = spawn(
  process.execPath,
  [
    path.resolve("node_modules/vite/bin/vite.js"),
    "--host",
    "127.0.0.1",
    "--port",
    "5173",
    "--strictPort",
  ],
  { stdio: "inherit" },
);

async function waitForVite() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(host);
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error("Vite did not start on port 5173 within 30 seconds");
}

try {
  await waitForVite();
  const result = await cypress.run({
    browser: "electron",
    config: { baseUrl: host },
  });
  if (result.totalFailed) process.exitCode = 1;
} finally {
  vite.kill();
}
