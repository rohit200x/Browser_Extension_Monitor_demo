import React from "react";

export default function Pagination({ current = 1, totalPages = 1, onPage }) {
  const buildPages = () => {
    const pages = [];
    const max = 7;
    let start = Math.max(1, current - Math.floor(max / 2));
    let end = Math.min(totalPages, start + max - 1);
    if (end - start < max - 1) start = Math.max(1, end - max + 1);
    for (let p = start; p <= end; p++) pages.push(p);
    return pages;
  };

  const pages = buildPages();
  return (
    <div className="pagination">
      <button onClick={() => onPage(1)} disabled={current === 1}>
        « First
      </button>
      <button
        onClick={() => onPage(Math.max(1, current - 1))}
        disabled={current === 1}
      >
        ‹ Prev
      </button>
      {pages.map((p) => (
        <button
          key={p}
          className={p === current ? "active" : ""}
          onClick={() => onPage(p)}
        >
          {p}
        </button>
      ))}
      <button
        onClick={() => onPage(Math.min(totalPages, current + 1))}
        disabled={current === totalPages}
      >
        Next ›
      </button>
      <button
        onClick={() => onPage(totalPages)}
        disabled={current === totalPages}
      >
        Last »
      </button>
    </div>
  );
}
