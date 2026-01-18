import React from "react";

export default function TierBadge({ tier }) {
  return (
    <span className="tierBadge" data-tier={tier}>
      {tier}
    </span>
  );
}
