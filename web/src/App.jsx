import { useEffect, useState } from "react";

function timeAgo(iso) {
  if (!iso) return "never";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  return `${Math.round(s / 60)}m ago`;
}

export default function App() {
  const [sites, setSites] = useState([]);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [apiDown, setApiDown] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/sites");
      if (!res.ok) throw new Error(res.status);
      setSites(await res.json());
      setApiDown(false);
    } catch {
      setApiDown(true);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  async function add(e) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error || `Error ${res.status}`);
      return;
    }
    setUrl("");
    load();
  }

  async function remove(id) {
    await fetch(`/api/sites/${id}`, { method: "DELETE" });
    load();
  }

  const up = sites.filter((s) => s.status === "up").length;

  return (
    <main>
      <header>
        <h1>Uptime Monitor</h1>
        <p className="muted">
          {sites.length} sites · {up} up · {sites.length - up} not up
        </p>
      </header>

      {apiDown && <div className="banner">Cannot reach the API. Is the api container running?</div>}

      <form onSubmit={add}>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
        />
        <button type="submit">Add</button>
      </form>
      {error && <p className="error">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>Status</th>
            <th>URL</th>
            <th>Code</th>
            <th>Response</th>
            <th>Checked</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {sites.map((s) => (
            <tr key={s.id}>
              <td>
                <span className={`badge ${s.status}`}>{s.status}</span>
              </td>
              <td className="url">{s.url}</td>
              <td>{s.status_code ?? s.last_error ?? "-"}</td>
              <td>{s.response_ms != null ? `${s.response_ms} ms` : "-"}</td>
              <td className="muted">{timeAgo(s.checked_at)}</td>
              <td>
                <button className="link" onClick={() => remove(s.id)}>
                  remove
                </button>
              </td>
            </tr>
          ))}
          {sites.length === 0 && (
            <tr>
              <td colSpan="6" className="muted">
                No sites yet. Add one above.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
