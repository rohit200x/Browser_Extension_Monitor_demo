// backend/src/controllers/extensionController.js
const Extension = require("../models/Extension");
const Client = require("../models/Client");
const firefoxService = require("../services/firefoxService");
const chromeService = require("../services/chromeService");
const scoreExtension = require("../utils/fraudScorer");
const { flattenLocalizedField } = require("../utils/sanitize");

/**
 * Extension controller: search/list + ingestion endpoints.
 * This version normalizes returned docs for the frontend (flattens localized fields,
 * ensures numeric fields exist, and computes fallback risk if missing).
 */

// Helper: return a plain string for possibly-localized field
function normalizeStringField(field) {
  if (field === undefined || field === null) return "";
  if (typeof field === "string") return field;
  try {
    return flattenLocalizedField(field);
  } catch (e) {
    try {
      return String(field);
    } catch (err) {
      return "";
    }
  }
}

// Helper: normalize a DB extension doc before sending to client
async function normalizeDoc(doc) {
  // doc may be a Mongoose document or plain object
  const d = Object.assign({}, doc);

  d.name = normalizeStringField(d.name);
  d.description = normalizeStringField(d.description);
  d.developer = normalizeStringField(d.developer);
  d.browser =
    d.browser ||
    d.store ||
    (d.store && String(d.store)) ||
    (d.browser ? String(d.browser) : "");
  d.icons = d.icons || (d.icon ? { small: d.icon } : {}) || {};
  // numeric normalizations
  d.rating =
    d.rating === null || d.rating === undefined ? 0 : Number(d.rating) || 0;
  d.users =
    d.users === null || d.users === undefined ? 0 : Number(d.users) || 0;
  d.matchedClientKeywords = Array.isArray(d.matchedClientKeywords)
    ? d.matchedClientKeywords
    : d.matchedClientKeywords
    ? [d.matchedClientKeywords]
    : [];
  // risk fallback: if missing compute quickly
  if (!d.riskScore || d.riskScore === "") {
    try {
      const sc = await scoreExtension(d, d.matchedClientKeywords || []);
      d.riskScore = sc.label;
      d.riskNumeric = sc.numeric;
    } catch (e) {
      d.riskScore = "low";
      d.riskNumeric = 0;
    }
  }
  // ensure url present
  d.url = d.url || d.detail_url || d.homepage || "";
  return d;
}

exports.searchExtensions = async (req, res) => {
  try {
    const {
      q = "",
      browser,
      risk,
      sort = "date",
      page = 1,
      pageSize = 8,
    } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const size = Math.min(200, Math.max(1, parseInt(pageSize, 10) || 8));

    const mongoQuery = {};
    if (browser) mongoQuery.browser = browser;
    if (risk) mongoQuery.riskScore = risk;
    if (q && String(q).trim().length) mongoQuery.$text = { $search: String(q) };

    let query;
    if (q && (!req.query.sort || req.query.sort === "relevance")) {
      query = Extension.find(mongoQuery, {
        score: { $meta: "textScore" },
      }).sort({ score: { $meta: "textScore" } });
    } else {
      query = Extension.find(mongoQuery);
      if (sort === "date") query = query.sort({ fetchedAt: -1 });
      else if (sort === "popularity") query = query.sort({ users: -1 });
      else if (sort === "rating") query = query.sort({ rating: -1 });
      else if (sort === "risk") query = query.sort({ riskNumeric: -1 });
      else query = query.sort({ fetchedAt: -1 });
    }

    const skip = (pageNum - 1) * size;
    const rawResults = await query.skip(skip).limit(size).lean().exec();
    // normalize every document
    const results = [];
    for (const r of rawResults) {
      try {
        results.push(await normalizeDoc(r));
      } catch (e) {
        // if normalize fails, still send minimal data
        results.push({
          _id: r._id,
          name: r && r.name ? normalizeStringField(r.name) : "",
          description:
            r && r.description ? normalizeStringField(r.description) : "",
          developer: r && r.developer ? normalizeStringField(r.developer) : "",
          rating: r.rating || 0,
          users: r.users || 0,
          riskScore: r.riskScore || "low",
          url: r.url || "",
        });
      }
    }

    const total = await Extension.countDocuments(mongoQuery);

    res.json({ total, page: pageNum, pageSize: size, results });
  } catch (err) {
    console.error("[searchExtensions] error", err && err.message);
    res.status(500).json({ error: err.message || String(err) });
  }
};

