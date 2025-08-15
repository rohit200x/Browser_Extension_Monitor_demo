// backend/src/utils/fraudScorer.js
/**
 * Improved rule-based fraud scorer.
 * Returns { numeric: 0|1|2, label: 'low'|'medium'|'high', score: 0..100 }
 *
 * Rules summary (higher weight than before):
 * - Suspicious permissions: big weight (+50)
 * - Client keyword matches: +30 per unique client (capped)
 * - Very low user counts (<1000) add weight (+20)
 * - Known suspicious URL shorteners add weight (+30)
 * - Developer suspicious patterns add small weight (+10)
 *
 * Thresholds:
 * - score >= 60 -> high
 * - score >= 25 -> medium
 * - else low
 */

const SUSPICIOUS_PERMISSIONS = [
  "webrequest",
  "webrequestblocking",
  "declarativenetrequest",
  "cookies",
  "history",
  "nativemessaging",
  "management",
];

function hasSuspiciousPermission(perms = []) {
  const low = perms.map((p) => String(p || "").toLowerCase());
  return SUSPICIOUS_PERMISSIONS.some((s) => low.includes(s));
}

function checkUrlSuspicious(url = "") {
  if (!url) return false;
  const u = String(url).toLowerCase();
  return (
    u.includes("bit.ly") ||
    u.includes("tinyurl") ||
    u.includes("dl.dropbox") ||
    u.includes("drive.google.com")
  );
}

function checkDevSuspicious(dev = "") {
  if (!dev) return false;
  const d = String(dev).toLowerCase();
  if (
    d.includes("unknown") ||
    d.includes("test") ||
    d.includes("dev") ||
    d.match(/\d{4}/)
  )
    return true;
  return false;
}

function scoreExtension(payload = {}, matchedClientKeywords = []) {
  let score = 0;

  try {
    // permissions
    if (Array.isArray(payload.permissions) && payload.permissions.length) {
      if (hasSuspiciousPermission(payload.permissions)) score += 50;
    }

    // matched client keywords — give significant weight but cap to avoid runaway
    if (Array.isArray(matchedClientKeywords) && matchedClientKeywords.length) {
      score += Math.min(60, matchedClientKeywords.length * 30);
    }

    // low user counts
    const users = Number(payload.users || 0);
    if (users > 0 && users < 1000) score += 20;
    else if (users === 0) score += 8; // unknown/no data gives small bump

    // suspicious URL shorteners
    if (checkUrlSuspicious(payload.url)) score += 30;

    // dev heuristics
    if (checkDevSuspicious(payload.developer)) score += 10;

    // name-based obvious red flags
    const name = String(payload.name || "").toLowerCase();
    if (
      name.includes("crack") ||
      name.includes("free vpn scam") ||
      name.includes("clickbait")
    )
      score += 40;

    // clamp
    if (score < 0) score = 0;
    if (score > 100) score = 100;
  } catch (e) {
    score = 0;
  }

  let numeric = 0;
  let label = "low";
  if (score >= 60) {
    numeric = 2;
    label = "high";
  } else if (score >= 25) {
    numeric = 1;
    label = "medium";
  } else {
    numeric = 0;
    label = "low";
  }

  return { numeric, label, score };
}

module.exports = scoreExtension;
