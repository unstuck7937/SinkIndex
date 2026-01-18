import React from "react";
import TierBadge from "./TierBadge.jsx";

const tierToPct = (tier) => {
  const map = { T1: 100, T2: 85, T3: 70, T4: 55, T5: 40, T6: 25, T7: 10 };
  return map[tier] ?? 10;
};

const tierToVar = (tier) => {
  const map = {
    T1: "var(--t1)",
    T2: "var(--t2)",
    T3: "var(--t3)",
    T4: "var(--t4)",
    T5: "var(--t5)",
    T6: "var(--t6)",
    T7: "var(--t7)",
  };
  return map[tier] ?? "var(--accent)";
};

export default function RatioRow({ ratio, onClick, onHover, onLeave }) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => onHover?.(ratio.id)}
      onMouseLeave={() => onLeave?.()}
      className="ratioRow"
      data-tier={ratio.tier}
      style={{
        width: "100%",
        textAlign: "left",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 12,
        background: "rgba(255,255,255,0.02)",
        cursor: "pointer",
      }}
    >
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <div style={{ fontWeight: 800 }}>{ratio.name}</div>
          <div className="muted" style={{ marginTop: 4, fontSize: 12 }}>
            Measurement: <span style={{ color: "var(--text)" }}>{ratio.value}</span>{" "}
            {ratio.unit ? <span className="muted">{ratio.unit}</span> : null}
            {" • "}
            Ideal: <span style={{ color: "var(--text)" }}>{ratio.idealText}</span>
          </div>
        </div>
        <TierBadge tier={ratio.tier} />
      </div>

      <div style={{ marginTop: 10 }}>
        <div
          style={{
            height: 10,
            borderRadius: 999,
            border: "1px solid var(--border)",
            background: "rgba(0,0,0,0.25)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${tierToPct(ratio.tier)}%`,
              height: "100%",
              background: tierToVar(ratio.tier),
              opacity: 0.9,
            }}
          />
        </div>
		{ratio.missing?.length ? (
		  <div className="muted" style={{ marginTop: 6, fontSize: 12 }}>
		    Missing: {ratio.missing.join(", ")}
		  </div>
		) : null}
      </div>
    </button>
  );
}
