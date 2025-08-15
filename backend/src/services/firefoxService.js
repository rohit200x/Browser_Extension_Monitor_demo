const axios = require('axios');

/**
 * Simple wrapper to query Mozilla Add-ons API v5.
 * e.g. https://addons.mozilla.org/api/v5/addons/search/?q=adblock&page_size=10
 *
 * Returns array of normalized objects for ingestion.
 */

const BASE = 'https://addons.mozilla.org/api/v5/addons/';

async function searchAddons(query, page = 1, pageSize = 10) {
  try {
    const url = `${BASE}search/?q=${encodeURIComponent(query)}&page_size=${pageSize}&page=${page}`;
    const r = await axios.get(url, { timeout: 10000 });
    if (!r.data || !r.data.results) return [];
    return r.data.results.map(normalize);
  } catch (err) {
    console.error('firefox search error', err.message);
    return [];
  }
}

function normalize(item) {
  return {
    id: item.guid || item.slug || item.id,
    name: item.name,
    description: item.summary || item.description,
    developer: item.authors && item.authors.length ? item.authors.map(a=>a.name).join(', ') : item.author,
    developer_id: item.authors && item.authors.length ? item.authors[0].id : undefined,
    version: item.current_version ? item.current_version.version : undefined,
    permissions: (item.current_version && item.current_version.permissions) || [],
    rating: item.average_rating || 0,
    users: item.users || 0,
    url: item.url || `https://addons.mozilla.org${item.url}`,
    icons: item.icon_url || {},
    keywords: item.tags ? item.tags.map(t => t.name) : []
  };
}

module.exports = { searchAddons };
