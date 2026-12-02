// Admin: list, search, add, edit and delete books (/books endpoints).
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../api.js";
import { Pagination } from "../bookParts.jsx";
import BookForm from "./BookForm.jsx";

export default function AdminBooks() {
  const [searchText, setSearchText] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null); // { text, book } after a save
  const [editing, setEditing] = useState(null); // null, "new", or the book being edited

  // Newest additions first, so a book you just added is at the top.
  const load = useCallback(() => {
    return api("/books", { params: { q: query, sort: "recently_added", page, page_size: 20 } })
      .then(r => { setResult(r); setError(null); })
      .catch(e => setError(e.message));
  }, [query, page]);

  useEffect(() => { load(); }, [load]);

  function search(e) {
    e.preventDefault();
    setNotice(null);
    setPage(1);
    setQuery(searchText.trim());
  }

  function saved(text, book) {
    setEditing(null);
    setNotice({ text, book });
    load();
  }

  // The list shows summaries; the edit form needs the full book (edition, pages...).
  async function startEdit(summary) {
    setNotice(null);
    setError(null);
    try {
      setEditing(await api(`/books/${summary.book_id}`));
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(book) {
    if (!window.confirm(`Delete the book "${book.title}"?`)) return;
    setNotice(null);
    setError(null);
    try {
      await api(`/books/${book.book_id}`, { method: "DELETE" });
      saved(`Deleted "${book.title}".`, null);
    } catch (e) {
      setError(e.message); // e.g. it still has copies or reservations
    }
  }

  return (
    <div>
      <div className="admin-head">
        <h2>Books</h2>
        <button type="button" onClick={() => { setNotice(null); setEditing("new"); }}>+ Add book</button>
      </div>

      {editing && (
        <BookForm
          key={editing === "new" ? "new" : editing.book_id}
          book={editing === "new" ? null : editing}
          onSaved={b => saved(editing === "new" ? `Added "${b.title}".` : `Saved "${b.title}".`, b)}
          onCancel={() => setEditing(null)}
        />
      )}

      <form className="inline-form admin-search" onSubmit={search}>
        <div className="field grow">
          <label htmlFor="book-search">Search books</label>
          <input id="book-search" type="search" value={searchText} onChange={e => setSearchText(e.target.value)} placeholder="Title, author or ISBN" />
        </div>
        <div className="field"><button type="submit">Search</button></div>
        {query && (
          <div className="field">
            <button type="button" className="secondary" onClick={() => { setSearchText(""); setQuery(""); setPage(1); }}>Show all</button>
          </div>
        )}
      </form>

      {notice && (
        <div className="alert alert-success" role="status">
          {notice.text}{" "}
          {notice.book && <Link to={`/books/${notice.book.book_id}`}>Open its page</Link>}
          {notice.book && notice.book.copies_total === 0 && " (it has no copies yet: add one from its page)."}
        </div>
      )}
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {result && (
        <>
          <p className="muted">
            {result.total === 0
              ? "No books match."
              : `${result.total.toLocaleString()} book${result.total === 1 ? "" : "s"}, most recently added first`}
          </p>
          {result.items.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Title</th><th>Authors</th><th>Year</th><th>Category</th><th>Copies</th><th></th></tr>
                </thead>
                <tbody>
                  {result.items.map(b => (
                    <tr key={b.book_id}>
                      <td><Link to={`/books/${b.book_id}`}>{b.title}</Link></td>
                      <td>{b.authors.map(a => a.name).join(", ") || "—"}</td>
                      <td>{b.publication_year ?? "—"}</td>
                      <td>{b.category?.category_name ?? "—"}</td>
                      <td>{b.copies_total}</td>
                      <td className="row-actions">
                        <button type="button" className="secondary small" onClick={() => startEdit(b)}>Edit</button>
                        {b.copies_total === 0 && (
                          <button type="button" className="secondary small" onClick={() => remove(b)}>Delete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {result.pages > 1 && <Pagination page={result.page} pages={result.pages} onChange={setPage} />}
        </>
      )}
    </div>
  );
}
