// backend/src/services/chromeService.js
const axios = require("axios");
const cheerio = require("cheerio");
const { flattenLocalizedField } = require("../utils/sanitize");

/**
 * Simple Chrome Web Store scraper (best-effort).
 * Input: extensionId (the id in the URL)
 * Output: normalized object { id, name, description, developer, rating, users, url, icons, permissions }
 *
 * Notes:
 * - Chrome Web Store has no stable public API. This scraper is fragile and meant for local/dev use.
 * - Use a proxy / rotate user-agents in production to avoid blocks.
 */

const DEFAULT_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

async function fetchChromeById(extensionId) {
  if (!extensionId) return null;
  const url = `https://chrome.google.com/webstore/detail/${extensionId}`;
  try {
    const r = await axios.get(url, {
      headers: DEFAULT_HEADERS,
      timeout: 15000,
    });
    const html = r.data;
    const $ = cheerio.load(html);

    // best-effort: meta tags
    const ogTitle =
      $('meta[property="og:title"]').attr("content") ||
      $('meta[name="title"]').attr("content");
    const ogDesc =
      $('meta[property="og:description"]').attr("content") ||
      $('meta[name="description"]').attr("content");
    const icon =
      $('link[rel="shortcut icon"]').attr("href") ||
      $('meta[property="og:image"]').attr("content");

    // try to locate developer from page
    let developer = "";
    const devSel = $(
      '[data-testid="developer-name"], .e-f-o, .C-b-p-D-Xe.h-C-b-p-D-md'
    )
      .first()
      .text();
    if (devSel && devSel.trim()) developer = devSel.trim();

    // fallback: look for "Offered by" label
    const offeredBy = $('div:contains("Offered by")').next().text();
    if (!developer && offeredBy) developer = offeredBy.trim();

    // rating and users sometimes stored in page as aria-labels
    let rating = null;
    let users = null;
    const ratingText =
      $('div[aria-label*="stars"]').attr("aria-label") ||
      $('meta[itemprop="ratingValue"]').attr("content");
    if (ratingText) {
      // ex: "Rated 4.5 out of 5"
      const m = ratingText.match(/(\d+(\.\d+)?)/);
      if (m) rating = parseFloat(m[1]);
    }

    // users: look for "users" text like "10,000+ users"
    const usersText =
      $('div:contains("users"), span:contains("users")').text() ||
      $('meta[itemprop="interactionCount"]').attr("content");
    if (usersText) {
      const m = usersText.replace(/\s+/g, " ").match(/([\d,\.]+)\+?\s*users/i);
      if (m) {
        users = Number(String(m[1]).replace(/[,\.]/g, ""));
      }
    }

    // fallback: try to extract initial JSON blob (AF_initDataCallback) and parse for more info
    let jsonInfo = null;
    try {
      const re = /AF_initDataCallback\(([^<]+)\);/g;
      let match;
      while ((match = re.exec(html)) !== null) {
        const text = match[1];
        if (
          text &&
          text.indexOf("ds:") !== -1 &&
          text.indexOf("webstore") !== -1
        ) {
          // try a rough JSON extraction
          const objText = text.replace(/^\s*\(|\);\s*$/g, "");
          try {
            const parsed = JSON.parse(objText);
            jsonInfo = parsed;
            break;
          } catch (e) {
            // not strict JSON; ignore
          }
        }
      }
    } catch (e) {
      /* ignore */
    }

    // normalize
    const payload = {
      id: extensionId,
      name: flattenLocalizedField(ogTitle || $("h1").first().text() || ""),
      description: flattenLocalizedField(
        ogDesc ||
          $('meta[name="description"]').attr("content") ||
          $('div[jsname="SnTo0b"]').text() ||
          ""
      ),
      developer: flattenLocalizedField(developer || ""),
      rating: rating || 0,
      users: users || 0,
      url,
      icons: {
        small: icon || null,
      },
      permissions: [], // Chrome store page doesn't expose manifest easily; permissions require fetching CRX or manifestparser
    };

    return payload;
  } catch (err) {
    console.error(
      "[chromeService] fetch error for",
      extensionId,
      err && (err.message || err)
    );
    return null;
  }
}

module.exports = { fetchChromeById };
