import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { io } from "socket.io-client";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { useReactTable, getCoreRowModel } from "@tanstack/react-table";
import "./style.css";
const demo = Boolean(window.iotSnapshot) || new URLSearchParams(location.search).has("demo"),
  pct = (x) => (x == null ? "—" : (100 * x).toFixed(1) + "%"),
  name = (id) => "CNC-" + String(id).padStart(3, "0");
const level = (d) =>
  d.issue
    ? "Unknown"
    : (d.alert ?? d.risk >= 0.8)
      ? "High"
      : d.risk >= 0.4
        ? "Watch"
        : "Low";
const columns = ["Machine", "Risk", "Top contributor", "Time (UTC)"].map(
  (header, i) => ({
    header,
    accessorFn: (d) =>
      [
        name(d.device_id),
        pct(d.risk),
        d.top || "—",
        new Date(d.created || d.timestamp)
          .toISOString()
          .slice(0, 16)
          .replace("T", " "),
      ][i],
  }),
);
function Alerts({ data, select }) {
  const table = useReactTable({
    columns,
    data,
    getCoreRowModel: getCoreRowModel(),
  });
  return (
    <section>
      <h3>{demo ? "High-risk machines" : "Alerts · last 24 hours"}</h3>
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.header}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id} onClick={() => select(r.original.device_id)}>
              {r.getVisibleCells().map((c) => (
                <td key={c.id}>{c.getValue()}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!data.length && <p>No recent alerts</p>}
    </section>
  );
}
function Details({ d }) {
  const [key, set] = useState("vibration");
  if (!d) return <section>Waiting for telemetry</section>;
  return (
    <section>
      <div className="row">
        <h2>{name(d.device_id)}</h2>
        <b className={level(d)}>{level(d)} risk</b>
      </div>
      {d.issue || (
        <>
          <small>Failure probability · next 24 hours</small>
          <h1>{pct(d.risk)}</h1>
          <p>Latest reading · {new Date(d.timestamp).toISOString().slice(0,16).replace("T"," ")} UTC</p>
          <small>95% dropout range {d.interval.map(pct).join(" – ")}</small>
          <hr />
          <h3>What drives the risk?</h3>
          {Object.entries(d.shap)
            .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
            .map(([k, v]) => (
              <div key={k}>
                <div className="row">
                  {k}
                  <strong>
                    {v > 0 ? "+" : ""}
                    {(100 * v).toFixed(1)} pp
                  </strong>
                </div>
                <div className="track">
                  <div
                    style={{
                      width: Math.min(100, Math.abs(v) * 100) + "%",
                      background: v > 0 ? "#df5047" : "#159a84",
                    }}
                  />
                </div>
              </div>
            ))}
          <small>SHAP · change from {pct(d.baseline)} baseline</small>
          <hr />
          <div className="row">
            <h3>Past 24 hours</h3>
            <select value={key} onChange={(e) => set(e.target.value)}>
              {Object.keys(d.shap).map((k, i) => (
                <option key={k} value={k}>
                  {k} ({["mm/s", "°C", "PSI"][i]})
                </option>
              ))}
            </select>
          </div>
          <ResponsiveContainer width="100%" height={164}>
            <LineChart data={d.trend}>
              <CartesianGrid vertical={false} stroke="#e6ebef" />
              <XAxis
                dataKey="time"
                tickFormatter={(t) => t.slice(11, 16)}
                minTickGap={32}
              />
              <YAxis width={38} domain={["auto", "auto"]} />
              <Tooltip />
              <Line
                dataKey={key}
                stroke="#087e77"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
          <small>
            UTC · {d.trend.filter((t) => t.imputed).length} hours imputed
          </small>
        </>
      )}
    </section>
  );
}
function App() {
  const [rows, update] = useState([]),
    [alerts, save] = useState([]),
    [id, select] = useState(),
    [q, search] = useState(""),
    [filter, set] = useState("All"),
    [status, show] = useState(demo ? "Model snapshot" : "Connecting");
  useEffect(() => {
    if (window.iotSnapshot) return update(window.iotSnapshot);
    if (demo) {
      fetch("/snapshot.json")
        .then((r) => r.json())
        .then(update);
      return;
    }
    const socket = io("/realtime");
    const refresh = () =>
      fetch("/api/alerts?severity=high")
        .then((r) => r.json())
        .then(save);
    socket.on("connect", () => {
      show("Live");
      fetch("/api/devices")
        .then((r) => r.json())
        .then(update);
      refresh();
    });
    socket.on("disconnect", () => show("Offline"));
    socket.on("forecast", (d) => {
      update((old) => [...old.filter((x) => x.device_id !== d.device_id), d]);
      if (d.alert) refresh();
    });
    return () => socket.close();
  }, []);
  const sorted = [...rows].sort((a, b) => (b.risk ?? -1) - (a.risk ?? -1)),
    high = sorted.filter((d) => level(d) === "High");
  const visible = sorted.filter(
    (d) =>
      name(d.device_id).toLowerCase().includes(q.toLowerCase()) &&
      (filter === "All" || filter === level(d)),
  );
  return (
    <>
      <header>
        <strong>◈ IoTGuard</strong> Pune / Plant 01 <span>● {status}</span>
      </header>
      <main>
        <h1>Machine health</h1>
        <p>Next 24 hours · CNC machining line · Synthetic readings</p>
        <article>
          <div>
            <section>
              <div className="row">
                <h3>Device fleet</h3>
                <input
                  placeholder="Search CNC ID"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              <nav>
                {["All", "High", "Watch", "Low", "Unknown"].map((k) => (
                  <button
                    key={k}
                    className={filter === k ? "active" : ""}
                    onClick={() => set(k)}
                  >
                    {k}{" "}
                    {rows.filter((d) => k === "All" || level(d) === k).length}
                  </button>
                ))}
              </nav>
              <div className="grid">
                {visible.map((d) => (
                  <button
                    key={d.device_id}
                    className={
                      level(d) +
                      (d.device_id === (id ?? sorted[0]?.device_id)
                        ? " selected"
                        : "")
                    }
                    onClick={() => select(d.device_id)}
                  >
                    {name(d.device_id)}
                    <strong>{pct(d.risk)}</strong>
                  </button>
                ))}
              </div>
              {!visible.length && <p>No matching devices</p>}
            </section>
            <Alerts data={demo ? high : alerts} select={select} />
          </div>
          <aside>
            <Details d={rows.find((d) => d.device_id === id) || sorted[0]} />
          </aside>
        </article>
      </main>
    </>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