exports.getExtension = async (req, res) => {
  try {
    const ext = await Extension.findById(req.params.id).lean();
    if (!ext) return res.status(404).json({ error: "Not found" });
    const normalized = await normalizeDoc(ext);
    res.json(normalized);
  } catch (err) {
    console.error("[getExtension] error", err && err.message);
    res.status(500).json({ error: err.message || String(err) });
  }
};

exports.ingestFirefoxByQuery = async (req, res) => {
  try {
    const { q, clientId } = req.body;
    if (!q) return res.status(400).json({ error: "q required" });

    const addons = await (firefoxService.searchAddonsMultiplePages
      ? firefoxService.searchAddonsMultiplePages(q, 2, 25)
      : firefoxService.searchAddons(q, 1));
    const saved = [];
    const clients = await Client.find({});

    for (const a of addons) {
      const doc = await upsertExtensionFromPayload(a, "firefox", clients);
      saved.push(doc);
    }
    // normalize before sending
    const norm = [];
    for (const s of saved) norm.push(await normalizeDoc(s));
    res.json({ imported: saved.length, saved: norm });
  } catch (err) {
    console.error("[ingestFirefoxByQuery] error", err && err.message);
    res.status(500).json({ error: err.message || String(err) });
  }
};

exports.ingestChromeById = async (req, res) => {
  try {
    const { id, clientId } = req.body;
    if (!id) return res.status(400).json({ error: "id required" });

    const data = await chromeService.fetchChromeById(id);
    if (!data)
      return res.status(404).json({ error: "Not found or scraping failed" });

    const clients = await Client.find({});
    const doc = await upsertExtensionFromPayload(data, "chrome", clients);
    const normalized = await normalizeDoc(doc);
    res.json(normalized);
  } catch (err) {
    console.error("[ingestChromeById] error", err && err.message);
    res.status(500).json({ error: err.message || String(err) });
  }
};

// helper upsert (safe insertion/upsert logic)
async function upsertExtensionFromPayload(payload, store, clients) {
  payload.name = normalizeStringField(payload.name);
  payload.description = normalizeStringField(payload.description);
  payload.developer = normalizeStringField(payload.developer);

  const extensionId =
    payload.id || payload.extensionId || payload.extId || null;
  const browser = store || payload.store || payload.browser || "unknown";

  // compute client keyword matches
  const matchedClientKeywords = [];
  for (const c of clients) {
    const kws = c.keywords || [];
    const hay = (
      String(payload.name || "") +
      " " +
      String(payload.description || "") +
      " " +
      String(payload.developer || "")
    ).toLowerCase();
    const matches = kws.filter((kw) => hay.includes(String(kw).toLowerCase()));
    if (matches.length)
      matchedClientKeywords.push({ clientId: c._id, keywords: matches });
  }

  const score = await scoreExtension(payload, matchedClientKeywords);

  const docData = {
    extensionId: extensionId || undefined,
    store: store,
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
    keywords: Array.isArray(payload.keywords)
      ? payload.keywords
      : payload.keywords
      ? [payload.keywords]
      : [],
    fetchedAt: new Date(),
    riskScore: score.label,
    riskNumeric: score.numeric,
    matchedClientKeywords,
  };

  // if extensionId missing, create a new doc
  if (!extensionId) {
    const newDoc = new Extension(
      Object.assign({}, docData, {
        dateAdded: new Date(),
        history: [{ ts: new Date(), change: "ingest/create" }],
      })
    );
    const saved = await newDoc.save();
    return saved.toObject ? saved.toObject() : saved;
  }

  // upsert by extensionId + browser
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
  const saved = await Extension.findOneAndUpdate(
    { extensionId, browser },
    { $set: docData },
    { upsert: true, new: true }
  ).lean();
  return saved;
}
