// Admin: list, search, add, edit and delete authors (/authors endpoints).
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../api.js";
import { Pagination } from "../bookParts.jsx";
import { changedFields, filledFields, toForm } from "./adminParts.js";

const FIELDS = ["first_name", "last_name", "birth_year", "death_year", "nationality"];
const NUMBER_FIELDS = ["birth_year", "death_year"];

export default function AdminAuthors() {
  const [searchText, setSearchText] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [editing, setEditing] = useState(null); // null, "new", or the author being edited

  const load = useCallback(() => {
    return api("/authors", { params: { q: query, page, page_size: 20 } })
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

  function saved(message) {
    setEditing(null);
    setNotice(message);
    load();
  }

  async function remove(author) {
    if (!window.confirm(`Delete the author "${author.name}"?`)) return;
    setNotice(null);
    setError(null);
    try {
      await api(`/authors/${author.author_id}`, { method: "DELETE" });
      saved(`Deleted ${author.name}.`);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="admin-head">
        <h2>Authors</h2>
        <button type="button" onClick={() => { setNotice(null); setEditing("new"); }}>+ Add author</button>
      </div>

      {editing && (
        <AuthorForm
          key={editing === "new" ? "new" : editing.author_id}
          author={editing === "new" ? null : editing}
          onSaved={saved}
          onCancel={() => setEditing(null)}
        />
      )}

      <form className="inline-form admin-search" onSubmit={search}>
        <div className="field grow">
          <label htmlFor="author-search">Search authors by name</label>
          <input id="author-search" type="search" value={searchText} onChange={e => setSearchText(e.target.value)} placeholder="e.g. rowling" />
        </div>
        <div className="field"><button type="submit">Search</button></div>
        {query && (
          <div className="field">
            <button type="button" className="secondary" onClick={() => { setSearchText(""); setQuery(""); setPage(1); }}>Show all</button>
          </div>
        )}
      </form>

      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {result && (
        <>
          <p className="muted">
            {result.total === 0 ? "No authors match." : `${result.total.toLocaleString()} author${result.total === 1 ? "" : "s"}`}
          </p>
          {result.items.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Name</th><th>Born</th><th>Died</th><th>Nationality</th><th>Books</th><th></th></tr>
                </thead>
                <tbody>
                  {result.items.map(a => (
                    <tr key={a.author_id}>
                      <td>{a.name}</td>
                      <td>{a.birth_year ?? "—"}</td>
                      <td>{a.death_year ?? "—"}</td>
                      <td>{a.nationality ?? "—"}</td>
                      <td>{a.book_count > 0 ? <Link to={`/?author=${a.author_id}`}>{a.book_count}</Link> : 0}</td>
                      <td className="row-actions">
                        <button type="button" className="secondary small" onClick={() => { setNotice(null); setEditing(a); window.scrollTo(0, 0); }}>Edit</button>
                        {a.book_count === 0 && (
                          <button type="button" className="secondary small" onClick={() => remove(a)}>Delete</button>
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

function AuthorForm({ author, onSaved, onCancel }) {
  const [original] = useState(() => toForm(author, FIELDS));
  const [form, setForm] = useState(original);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError(null);
    try {
      setBusy(true);
      if (author) {
        const body = changedFields(form, original, NUMBER_FIELDS);
        if (Object.keys(body).length === 0) return onCancel();
        const a = await api(`/authors/${author.author_id}`, { method: "PATCH", body });
        onSaved(`Saved ${a.name}.`);
      } else {
        const a = await api("/authors", { method: "POST", body: filledFields(form, NUMBER_FIELDS) });
        onSaved(`Added ${a.name}.`);
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="card panel" onSubmit={submit}>
      <h3>{author ? `Edit ${author.name}` : "Add an author"}</h3>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="first-name">First name</label>
          <input id="first-name" value={form.first_name} onChange={set("first_name")} autoFocus />
        </div>
        <div className="field">
          <label htmlFor="last-name">Last name</label>
          <input id="last-name" value={form.last_name} onChange={set("last_name")} />
        </div>
        <div className="field">
          <label htmlFor="born">Birth year</label>
          <input id="born" type="number" value={form.birth_year} onChange={set("birth_year")} />
        </div>
        <div className="field">
          <label htmlFor="died">Death year</label>
          <input id="died" type="number" value={form.death_year} onChange={set("death_year")} />
        </div>
        <div className="field">
          <label htmlFor="nationality">Nationality</label>
          <input id="nationality" value={form.nationality} onChange={set("nationality")} />
        </div>
      </div>
      <p className="muted">At least a first or a last name is needed (for one-name authors like "Homer", fill in only the last name).</p>
      <div className="actions">
        <button type="submit" disabled={busy}>{author ? "Save changes" : "Add author"}</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
