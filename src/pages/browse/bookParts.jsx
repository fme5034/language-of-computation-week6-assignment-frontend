// Small pieces shared by the browsing screens: cover, title and star rating.
import { useState } from "react";

// A cover image, with a plain placeholder when there's no picture or it fails to load.
export function Cover({ url, title, big = false }) {
  const [failed, setFailed] = useState(false);
  const className = big ? "cover cover-big" : "cover";
  if (!url || url.includes("nophoto") || failed) {
    return <div className={`${className} cover-placeholder`} role="img" aria-label={title}>📖</div>;
  }
  return <img className={className} src={url} alt={title} onError={() => setFailed(true)} loading="lazy" />;
}

// Shows the series part of a title, "(The Hunger Games, #1)", smaller.
export function Title({ title, as: Tag = "h3" }) {
  const match = title.match(/^(.*?)\s*(\([^()]*#[^()]*\))$/);
  if (!match) return <Tag className="book-title">{title}</Tag>;
  return (
    <Tag className="book-title">
      {match[1]} <span className="series">{match[2]}</span>
    </Tag>
  );
}

export function Stars({ rating }) {
  if (rating == null) return <p className="muted stars">No rating</p>;
  const full = Math.round(rating);
  return (
    <p className="stars" aria-label={`Rated ${rating} out of 5`}>
      <span className="stars-on">{"★".repeat(full)}</span>
      <span className="stars-off">{"★".repeat(5 - full)}</span>{" "}
      <span className="muted">{rating.toFixed(2)}</span>
    </p>
  );
}

// Page buttons for a paged list: First, Previous, "Page 2 of 500", Next, Last, and a "go to page" box.
export function Pagination({ page, pages, onChange }) {
  const [jump, setJump] = useState("");
  return (
    <nav className="pagination" aria-label="Pages">
      <button className="secondary" disabled={page <= 1} onClick={() => onChange(1)}>« First</button>
      <button className="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>‹ Previous</button>
      <span>Page {page.toLocaleString()} of {pages.toLocaleString()}</span>
      <button className="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next ›</button>
      <button className="secondary" disabled={page >= pages} onClick={() => onChange(pages)}>Last »</button>
      <form
        className="page-jump"
        onSubmit={e => {
          e.preventDefault();
          const n = Math.min(Math.max(1, Number(jump) || 1), pages);
          setJump("");
          onChange(n);
        }}
      >
        <label htmlFor="page-jump" className="visually-hidden">Go to page</label>
        <input id="page-jump" type="number" min="1" max={pages} placeholder="Page" value={jump} onChange={e => setJump(e.target.value)} />
        <button type="submit" className="secondary">Go</button>
      </form>
    </nav>
  );
}
