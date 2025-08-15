const express = require("express");
const router = express.Router();
const Extension = require("../models/Extension");

/**
 * Debug route (local/dev only) to inspect the extensions collection.
 * Returns up to 1000 docs to help with debugging.
 *
 * REMOVE or protect this route before deploying to production.
 */

router.get("/extensions-all", async (req, res) => {
  try {
    const docs = await Extension.find({})
      .sort({ fetchedAt: -1 })
      .limit(1000)
      .lean();
    const total = await Extension.countDocuments();
    res.json({ total, countReturned: docs.length, results: docs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
