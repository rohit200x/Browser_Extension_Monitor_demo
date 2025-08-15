// backend/reingest_firefox_terms.js
/**
 * Robust reingest script.
 * - Waits for backend to be reachable
 * - Uses API_BASE from env or defaults to http://localhost:4000/api
 * - Retries each term up to 3 times with delays
 *
 * Usage:
 *   # from backend/ folder
 *   $env:API_BASE='http://localhost:4000/api'   # (PowerShell)
 *   node reingest_firefox_terms.js
 */

const axios = require("axios");

const API_BASE = process.env.API_BASE || "http://localhost:4000/api";
const PING_URL = API_BASE.replace(/\/api\/?$/, "/"); // ping root of server
const TERMS = [
  "adblock",
  "privacy",
  "translate",
  "youtube",
  "download",
  "dark",
  "password",
  "security",
  "shopping",
  "vpn",
  "blocker",
  "cookies",
  "tracker",
  "productivity",
  "themes",
  "developer",
  "google",
  "facebook",
  "translate",
  "language",
  "arabic",
  "russian",
  "spanish",
  "german",
  "privacy extension",
  "security",
  "bookmark",
  "notes",
  "password manager",
  "adguard",
  "uBlock",
  "dark reader",
  "video",
  "translate",
  "instagram",
  "speed",
  "performance",
  "proxy",
  "proxy extension",
  "screenshot",
  "tab manager",
  "developer tool",
  "analytics",
];

async function waitForBackend(timeoutMs = 30000, intervalMs = 1000) {
  const start = Date.now();
  console.log(`Waiting for backend at ${PING_URL} ...`);
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await axios.get(PING_URL, { timeout: 3000 });
      if (r.status >= 200 && r.status < 400) {
        console.log("Backend reachable:", PING_URL);
        return;
      }
    } catch (err) {
      // ignore, we'll retry
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Backend not reachable at ${PING_URL} after ${timeoutMs}ms`);
}

async function ingestTerm(q, tries = 3) {
  const url = `${API_BASE.replace(/\/$/, "")}/extensions/ingest/firefox`;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const resp = await axios.post(url, { q }, { timeout: 60000 });
      return {
        success: true,
        imported: resp.data.imported || 0,
        data: resp.data,
      };
    } catch (err) {
      const msg =
        err && err.response
          ? JSON.stringify(err.response.data)
          : (err && err.message) || String(err);
      console.warn(`  [attempt ${attempt}] ingest "${q}" failed: ${msg}`);
      if (attempt < tries) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }
      return { success: false, error: msg };
    }
  }
}

async function main() {
  try {
    await waitForBackend(30000, 1000);
  } catch (e) {
    console.error("Backend not available:", e.message);
    process.exit(1);
  }

  console.log("Starting reingest to", API_BASE);
  for (const q of TERMS) {
    console.log("Ingesting term ->", q);
    const res = await ingestTerm(q, 3);
    if (res.success) {
      console.log(`  Term "${q}" -> imported: ${res.imported}`);
    } else {
      console.error(`  Failed to ingest "${q}" ->`, res.error);
    }
    await new Promise((r) => setTimeout(r, 800)); // polite delay
  }
  console.log("Reingest finished.");
}

main().catch((err) => {
  console.error("Fatal error in reingest script:", err && err.message);
  process.exit(1);
});
