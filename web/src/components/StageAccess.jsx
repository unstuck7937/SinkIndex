import React, { useMemo, useState } from "react";

export default function StageAccess({ onUnlock }) {
  const expected = useMemo(() => {
    // Set in .env as VITE_ALPHA_KEY for deployments.
    // Fallback keeps local dev usable.
    return (import.meta.env.VITE_ALPHA_KEY || "").trim() || "SINKINDEX-ALPHA";
  }, []);

  const [key, setKey] = useState("");
  const [error, setError] = useState("");

  function submit(e) {
    e.preventDefault();
    const k = key.trim();
    if (!k) return;

    if (k === expected) {
      setError("");
      onUnlock();
      return;
    }

    setError("Invalid alpha key");
  }

  return (
    <div className="container" style={{ maxWidth: 920, paddingTop: 64 }}>
      <div className="card fade-in" style={{ padding: 28 }}>
        <div className="badge" style={{ marginBottom: 14 }}>
          Private Alpha
        </div>
        <h1 className="heroTitle" style={{ margin: 0, lineHeight: 1.08 }}>
          Enter alpha key
        </h1>
        <p className="heroSub" style={{ marginTop: 12, marginBottom: 18, maxWidth: 620 }}>
          SinkIndex is currently invite-only. Enter the alpha key to continue.
        </p>

        <form onSubmit={submit} className="row" style={{ gap: 10, alignItems: "center" }}>
          <input
            className="input"
            placeholder="Alpha key"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              if (error) setError("");
            }}
            style={{ flex: 1, minWidth: 220 }}
            autoFocus
          />
          <button className="btn primary" type="submit">
            Unlock
          </button>
        </form>

        {error && (
          <div style={{ marginTop: 10, color: "#ff9aa6", fontWeight: 600 }}>
            {error}
          </div>
        )}

        <div className="muted" style={{ marginTop: 18, fontSize: 13 }}>
          Tip: for deployments, set <b>VITE_ALPHA_KEY</b> in your hosting environment.
        </div>
      </div>
    </div>
  );
}
