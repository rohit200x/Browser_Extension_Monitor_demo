// backend/src/models/Extension.js
const mongoose = require("mongoose");

const ExtensionSchema = new mongoose.Schema(
  {
    extensionId: { type: String, index: true }, // canonical ID from the store (may be absent)
    browser: { type: String, required: true }, // 'chrome' | 'firefox' | ...
    name: { type: String, default: "" },
    description: { type: String, default: "" },
    developer: { type: String, default: "" },
    developer_id: { type: String },
    version: { type: String },
    permissions: { type: [String], default: [] },
    rating: { type: Number, default: 0 },
    users: { type: Number, default: 0 },
    url: { type: String },
    icons: { type: mongoose.Schema.Types.Mixed, default: {} },
    keywords: { type: [String], default: [] },
    fetchedAt: { type: Date, default: Date.now },
    dateAdded: { type: Date, default: Date.now },
    riskScore: {
      type: String,
      enum: ["low", "medium", "high", "unknown"],
      default: "unknown",
    },
    riskNumeric: { type: Number, default: 0 },
    matchedClientKeywords: { type: Array, default: [] },
    history: { type: Array, default: [] },
    store: { type: String }, // optional store label
  },
  { timestamps: true }
);

// TEXT index for search across name, description, developer
ExtensionSchema.index({ name: "text", description: "text", developer: "text" });

// Important: make extensionId unique but SPARSE so that documents missing extensionId
// do not violate the unique constraint (prevents duplicate key on null).
// Using partialFilterExpression would be more precise, but sparse is widely supported here.
ExtensionSchema.index({ extensionId: 1 }, { unique: true, sparse: true });

// Optional: index on browser + fetchedAt for sorting/filters
ExtensionSchema.index({ browser: 1, fetchedAt: -1 });

module.exports = mongoose.model("Extension", ExtensionSchema);
