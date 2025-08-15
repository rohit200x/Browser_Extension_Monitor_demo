import React, { useEffect, useState } from "react";
import { fetchExtensions, fetchClients } from "../api/api";
import ExtensionCard from "../components/ExtensionCard";

export default function Dashboard() {
  const [q, setQ] = useState("");
  const [browser, setBrowser] = useState("");
  const [risk, setRisk] = useState("");
  const [sort, setSort] = useState("date");
  const [results, setResults] = useState([]);
  const [pageInfo, setPageInfo] = useState({});
  const [loading, setLoading] = useState(false);
  const [clients, setClients] = useState([]);

  async function load() {
    setLoading(true);
    try {
      const data = await fetchExtensions({
        q,
        browser,
        risk,
        sort,
        page: 1,
        pageSize: 50,
      });
      setResults(data.results || []);
      setPageInfo({ total: data.total, page: data.page });
    } catch (err) {
      console.error(err);
      alert("Failed to fetch");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    (async () => {
      const cs = await fetchClients().catch(() => []);
      setClients(cs || []);
    })();
  }, []);

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input
          placeholder="search name/description/developer"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select value={browser} onChange={(e) => setBrowser(e.target.value)}>
          <option value="">Any browser</option>
          <option value="firefox">Firefox</option>
          <option value="chrome">Chrome</option>
        </select>
        <select value={risk} onChange={(e) => setRisk(e.target.value)}>
          <option value="">Any risk</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="date">Newest</option>
          <option value="popularity">Popularity</option>
          <option value="rating">Rating</option>
          <option value="risk">Risk</option>
        </select>
        <button onClick={load}>Search</button>
      </div>

      <div style={{ marginBottom: 8 }}>
        <strong>Clients:</strong>{" "}
        {clients.length
          ? clients.map((c) => c.name).join(", ")
          : "No clients configured"}
      </div>

      <div>
        {loading ? (
          <div>Loading...</div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))",
              gap: 12,
            }}
          >
            {results.map((r) => (
              <ExtensionCard key={r._id} ext={r} />
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 12 }}>
        <small>
          Showing {results.length} of {pageInfo.total || 0}
        </small>
      </div>
    </div>
  );
}
