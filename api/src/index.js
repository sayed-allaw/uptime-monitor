import express from "express";
import pg from "pg";

// Connection settings come from environment variables (set them in .env / docker-compose):
// PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
const pool = new pg.Pool();

const PORT = Number(process.env.PORT || 3000);
const CHECK_INTERVAL_SECONDS = Number(process.env.CHECK_INTERVAL_SECONDS || 60);
const REQUEST_TIMEOUT_MS = 10000;

const app = express();
app.use(express.json());

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sites (
      id          SERIAL PRIMARY KEY,
      url         TEXT NOT NULL UNIQUE,
      status      TEXT NOT NULL DEFAULT 'pending',
      status_code INTEGER,
      response_ms INTEGER,
      last_error  TEXT,
      checked_at  TIMESTAMPTZ,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

async function checkSite(site) {
  const started = Date.now();
  let status = "down";
  let statusCode = null;
  let error = null;
  try {
    const res = await fetch(site.url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    statusCode = res.status;
    status = res.ok ? "up" : "down";
  } catch (err) {
    error =
      err.name === "TimeoutError"
        ? "timeout"
        : err.cause?.code || err.cause?.errors?.[0]?.code || err.cause?.message || err.message;
  }
  const responseMs = Date.now() - started;
  await pool.query(
    `UPDATE sites SET status=$1, status_code=$2, response_ms=$3, last_error=$4, checked_at=now() WHERE id=$5`,
    [status, statusCode, responseMs, error, site.id]
  );
  console.log(`[check] ${site.url} -> ${status} ${statusCode ?? error} ${responseMs}ms`);
}

async function checkAll() {
  try {
    const { rows } = await pool.query("SELECT id, url FROM sites");
    await Promise.all(rows.map(checkSite));
  } catch (err) {
    console.error("[check] failed:", err.message);
  }
}

// Health endpoint: used by Docker healthchecks and later by monitoring.
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "ok" });
  } catch (err) {
    res.status(503).json({ status: "error", db: err.message });
  }
});

app.get("/api/sites", async (_req, res) => {
  const { rows } = await pool.query("SELECT * FROM sites ORDER BY id");
  res.json(rows);
});

app.post("/api/sites", async (req, res) => {
  const url = String(req.body?.url || "").trim();
  if (!/^https?:\/\/.+/i.test(url)) {
    return res.status(400).json({ error: "URL must start with http:// or https://" });
  }
  try {
    const { rows } = await pool.query("INSERT INTO sites (url) VALUES ($1) RETURNING *", [url]);
    checkSite(rows[0]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "URL already added" });
    throw err;
  }
});

app.delete("/api/sites/:id", async (req, res) => {
  await pool.query("DELETE FROM sites WHERE id=$1", [req.params.id]);
  res.status(204).end();
});

async function start() {
  // The database container may need a few seconds to be ready.
  for (let attempt = 1; ; attempt++) {
    try {
      await initDb();
      break;
    } catch (err) {
      if (attempt >= 10) throw err;
      console.log(`[db] not ready (${err.message}), retry ${attempt}/10 in 3s`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  app.listen(PORT, "0.0.0.0", () => console.log(`[api] listening on 0.0.0.0:${PORT}`));
  checkAll();
  setInterval(checkAll, CHECK_INTERVAL_SECONDS * 1000);
}

start().catch((err) => {
  console.error("[api] failed to start:", err.message);
  process.exit(1);
});
