// Screen 1 of API_REFERENCE.md section 7: catalog / search (the home page).
// The search and filters are kept in the page address (?q=...&page=2), so the
// browser's Back button and shared links bring back the same results.
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../api.js";
import "./browse.css";

const PAGE_SIZE = 20;

const SORTS = [
  { value: "popular", label: "Most popular" },
  { value: "title", label: "Title (A-Z)" },
  { value: "rating", label: "Highest rated" },
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "recently_added", label: "Recently added" },
];

// The backend filters on one language code at a time; these are the codes in
// the data (several of them mean English, see API_REFERENCE.md section 10).
const LANGUAGES = [
  { value: "eng", label: "English (eng)" },
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "en-CA", label: "English (Canada)" },
  { value: "spa", label: "Spanish" },
  { value: "fre", label: "French" },
  { value: "ger", label: "German" },
];

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const categoryId = searchParams.get("category") ?? "";
  const language = searchParams.get("language") ?? "";
  const availableOnly = searchParams.get("available") === "true";
  const sort = searchParams.get("sort") ?? "popular";
  const page = Number(searchParams.get("page")) || 1;

  const [searchText, setSearchText] = useState(q);
  const [categories, setCategories] = useState([]);
  // The last answer from the backend, and which request it answered.
  const [loaded, setLoaded] = useState({ key: null, result: null, error: null });

  // If the search changes from outside the box (Back button), show it in the box.
  const [searchSent, setSearchSent] = useState(q);
  const [prevQ, setPrevQ] = useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    if (q !== searchSent) {
      setSearchSent(q);
      setSearchText(q);
    }
  }

  // Change one or more filters; any change other than the page goes back to page 1.
  function update(changes) {
    if ("q" in changes) setSearchSent(changes.q);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value === "" || value === false || value === null) next.delete(key);
        else next.set(key, value);
      }
      if (!("page" in changes)) next.delete("page");
      return next;
    });
  }

  // Search as the user types, after a short pause.
  useEffect(() => {
    if (searchText.trim() === q) return;
    const timer = setTimeout(() => update({ q: searchText.trim() }), 400);
    return () => clearTimeout(timer);
  }, [searchText]); // eslint-disable-line react-hooks/exhaustive-deps

  // Categories for the dropdown (loaded once).
  useEffect(() => {
    api("/categories").then(setCategories).catch(() => setCategories([]));
  }, []);

  // Load the books whenever the search or a filter changes.
  const params = {
    q,
    category_id: categoryId,
    language,
    available: availableOnly ? "true" : "",
    sort,
    page,
    page_size: PAGE_SIZE,
  };
  const requestKey = JSON.stringify(params);
  useEffect(() => {
    let cancelled = false;
    api("/books", { params: JSON.parse(requestKey) })
      .then(result => { if (!cancelled) setLoaded({ key: requestKey, result, error: null }); })
      .catch(e => { if (!cancelled) setLoaded(old => ({ key: requestKey, result: old.result, error: e.message })); });
    return () => { cancelled = true; };
  }, [requestKey]);

  const loading = loaded.key !== requestKey;
  const { result, error } = loaded;

  function clearAll() {
    setSearchSent("");
    setSearchText("");
    setSearchParams(new URLSearchParams());
  }

  const first = result && result.total > 0 ? (result.page - 1) * result.page_size + 1 : 0;
  const last = result ? Math.min(result.page * result.page_size, result.total) : 0;

  return (
    <section>
      <h1>Catalog</h1>

      <form className="catalog-filters card" onSubmit={e => { e.preventDefault(); update({ q: searchText.trim() }); }}>
        <div className="field search-field">
          <label htmlFor="search">Search</label>
          <input
            id="search"
            type="search"
            placeholder="Title, author or ISBN"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="category">Category</label>
          <select id="category" value={categoryId} onChange={e => update({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map(c => (
              <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="language">Language</label>
          <select id="language" value={language} onChange={e => update({ language: e.target.value })}>
            <option value="">Any language</option>
            {LANGUAGES.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="sort">Sort by</label>
          <select id="sort" value={sort} onChange={e => update({ sort: e.target.value === "popular" ? "" : e.target.value })}>
            {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div className="field checkbox-field">
          <label>
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={e => update({ available: e.target.checked ? "true" : "" })}
            />{" "}
            Available now
          </label>
        </div>
        <div className="field">
          <button type="button" className="secondary" onClick={clearAll}>Clear</button>
        </div>
      </form>

      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {result && !error && (
        <p className="muted result-count">
          {result.total === 0
            ? "No books match your search."
            : `Showing ${first.toLocaleString()}-${last.toLocaleString()} of ${result.total.toLocaleString()} books`}
          {loading && " (loading...)"}
        </p>
      )}
      {!result && loading && <p className="muted">Loading books...</p>}

      {result && (
        <ul className={`book-grid ${loading ? "is-loading" : ""}`}>
          {result.items.map(book => <BookCard key={book.book_id} book={book} />)}
        </ul>
      )}

      {result && result.pages > 1 && (
        <Pagination page={result.page} pages={result.pages} onChange={p => { update({ page: p === 1 ? "" : p }); window.scrollTo(0, 0); }} />
      )}
    </section>
  );
}

function BookCard({ book }) {
  const available = book.copies_available > 0;
  return (
    <li className="book-card card">
      <Link to={`/books/${book.book_id}`} className="book-card-link">
        <Cover url={book.small_image_url} title={book.title} />
        <div className="book-info">
          <Title title={book.title} />
          <p className="book-authors">{book.authors.map(a => a.name).join(", ") || "Unknown author"}</p>
          <p className="muted book-meta">
            {book.publication_year ?? "Year unknown"}
            {book.category && ` · ${book.category.category_name}`}
          </p>
          <Stars rating={book.average_rating} />
          <p>
            <span className={`badge ${available ? "badge-good" : "badge-warn"}`}>
              {book.copies_total === 0
                ? "No copies"
                : `${book.copies_available} of ${book.copies_total} available`}
            </span>
          </p>
        </div>
      </Link>
    </li>
  );
}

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

function Pagination({ page, pages, onChange }) {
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
