// backend/src/cron/scheduler.js
const cron = require("node-cron");
const firefoxService = require("../services/firefoxService");
const chromeService = require("../services/chromeService");
const Extension = require("../models/Extension");
const Client = require("../models/Client");
const scoreExtension = require("../utils/fraudScorer");
const { flattenLocalizedField } = require("../utils/sanitize");

const scheduleExpr = process.env.CRON_SCHEDULE || "*/15 * * * *";
const FIREFOX_TERMS = (
  process.env.FIREFOX_SEARCH_TERMS ||
  "adblock,shopping,privacy,translate,youtube"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const CHROME_IDS = (process.env.CHROME_IDS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

async function runJob() {
  try {
    console.log("[scheduler] run job - fetching extensions");
    const clients = await Client.find({});

    for (const term of FIREFOX_TERMS) {
      try {
        const addons = await (firefoxService.searchAddonsMultiplePages
          ? firefoxService.searchAddonsMultiplePages(term, 2, 25)
          : firefoxService.searchAddons(term, 1));
        for (const a of addons) {
          await upsert(a, "firefox", clients);
        }
      } catch (err) {
        console.error(
          "[scheduler] firefox term error",
          term,
          err && (err.message || err)
        );
      }
    }

    for (const id of CHROME_IDS) {
      try {
        const data = await chromeService.fetchChromeById(id);
        if (data) await upsert(data, "chrome", clients);
      } catch (err) {
        console.error(
          "[scheduler] chrome id error",
          id,
          err && (err.message || err)
        );
      }
    }

    console.log("[scheduler] done");
  } catch (err) {
    console.error("[scheduler] error", err && (err.message || err));
  }
}

async function upsert(payload, browser, clients) {
  payload.name = flattenLocalizedField(payload.name);
  payload.description = flattenLocalizedField(payload.description);
  payload.developer = flattenLocalizedField(payload.developer);

  const extensionId =
    payload.id || payload.slug || payload.extensionId || payload.extId || null;

  const matchedClientKeywords = [];
  for (const c of clients) {
    const keywords = c.keywords || [];
    const hay = (
      String(payload.name || "") +
      " " +
      String(payload.description || "") +
      " " +
      String(payload.developer || "")
    ).toLowerCase();
    const matches = keywords.filter((kw) =>
      hay.includes(String(kw).toLowerCase())
    );
    if (matches.length)
      matchedClientKeywords.push({ clientId: c._id, keywords: matches });
  }

  const score = scoreExtension(payload, matchedClientKeywords);

  const docData = {
    extensionId: extensionId || undefined,
    store: browser,
    browser,
    name: payload.name,
    description: payload.description,
    developer: payload.developer,
    developer_id: payload.developer_id || payload.developerId,
    version: payload.version,
    permissions: payload.permissions || [],
    rating: payload.rating || 0,
    users: payload.users || 0,
    url: payload.url,
    icons: payload.icons || {},
    keywords: payload.keywords || [],
    fetchedAt: new Date(),
    riskScore: score.label,
    riskNumeric: score.numeric,
    matchedClientKeywords,
  };

  if (!extensionId) {
    console.warn(
      "[scheduler.upsert] missing extensionId for",
      payload.name || "<no name> - inserting as new doc"
    );
    const newDoc = new Extension(
      Object.assign({}, docData, {
        dateAdded: new Date(),
        history: [{ ts: new Date(), change: "ingest/create" }],
      })
    );
    try {
      await newDoc.save();
    } catch (err) {
      console.error(
        "[scheduler.upsert] insert error",
        err && (err.message || err)
      );
    }
    return;
  }

  try {
    const existing = await Extension.findOne({ extensionId, browser });
    if (existing) {
      docData.dateAdded = existing.dateAdded || new Date();
      docData.history = (existing.history || []).concat([
        { ts: new Date(), change: "ingest/update" },
      ]);
    } else {
      docData.dateAdded = new Date();
      docData.history = [{ ts: new Date(), change: "ingest/create" }];
    }
    await Extension.findOneAndUpdate(
      { extensionId, browser },
      { $set: docData },
      { upsert: true }
    );
  } catch (err) {
    console.error(
      "[scheduler.upsert] upsert error for",
      extensionId,
      err && (err.message || err)
    );
  }
}

module.exports = {
  start: () => {
    console.log("[scheduler] scheduling with", scheduleExpr);
    cron.schedule(scheduleExpr, runJob, { scheduled: true });
    // run once immediately
    runJob().catch((e) => console.error(e));
  },
};
