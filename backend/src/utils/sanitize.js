/**
 * Helpers to sanitize/flatten localized fields coming from external APIs.
 * Many APIs return objects like: { "en-US": "Some text", "fr": "..." }
 * We want a plain string before saving to Mongo (which expects String).
 */

function flattenLocalizedField(field, prefer = "en-US") {
  if (field === null || field === undefined) return "";
  if (typeof field === "string") return field;
  if (typeof field === "object") {
    // prefer explicit key if present
    if (prefer && Object.prototype.hasOwnProperty.call(field, prefer)) {
      try {
        return String(field[prefer] || "");
      } catch (e) {
        /* fallthrough */
      }
    }
    // else pick the first string value
    const vals = Object.values(field).filter(
      (v) => typeof v === "string" && v.trim().length > 0
    );
    if (vals.length) return String(vals[0]);
    // sometimes nested objects (rare) — try to stringify fallback
    try {
      return JSON.stringify(field);
    } catch (err) {
      return "";
    }
  }
  // fallback to string coercion
  try {
    return String(field);
  } catch (err) {
    return "";
  }
}

module.exports = { flattenLocalizedField };
