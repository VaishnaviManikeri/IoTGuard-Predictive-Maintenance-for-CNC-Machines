// Single-process demo. Restart the server to clear readings and alerts.
const readings = new Map();
const latest = new Map();
const alerts = [];
const day = 86400000;

export const store = {
  insert(rows) {
    for (const row of rows) {
      if (!readings.has(row.device_id)) readings.set(row.device_id, []);
      readings.get(row.device_id).push(row);
    }
  },
  history(id) {
    const rows = readings.get(id).sort((a,b) => b.timestamp - a.timestamp);
    const recent = rows.filter(r => rows[0].timestamp - r.timestamp <= day).slice(0,10000);
    readings.set(id, recent);
    return recent;
  },
  get: id => latest.get(id),
  put: row => latest.set(row.device_id, row),
  all: () => [...latest.values()],
  alert: row => alerts.unshift(row),
  alerts: (severity, skip) => alerts
    .filter(a => Date.now() - a.created <= day && (!severity || a.severity === severity))
    .slice(skip, skip + 20)
};
