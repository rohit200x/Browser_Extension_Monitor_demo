import React, { useEffect, useState } from "react";
import { fetchExtensions, fetchClients } from "../api/api";
import ExtensionCard from "../components/ExtensionCard";
import Pagination from "../components/Pagination";

/**
 * Grid view with card layout, sorting, filters and server-side paging.
 * Page size default set to 8 (user asked 7-8 per page).
 */

export default function Extensions() {
  const [q, setQ] = useState("");
  const [browser, setBrowser] = useState("");
  const [risk, setRisk] = useState("");
  const [sort, setSort] = useState("popularity");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(8);
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(false);

  async function load(pageToLoad = 1) {
    setLoading(true);
    try {
      const data = await fetchExtensions({
        q,
        browser,
        risk,
        sort,
        page: pageToLoad,
        pageSize,
      });
      setResults(data.results || []);
      setTotal(data.total || 0);
      setPage(data.page || pageToLoad);
    } catch (err) {
      console.error(err);
      alert("Failed to fetch extensions");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    (async () => {
      const cs = await fetchClients().catch(() => []);
      setClients(cs || []);
    })();
    load(1);
  }, []);

  useEffect(() => {
    setPage(1);
    load(1);
  }, [q, browser, risk, sort]);

  const totalPages = Math.max(
    1,
    Math.ceil((total || results.length) / pageSize)
  );

  const handleSearchKey = (e) => {
    if (e.key === "Enter") {
      setPage(1);
      load(1);
    }
  };

  return (
    <div>
      <h2 className="page-title">Browser Extensions</h2>

      <div className="controls">
        <input
          type="text"
          placeholder="search name/description/developer"
          className="search-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={handleSearchKey}
        />

        <div className="filters">
          <label>
            Browser:
            <select
              value={browser}
              onChange={(e) => setBrowser(e.target.value)}
            >
              <option value="">Any browser</option>
              <option value="chrome">Chrome</option>
              <option value="firefox">Firefox</option>
            </select>
          </label>

          <label>
            Risk:
            <select value={risk} onChange={(e) => setRisk(e.target.value)}>
              <option value="">Any risk</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>

          <label>
            Sort:
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="popularity">Popularity</option>
              <option value="rating">Rating</option>
              <option value="risk">Risk</option>
              <option value="date">Newest</option>
            </select>
          </label>

          <button
            className="btn"
            onClick={() => {
              setPage(1);
              load(1);
            }}
          >
            Search
          </button>
        </div>
      </div>

      <div className="grid-wrap">
        {loading ? (
          <div className="loading">Loading...</div>
        ) : results.length ? (
          <div className="grid">
            {results.map((ext) => (
              <ExtensionCard key={ext._id} ext={ext} />
            ))}
          </div>
        ) : (
          <div className="no-results">No extensions found</div>
        )}
      </div>

      <div className="pager-row">
        <div className="pager-left">
          Showing {results.length ? (page - 1) * pageSize + 1 : 0} -{" "}
          {Math.min(page * pageSize, total || results.length)} of{" "}
          {total || results.length}
        </div>

        <Pagination
          current={page}
          totalPages={totalPages}
          onPage={(p) => {
            setPage(p);
            load(p);
          }}
        />
      </div>
    </div>
  );
}
