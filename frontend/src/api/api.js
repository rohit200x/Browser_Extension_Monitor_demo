import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000/api";

export async function fetchExtensions({
  q,
  browser,
  risk,
  sort,
  page,
  pageSize,
}) {
  const params = {};
  if (q) params.q = q;
  if (browser) params.browser = browser;
  if (risk) params.risk = risk;
  if (sort) params.sort = sort;
  if (page) params.page = page;
  if (pageSize) params.pageSize = pageSize;
  const r = await axios.get(`${API_BASE}/extensions`, { params });
  return r.data;
}

export async function fetchClients() {
  const r = await axios.get(`${API_BASE}/clients`);
  return r.data;
}

export async function ingestChromeById(id) {
  const r = await axios.post(`${API_BASE}/extensions/ingest/chrome`, { id });
  return r.data;
}
