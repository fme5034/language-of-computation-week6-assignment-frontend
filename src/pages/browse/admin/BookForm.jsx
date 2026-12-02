// The form to add a book (POST /books) or edit one (PATCH /books/{id}).
// Used by the Books admin page and the Edit button on the book detail page.
import { useEffect, useState } from "react";
import { api } from "../../../api.js";
import { changedFields, filledFields } from "./adminParts.js";

const NUMBER_FIELDS = ["publication_year", "category_id", "publisher_id", "page_count"];

// The editable fields, as text in the form. Empty text means "no value".
function formFromBook(book) {
  const text = v => (v === null || v === undefined ? "" : String(v));
  return {
    title: text(book?.title),
    isbn: text(book?.isbn),
    isbn13: text(book?.isbn13),
    publication_year: text(book?.publication_year),
    category_id: text(book?.category?.category_id),
    publisher_id: text(book?.publisher?.publisher_id),
    language: text(book?.language),
    edition: text(book?.edition),
    page_count: text(book?.page_count),
    image_url: text(book?.image_url),
    small_image_url: text(book?.small_image_url),
  };
}

export default function BookForm({ book, onSaved, onCancel }) {
  const [original] = useState(() => formFromBook(book));
  const [form, setForm] = useState(original);
  const [authors, setAuthors] = useState(() => book?.authors ?? []); // in cover order
  const [categories, setCategories] = useState([]);
  const [publishers, setPublishers] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }));

  useEffect(() => {
    api("/categories").then(setCategories).catch(() => {});
    api("/publishers").then(setPublishers).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    const authorIds = authors.map(a => a.author_id);
    try {
      setBusy(true);
      if (book) {
        const body = changedFields(form, original, NUMBER_FIELDS);
        const originalIds = (book.authors ?? []).map(a => a.author_id);
        if (authorIds.join(",") !== originalIds.join(",")) body.author_ids = authorIds;
        if (Object.keys(body).length === 0) return onCancel();
        const saved = await api(`/books/${book.book_id}`, { method: "PATCH", body });
        onSaved(saved);
      } else {
        const body = filledFields(form, NUMBER_FIELDS);
        if (authorIds.length > 0) body.author_ids = authorIds;
        const saved = await api("/books", { method: "POST", body });
        onSaved(saved);
      }
    } catch (err) {
      setError(err.message); // e.g. a wrong ISBN check digit, or an ISBN another book has
      setBusy(false);
    }
  }

  return (
    <form className="card panel" onSubmit={submit}>
      <h3>{book ? "Edit book" : "Add a book"}</h3>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="field">
        <label htmlFor="title">Title</label>
        <input id="title" className="wide" value={form.title} onChange={set("title")} required autoFocus={!book} />
      </div>

      <AuthorPicker authors={authors} onChange={setAuthors} />

      <div className="form-grid">
        <div className="field">
          <label htmlFor="isbn">ISBN</label>
          <input id="isbn" value={form.isbn} onChange={set("isbn")} />
        </div>
        <div className="field">
          <label htmlFor="isbn13">ISBN-13</label>
          <input id="isbn13" value={form.isbn13} onChange={set("isbn13")} />
        </div>
        <div className="field">
          <label htmlFor="year">Publication year</label>
          <input id="year" type="number" min="1" value={form.publication_year} onChange={set("publication_year")} />
        </div>
        <div className="field">
          <label htmlFor="book-category">Category</label>
          <select id="book-category" value={form.category_id} onChange={set("category_id")}>
            <option value="">(none)</option>
            {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="book-publisher">Publisher</label>
          <select id="book-publisher" value={form.publisher_id} onChange={set("publisher_id")}>
            <option value="">(none)</option>
            {publishers.map(p => <option key={p.publisher_id} value={p.publisher_id}>{p.publisher_name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="book-language">Language code</label>
          <input id="book-language" value={form.language} onChange={set("language")} placeholder="e.g. eng" />
        </div>
        <div className="field">
          <label htmlFor="edition">Edition</label>
          <input id="edition" value={form.edition} onChange={set("edition")} />
        </div>
        <div className="field">
          <label htmlFor="pages">Pages</label>
          <input id="pages" type="number" min="1" value={form.page_count} onChange={set("page_count")} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="image">Cover image address (large)</label>
        <input id="image" className="wide" value={form.image_url} onChange={set("image_url")} />
      </div>
      <div className="field">
        <label htmlFor="small-image">Cover image address (small)</label>
        <input id="small-image" className="wide" value={form.small_image_url} onChange={set("small_image_url")} />
      </div>
      <div className="actions">
        <button type="submit" disabled={busy}>{book ? "Save changes" : "Add book"}</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// Pick the book's authors: search by name, add them in cover order, reorder or remove.
function AuthorPicker({ authors, onChange }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState([]);
  const [error, setError] = useState(null);

  // Search authors as you type, after a short pause.
  useEffect(() => {
    const q = text.trim();
    if (q === "") return;
    let cancelled = false;
    const timer = setTimeout(() => {
      api("/authors", { params: { q, page_size: 8 } })
        .then(r => { if (!cancelled) { setFound(r.items); setError(null); } })
        .catch(e => { if (!cancelled) setError(e.message); });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [text]);

  const chosen = new Set(authors.map(a => a.author_id));
  const results = text.trim() === "" ? [] : found.filter(a => !chosen.has(a.author_id));

  function add(a) {
    onChange([...authors, { author_id: a.author_id, name: a.name }]);
    setText("");
  }
  function remove(i) {
    onChange(authors.filter((_, j) => j !== i));
  }
  function moveUp(i) {
    const next = [...authors];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  }

  return (
    <div className="field author-picker">
      <label htmlFor="author-find">Authors <span className="muted">(in cover order)</span></label>
      {authors.length === 0 ? (
        <p className="muted">No authors chosen yet.</p>
      ) : (
        <ol className="chosen-authors">
          {authors.map((a, i) => (
            <li key={a.author_id}>
              <span>{a.name}</span>
              {i > 0 && (
                <button type="button" className="secondary small" onClick={() => moveUp(i)} title="Move earlier">↑</button>
              )}
              <button type="button" className="secondary small" onClick={() => remove(i)} title="Remove">✕</button>
            </li>
          ))}
        </ol>
      )}
      <input
        id="author-find"
        type="search"
        className="wide"
        placeholder="Type an author's name to add them"
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }}
      />
      {error && <p className="alert alert-error">{error}</p>}
      {results.length > 0 && (
        <ul className="author-results">
          {results.map(a => (
            <li key={a.author_id}>
              <button type="button" className="secondary small" onClick={() => add(a)}>+ {a.name}</button>
              <span className="muted"> {a.book_count} book{a.book_count === 1 ? "" : "s"}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small-print">New author? Add them on the Authors tab first.</p>
    </div>
  );
}
