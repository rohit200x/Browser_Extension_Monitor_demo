import React from "react";

function RatingStars({ rating }) {
  const r = Number(rating) || 0;
  const full = Math.floor(r);
  const half = r - full >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);
  return (
    <div className="rating-stars">
      {Array.from({ length: full }).map((_, i) => (
        <span key={"f" + i}>★</span>
      ))}
      {half && <span>☆</span>}
      {Array.from({ length: empty }).map((_, i) => (
        <span key={"e" + i}>☆</span>
      ))}
      <small className="rating-num">{rating ? rating.toFixed(1) : "—"}</small>
    </div>
  );
}

export default function ExtensionCard({ ext }) {
  const risk = (ext.riskScore || "low").toLowerCase();
  const riskClass =
    risk === "high"
      ? "risk-high"
      : risk === "medium"
      ? "risk-medium"
      : "risk-low";
  const users = ext.users ? Number(ext.users) : 0;
  const popularity = Math.min(
    100,
    Math.round(users > 0 ? (Math.log10(users + 1) / 6) * 100 : 0)
  ); // simple normalized bar

  return (
    <article className="card">
      <div className="card-header">
        <div className="icon-placeholder">
          {ext.icons && (ext.icons.small || ext.icons.icon) ? (
            <img src={ext.icons.small || ext.icons.icon} alt="" />
          ) : (
            <div className="initial">{(ext.name || "")[0] || "?"}</div>
          )}
        </div>
        <div className="title-wrap">
          <h3 className="title">{ext.name}</h3>
          <div className="subtitle">
            {ext.developer || ext.developer_id || "—"}
          </div>
        </div>
        <div className={`risk-badge ${riskClass}`}>{risk.toUpperCase()}</div>
      </div>

      <div className="card-body">
        <p className="desc">
          {ext.description ? ext.description.slice(0, 240) : "No description"}
        </p>

        <div className="meta-row">
          <div className="meta-item">
            <div className="meta-label">Rating</div>
            <RatingStars rating={ext.rating} />
          </div>

          <div className="meta-item">
            <div className="meta-label">Popularity</div>
            <div className="pop-bar">
              <div className="pop-fill" style={{ width: `${popularity}%` }} />
            </div>
            <small className="meta-small">
              {ext.users ? Number(ext.users).toLocaleString() : "—"}
            </small>
          </div>

          <div className="meta-item">
            <div className="meta-label">Keywords</div>
            <div className="meta-small">
              {ext.matchedClientKeywords && ext.matchedClientKeywords.length
                ? "✔"
                : "—"}
            </div>
          </div>
        </div>

        <div className="card-footer">
          <div className="store">{ext.browser || ext.store || "—"}</div>
          <a
            className="open-link"
            href={ext.url || "#"}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open
          </a>
        </div>
      </div>
    </article>
  );
}
