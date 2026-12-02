// Screen 2 of API_REFERENCE.md section 7: one book, its copies, and buttons
// to reserve it for a member, add a copy, or edit the book.
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, money, niceDate } from "../../api.js";
import { Cover, Stars, Title } from "./bookParts.jsx";
import BookForm from "./admin/BookForm.jsx";
import "./browse.css";

// Colour of each copy status badge (the statuses come from the backend).
const STATUS_BADGE = {
  Available: "badge-good",
  "On Loan": "badge-warn",
  Reserved: "badge-warn",
  Damaged: "badge-bad",
  "In Repair": "badge-bad",
  Lost: "badge-bad",
};

export default function BookDetail() {
  const { bookId } = useParams();
  if (!bookId) {
    return (
      <section>
        <h1>Book detail</h1>
        <p>Pick a book in the <Link to="/">catalog</Link> to see its details and copies.</p>
      </section>
    );
  }
  // key={bookId}: start fresh when moving from one book to another.
  return <BookPage key={bookId} bookId={bookId} />;
}

function BookPage({ bookId }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [book, setBook] = useState(null);
  const [error, setError] = useState(null); // { status, message }
  const [panel, setPanel] = useState(null); // "reserve" | "copy" | "edit" | null
  const [notice, setNotice] = useState(null); // success message after an action

  const load = useCallback(() => {
    return api(`/books/${bookId}`)
      .then(b => { setBook(b); setError(null); })
      .catch(e => setError({ status: e.status, message: e.message }));
  }, [bookId]);

  useEffect(() => { load(); }, [load]);

  // Called by a panel when its action worked: show the message and reload the book.
  function done(message) {
    setPanel(null);
    setNotice(message);
    load();
  }

  function togglePanel(name) {
    setNotice(null);
    setPanel(p => (p === name ? null : name));
  }

  // "Back" returns to the catalog search you came from, if there was one.
  const backLink = (
    <p>
      <a
        href="/"
        onClick={e => {
          e.preventDefault();
          if (location.key !== "default") navigate(-1);
          else navigate("/");
        }}
      >
        ← Back to catalog
      </a>
    </p>
  );

  if (error && !book) {
    return (
      <section>
        {backLink}
        <div className="alert alert-error" role="alert">
          {error.status === 404 ? "There is no book with this number." : error.message}
        </div>
      </section>
    );
  }
  if (!book) return <p className="muted">Loading book...</p>;

  return (
    <section>
      {backLink}

      <div className="book-detail">
        <Cover url={book.image_url} title={book.title} big />
        <div className="book-detail-info">
          <Title title={book.title} as="h1" />
          <p className="book-detail-authors">
            by{" "}
            {book.authors.length === 0
              ? "unknown author"
              : book.authors.map((a, i) => (
                  <span key={a.author_id}>
                    {i > 0 && ", "}
                    <Link to={`/?author=${a.author_id}`} title={`All books by ${a.name}`}>{a.name}</Link>
                  </span>
                ))}
          </p>
          <Stars rating={book.average_rating} />
          {book.ratings_count != null && (
            <p className="muted">{book.ratings_count.toLocaleString()} ratings on Goodreads</p>
          )}

          <dl className="facts">
            <Fact label="Category" value={book.category?.category_name} />
            <Fact label="Publisher" value={book.publisher?.publisher_name} />
            <Fact label="Published" value={book.publication_year} />
            <Fact label="ISBN" value={book.isbn} />
            <Fact label="ISBN-13" value={book.isbn13} />
            <Fact label="Language" value={book.language} />
            <Fact label="Edition" value={book.edition} />
            <Fact label="Pages" value={book.page_count} />
            <Fact label="Added to library" value={niceDate(book.date_added)} />
          </dl>

          <p>
            <span className={`badge ${book.copies_available > 0 ? "badge-good" : "badge-warn"}`}>
              {book.copies_available} of {book.copies_total} available
            </span>{" "}
            <span className="muted">
              {book.waiting_reservations === 0
                ? "Nobody is waiting for this book."
                : `${book.waiting_reservations} ${book.waiting_reservations === 1 ? "person is" : "people are"} waiting for this book.`}
            </span>
          </p>

          <div className="actions">
            <button type="button" className={panel === "reserve" ? "" : "secondary"} onClick={() => togglePanel("reserve")}>
              Reserve for a member
            </button>
            <button type="button" className={panel === "copy" ? "" : "secondary"} onClick={() => togglePanel("copy")}>
              Add copy
            </button>
            <button type="button" className={panel === "edit" ? "" : "secondary"} onClick={() => togglePanel("edit")}>
              Edit
            </button>
          </div>
        </div>
      </div>

      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && <div className="alert alert-error" role="alert">{error.message}</div>}

      {panel === "reserve" && <ReservePanel book={book} onDone={done} onCancel={() => setPanel(null)} />}
      {panel === "copy" && <AddCopyPanel book={book} onDone={done} onCancel={() => setPanel(null)} />}
      {panel === "edit" && <BookForm book={book} onSaved={() => done("Book details saved.")} onCancel={() => setPanel(null)} />}

      <h2>Copies</h2>
      {book.copies.length === 0 ? (
        <p className="muted">The library has no copies of this book yet. Use "Add copy" to add one.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Barcode</th>
                <th>Shelf</th>
                <th>Condition</th>
                <th>Replacement cost</th>
                <th>Acquired</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {book.copies.map(c => (
                <tr key={c.copy_id}>
                  <td><code>{c.barcode}</code></td>
                  <td>{c.shelf_location ?? "—"}</td>
                  <td>{c.condition ?? "—"}</td>
                  <td>{c.replacement_cost != null ? money(c.replacement_cost) : "—"}</td>
                  <td>{niceDate(c.acquisition_date) ?? "—"}</td>
                  <td><span className={`badge ${STATUS_BADGE[c.copy_status] ?? ""}`}>{c.copy_status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Fact({ label, value }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

// ---------- Reserve for a member ----------

function ReservePanel({ book, onDone, onCancel }) {
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function search(e) {
    e.preventDefault();
    setError(null);
    try {
      const page = await api("/members", { params: { q: query.trim(), page_size: 10 } });
      setMembers(page.items);
    } catch (err) {
      setError(err.message);
    }
  }

  async function reserve(member) {
    setBusy(true);
    setError(null);
    try {
      const r = await api("/reservations", { method: "POST", body: { member_id: member.member_id, book_id: book.book_id } });
      const name = r.member_name;
      if (r.reservation_status === "Ready for Pickup") {
        onDone(`Reserved for ${name}. Copy ${r.held_copy_barcode} is set aside on the hold shelf; they can collect it until ${niceDate(r.expiration_date)}.`);
      } else {
        onDone(`Reserved for ${name}. They are number ${r.queue_position} in the queue for this book.`);
      }
    } catch (err) {
      setError(err.message); // e.g. "This member already has an open reservation for this book."
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card panel">
      <h2>Reserve for a member</h2>
      <form className="inline-form" onSubmit={search}>
        <div className="field grow">
          <label htmlFor="member-search">Find the member</label>
          <input
            id="member-search"
            type="search"
            placeholder="Name, email, phone or member number"
            value={query}
            onChange={e => setQuery(e.target.value)}
            autoFocus
          />
        </div>
        <div className="field">
          <button type="submit">Search</button>
        </div>
        <div className="field">
          <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
        </div>
      </form>

      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {members && members.length === 0 && <p className="muted">No members match that search.</p>}
      {members && members.length > 0 && (
        <table>
          <thead>
            <tr><th>Member</th><th>Number</th><th>Email</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {members.map(m => (
              <tr key={m.member_id}>
                <td>{m.first_name} {m.last_name}</td>
                <td>{m.member_id}</td>
                <td>{m.email ?? "—"}</td>
                <td>
                  <span className={`badge ${m.member_status === "Active" ? "badge-good" : "badge-bad"}`}>{m.member_status}</span>
                </td>
                <td>
                  <button type="button" disabled={busy} onClick={() => reserve(m)}>Reserve</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// ---------- Add a copy ----------

const CONDITIONS = ["New", "Good", "Fair", "Worn", "Damaged"];

function AddCopyPanel({ book, onDone, onCancel }) {
  const [form, setForm] = useState({ barcode: "", shelf_location: "", condition: "New", replacement_cost: "", acquisition_date: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    // Send only the fields that were filled in; the backend fills in the rest
    // (a blank barcode gets one made for it).
    const body = {};
    for (const [k, v] of Object.entries(form)) {
      if (v.trim() !== "") body[k] = k === "replacement_cost" ? Number(v) : v.trim();
    }
    try {
      const copy = await api(`/books/${book.book_id}/copies`, { method: "POST", body });
      onDone(`Copy ${copy.barcode} added.`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="card panel" onSubmit={submit}>
      <h2>Add a copy</h2>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="barcode">Barcode</label>
          <input id="barcode" value={form.barcode} onChange={set("barcode")} placeholder="Leave empty to make one" />
        </div>
        <div className="field">
          <label htmlFor="shelf">Shelf</label>
          <input id="shelf" value={form.shelf_location} onChange={set("shelf_location")} placeholder="e.g. H-19" />
        </div>
        <div className="field">
          <label htmlFor="condition">Condition</label>
          <select id="condition" value={form.condition} onChange={set("condition")}>
            {CONDITIONS.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cost">Replacement cost ($)</label>
          <input id="cost" type="number" min="0" step="0.01" value={form.replacement_cost} onChange={set("replacement_cost")} />
        </div>
        <div className="field">
          <label htmlFor="acquired">Acquired on</label>
          <input id="acquired" type="date" value={form.acquisition_date} onChange={set("acquisition_date")} />
        </div>
      </div>
      <div className="actions">
        <button type="submit" disabled={busy}>Add copy</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
