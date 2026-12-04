// Screen 3 of API_REFERENCE.md section 7, part 1: the members list.
// Search by name, email, phone or member number; filter by status; add a new member.
// The search is kept in the page address (?q=...&page=2), so Back brings it back.
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, niceDate } from "../../api.js";
import { Notice, Pager, StatusBadge, useApi } from "./deskParts.jsx";
import "./desk.css";

const PAGE_SIZE = 20;
const MEMBER_STATUSES = ["Active", "Inactive", "Suspended", "Expired"];
export const MEMBERSHIP_TYPES = ["Adult", "Senior", "Student", "Child", "Family", "Free Community Membership"];

export default function Members() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const status = searchParams.get("status") ?? "";
  const page = Number(searchParams.get("page")) || 1;

  const [searchText, setSearchText] = useState(q);
  const [showNew, setShowNew] = useState(false);

  function update(changes) {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value === "" || value === null) next.delete(key);
        else next.set(key, value);
      }
      if (!("page" in changes)) next.delete("page");
      return next;
    });
  }

  // Search as the user types, after a short pause.
  useEffect(() => {
    if (searchText.trim() === q) return;
    const timer = setTimeout(() => update({ q: searchText.trim() }), 350);
    return () => clearTimeout(timer);
  }, [searchText]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, error, loading } = useApi("/members", { q, status, page, page_size: PAGE_SIZE });

  return (
    <section>
      <div className="desk-head">
        <h1>Members</h1>
        <button type="button" onClick={() => setShowNew(s => !s)}>
          {showNew ? "Close new member form" : "+ New member"}
        </button>
      </div>

      {showNew && <NewMemberForm onCancel={() => setShowNew(false)} />}

      <form className="desk-filters card" onSubmit={e => { e.preventDefault(); update({ q: searchText.trim() }); }}>
        <div className="field grow">
          <label htmlFor="member-search">Search</label>
          <input
            id="member-search"
            type="search"
            placeholder="Name, email, phone or member number"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            autoFocus
          />
        </div>
        <div className="field">
          <label htmlFor="member-status">Status</label>
          <select id="member-status" value={status} onChange={e => update({ status: e.target.value })}>
            <option value="">All</option>
            {MEMBER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </form>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <p className="muted">Loading members...</p>}

      {data && (
        <>
          <p className="muted">
            {data.total === 0
              ? "No members match."
              : `${data.total.toLocaleString()} member${data.total === 1 ? "" : "s"}${q ? ` matching "${q}"` : ""}`}
          </p>
          {data.items.length > 0 && (
            <div className={`desk-table-wrap ${loading ? "is-loading" : ""}`}>
              <table className="desk-table">
                <thead>
                  <tr>
                    <th className="num">Member #</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>City</th>
                    <th>Registered</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(m => (
                    <tr key={m.member_id}>
                      <td className="num">{m.member_id}</td>
                      <td><Link to={`/desk/members/${m.member_id}`}>{m.last_name}, {m.first_name}</Link></td>
                      <td>{m.email}</td>
                      <td>{m.phone}</td>
                      <td>{m.city}{m.state ? `, ${m.state}` : ""}</td>
                      <td>{niceDate(m.date_registered)}</td>
                      <td><StatusBadge status={m.member_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager page={data.page} pages={data.pages} onChange={p => update({ page: p })} />
        </>
      )}
    </section>
  );
}

// New member form (POST /members). With a membership type, the backend also
// creates a one-year membership starting today, so they can borrow at once.
function NewMemberForm({ onCancel }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    first_name: "", last_name: "", email: "", phone: "",
    street_address: "", city: "", state: "", postal_code: "", membership_type: "Adult",
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    // Send only the fields that were filled in.
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v !== ""));
    try {
      const member = await api("/members", { method: "POST", body });
      navigate(`/desk/members/${member.member_id}`, { state: { created: true } });
    } catch (err) {
      setNotice({ type: "error", text: err.message });
      setSaving(false);
    }
  }

  const field = (name, label, props = {}) => (
    <div className="field">
      <label htmlFor={`new-${name}`}>{label}</label>
      <input id={`new-${name}`} value={form[name]} onChange={set(name)} {...props} />
    </div>
  );

  return (
    <form className="card" onSubmit={submit} style={{ marginBottom: 16 }}>
      <h2>New member</h2>
      <Notice notice={notice} />
      <div className="desk-form-grid">
        {field("first_name", "First name *", { required: true })}
        {field("last_name", "Last name *", { required: true })}
        {field("email", "Email", { type: "email" })}
        {field("phone", "Phone")}
        {field("street_address", "Street address")}
        {field("city", "City")}
        {field("state", "State")}
        {field("postal_code", "Postal code")}
        <div className="field">
          <label htmlFor="new-membership_type">Membership</label>
          <select id="new-membership_type" value={form.membership_type} onChange={set("membership_type")}>
            {MEMBERSHIP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            <option value="">No membership yet</option>
          </select>
        </div>
      </div>
      <div className="form-actions">
        <button type="submit" disabled={saving}>{saving ? "Saving..." : "Add member"}</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
