// Screen 3 of API_REFERENCE.md section 7, part 2: one member's account.
// Header from GET /members/{id} (status, membership, can_borrow and its
// blockers, balance due, fee rule), then tabs for loans, history, fines,
// purchases, reservations and memberships. Loans 90+ days overdue get a
// "Buy this book" button. Every number and rule comes from the backend.
import { useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { api, money, niceDate } from "../../api.js";
import {
  BuyBookForm, CheckoutRule, FeeOverrideForm, Notice, OverrideHistory, Pager, PayForm, PurchasesTable, StatusBadge,
  boughtMessage, isLongOverdue, useApi,
} from "./deskParts.jsx";
import { MEMBERSHIP_TYPES } from "./Members.jsx";
import "./desk.css";

const TABS = [
  { id: "loans", label: "Current loans" },
  { id: "history", label: "Loan history" },
  { id: "fines", label: "Fines" },
  { id: "purchases", label: "Purchases" },
  { id: "reservations", label: "Reservations" },
  { id: "memberships", label: "Memberships" },
];

export default function MemberAccount() {
  const { memberId } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some(t => t.id === searchParams.get("tab")) ? searchParams.get("tab") : "loans";

  // Bumping this number reloads the header and the open tab after an action.
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey(k => k + 1);
  const [notice, setNotice] = useState(location.state?.created ? { type: "success", text: "New member added." } : null);
  const [editing, setEditing] = useState(false);

  const { data: member, error } = useApi(`/members/${memberId}`, null, reloadKey);

  // Run a backend action, show its message, and reload what's on screen.
  async function act(doIt, describe) {
    setNotice(null);
    try {
      const result = await doIt();
      setNotice(describe(result));
    } catch (e) {
      setNotice({ type: "error", text: e.message });
    }
    reload();
  }

  if (error && !member) {
    return (
      <section>
        <Link to="/desk/members" className="back-link">← All members</Link>
        <div className="alert alert-error" role="alert">{error}</div>
      </section>
    );
  }
  if (!member) return <p className="muted">Loading member...</p>;

  const m = member;
  const cm = m.current_membership;

  return (
    <section>
      <Link to="/desk/members" className="back-link">← All members</Link>

      <div className="card member-header">
        <div className="member-title">
          <h1>{m.first_name} {m.last_name}</h1>
          <StatusBadge status={m.member_status} />
          <span className="muted">Member #{m.member_id}</span>
        </div>

        {/* The "can borrow" answer, before anyone tries a checkout. */}
        {m.can_borrow ? (
          <div className="alert alert-success borrow-ok" role="status">✓ Can borrow</div>
        ) : (
          <div className="alert alert-error borrow-blocked" role="alert">
            <strong>⚠ Can't borrow</strong>
            <ul>{m.borrow_blockers.map(b => <li key={b}>{b}</li>)}</ul>
          </div>
        )}

        <div className="member-grid">
          <div>
            <h2>Contact</h2>
            <p>{m.email || <span className="muted">No email</span>}</p>
            <p>{m.phone || <span className="muted">No phone</span>}</p>
            <p>
              {[m.street_address, m.city, m.state, m.postal_code].filter(Boolean).join(", ") ||
                <span className="muted">No address</span>}
            </p>
            <p className="muted">Registered {niceDate(m.date_registered)}</p>
          </div>
          <div>
            <h2>Current membership</h2>
            {cm ? (
              <>
                <p>{cm.membership_type} <StatusBadge status={cm.membership_status} /></p>
                <p>{niceDate(cm.start_date)} to {niceDate(cm.expiration_date)}</p>
              </>
            ) : (
              <p className="muted">No membership covers today.</p>
            )}
          </div>
        </div>

        <div className="member-numbers">
          <Stat label="Books out" value={m.open_loans} />
          <Stat label="Overdue" value={m.overdue_loans} tone={m.overdue_loans > 0 ? "bad" : ""} />
          {m.long_overdue_loans > 0 && <Stat label="90+ days overdue" value={m.long_overdue_loans} tone="bad" />}
          <Stat label="Balance due" value={money(m.balance_due)} tone={m.balance_due > 0 ? "warn" : ""} />
          <Stat label="Open reservations" value={m.open_reservations} />
        </div>
        <p style={{ marginTop: 0 }}><CheckoutRule rule={m.checkout_rule} /></p>

        <div className="form-actions">
          {m.can_borrow && <Link className="button" to={`/desk/checkout?member=${m.member_id}`}>Check out books</Link>}
          <button type="button" className="secondary" onClick={() => setEditing(e => !e)}>
            {editing ? "Close edit form" : "Edit details / status"}
          </button>
        </div>
        {editing && (
          <EditMember
            member={m}
            onSaved={() => { setEditing(false); setNotice({ type: "success", text: "Member details saved." }); reload(); }}
          />
        )}
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <div className="tabs" role="tablist">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setSearchParams(t.id === "loans" ? {} : { tab: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "loans" && <LoansTab memberId={memberId} status="open" reloadKey={reloadKey} act={act} />}
      {tab === "history" && <LoansTab memberId={memberId} status="all" reloadKey={reloadKey} act={act} />}
      {tab === "fines" && <FinesTab memberId={memberId} reloadKey={reloadKey} act={act} />}
      {tab === "purchases" && <PurchasesTab memberId={memberId} reloadKey={reloadKey} act={act} />}
      {tab === "reservations" && <ReservationsTab memberId={memberId} reloadKey={reloadKey} act={act} />}
      {tab === "memberships" && <MembershipsTab memberId={memberId} reloadKey={reloadKey} act={act} />}
    </section>
  );
}

function Stat({ label, value, tone = "" }) {
  return (
    <div className={`card member-number ${tone ? `tone-${tone}` : ""}`}>
      <span className="value">{value}</span>
      <span className="muted">{label}</span>
    </div>
  );
}

// ---------- Loans (current, or full history) ----------

function LoansTab({ memberId, status, reloadKey, act }) {
  const [page, setPage] = useState(1);
  const { data, error, loading } = useApi(`/members/${memberId}/loans`, { status, page, page_size: 20 }, reloadKey);
  const { data: rules } = useApi("/rules", null);
  const current = status === "open";
  const [buying, setBuying] = useState(null); // the loan being bought

  function bought(result) {
    setBuying(null);
    act(async () => result, boughtMessage); // already saved by the form; show the message and reload
  }

  function returnLoan(loan) {
    act(
      () => api(`/loans/${loan.loan_id}/return`, { method: "POST" }),
      ({ fine, hold }) => {
        const parts = [`Returned "${loan.title}".`];
        parts.push(fine ? `Fine charged: ${money(fine.amount_assessed)}.` : "On time, no fine.");
        if (hold) parts.push(`⚠ Put this copy on the hold shelf for ${hold.member_name}.`);
        return { type: fine || hold ? "warning" : "success", text: parts.join(" ") };
      },
    );
  }

  function renewLoan(loan) {
    act(
      () => api(`/loans/${loan.loan_id}/renew`, { method: "POST" }),
      renewed => ({ type: "success", text: `Renewed "${loan.title}". Now due ${niceDate(renewed.due_date)}.` }),
    );
  }

  if (error && !data) return <div className="alert alert-error" role="alert">{error}</div>;
  if (!data) return <p className="muted">Loading loans...</p>;
  if (data.total === 0) return <p className="muted">{current ? "No books out right now." : "No loans yet."}</p>;

  return (
    <>
      {buying && <BuyBookForm key={buying.loan_id} loan={buying} onDone={bought} onCancel={() => setBuying(null)} />}
      <div className={`desk-table-wrap ${loading ? "is-loading" : ""}`}>
        <table className="desk-table">
          <thead>
            <tr>
              <th>Book</th>
              <th>Barcode</th>
              <th>Checked out</th>
              <th>Due</th>
              {!current && <th>Returned</th>}
              <th className="num">Renewals</th>
              <th>Status</th>
              {current && <th className="num">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {data.items.map(l => {
              const long = current && isLongOverdue(l, rules);
              return (
                <tr key={l.loan_id} className={long ? "long-overdue" : ""}>
                  <td className="loan-title"><Link to={`/books/${l.book_id}`}>{l.title}</Link></td>
                  <td>{l.barcode}</td>
                  <td>{niceDate(l.checkout_date)}</td>
                  <td>{niceDate(l.due_date)}</td>
                  {!current && <td>{niceDate(l.return_date) || "—"}</td>}
                  <td className="num">{l.renewal_count}</td>
                  <td>
                    <StatusBadge status={l.loan_status} />
                    {l.days_overdue > 0 && <span className="muted"> {l.days_overdue} days</span>}
                    {long && <div className="small-print" style={{ marginTop: 2 }}><strong>{rules.long_overdue_days}+ days: blocks checkout</strong></div>}
                  </td>
                  {current && (
                    <td>
                      <div className="row-actions">
                        {long && (
                          <button type="button" className="small" onClick={() => setBuying(l)}>Buy this book</button>
                        )}
                        <button type="button" className="secondary small" onClick={() => renewLoan(l)}>Renew</button>
                        <button type="button" className="small" onClick={() => returnLoan(l)}>Return</button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager page={data.page} pages={data.pages} onChange={setPage} />
    </>
  );
}

// ---------- Fines ----------

function FinesTab({ memberId, reloadKey, act }) {
  const [page, setPage] = useState(1);
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const { data, error, loading } = useApi(
    `/members/${memberId}/fines`,
    { unpaid_only: unpaidOnly ? "true" : "", page, page_size: 20 },
    reloadKey,
  );

  // Waive / Change amount: the supervisor form for one fine.
  const [fixing, setFixing] = useState(null); // { fine, mode: "waive" | "change" }

  function overrideDone(updated) {
    const { fine, mode } = fixing;
    setFixing(null);
    act(
      async () => updated, // already saved by the form; this shows the message and reloads
      () => ({
        type: "success",
        text: mode === "waive"
          ? `Fine for "${fine.title}" waived.`
          : `Fine for "${fine.title}" changed from ${money(fine.amount_assessed)} to ${money(updated.amount_assessed)}. Still owed: ${money(updated.outstanding)}.`,
      }),
    );
  }

  function pay(fine, amount) {
    act(
      () => api(`/fines/${fine.fine_id}/payments`, { method: "POST", body: { amount: Number(amount) } }),
      updated => ({
        type: "success",
        text: `Payment of ${money(amount)} recorded. Still owed on this fine: ${money(updated.outstanding)}.`,
      }),
    );
  }

  return (
    <>
      <div className="tab-tools">
        <label>
          <input type="checkbox" checked={unpaidOnly} onChange={e => { setUnpaidOnly(e.target.checked); setPage(1); }} />{" "}
          Only fines still owed
        </label>
      </div>
      {fixing && (
        <FeeOverrideForm
          key={`${fixing.fine.fine_id}-${fixing.mode}`}
          fine={fixing.fine}
          mode={fixing.mode}
          onDone={overrideDone}
          onCancel={() => setFixing(null)}
        />
      )}
      {error && !data && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <p className="muted">Loading fines...</p>}
      {data && data.total === 0 && <p className="muted">No fines.</p>}
      {data && data.total > 0 && (
        <>
          <div className={`desk-table-wrap ${loading ? "is-loading" : ""}`}>
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th className="num">Charged</th>
                  <th className="num">Paid</th>
                  <th className="num">Owed</th>
                  <th>Status</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(f => (
                  <tr key={f.fine_id}>
                    <td className="loan-title">{f.title}</td>
                    <td>{f.fine_type}</td>
                    <td>{niceDate(f.fine_date)}</td>
                    <td className="num">{money(f.amount_assessed)}</td>
                    <td className="num">{money(f.amount_paid)}</td>
                    <td className="num"><strong>{money(f.outstanding)}</strong></td>
                    <td>
                      <StatusBadge status={f.payment_status} />
                      {f.overridden && <OverrideHistory fineId={f.fine_id} />}
                    </td>
                    <td>
                      {f.outstanding > 0 && (f.payment_status === "Unpaid" || f.payment_status === "Partially Paid") && (
                        <div className="row-actions">
                          <PayForm key={`${f.fine_id}-${f.outstanding}`} fine={f} onPay={pay} />
                          <button type="button" className="secondary small" onClick={() => setFixing({ fine: f, mode: "change" })}>Change amount</button>
                          <button type="button" className="secondary small" onClick={() => setFixing({ fine: f, mode: "waive" })}>Waive</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}

// ---------- Purchases (books bought because they were 90+ days overdue) ----------

function PurchasesTab({ memberId, reloadKey, act }) {
  const [page, setPage] = useState(1);
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const { data, error, loading } = useApi(
    `/members/${memberId}/purchases`,
    { unpaid_only: unpaidOnly ? "true" : "", page, page_size: 20 },
    reloadKey,
  );
  const [fixing, setFixing] = useState(null); // the purchase whose price a supervisor is changing

  function pay(purchase, amount) {
    act(
      () => api(`/purchases/${purchase.purchase_id}/payments`, { method: "POST", body: { amount: Number(amount) } }),
      updated => ({
        type: "success",
        text: `Payment of ${money(amount)} recorded for "${purchase.title}". Still owed on this purchase: ${money(updated.outstanding)}.`,
      }),
    );
  }

  function priceChanged(updated) {
    const p = fixing;
    setFixing(null);
    act(async () => updated, () => ({
      type: "success",
      text: `Price of "${p.title}" changed from ${money(p.price)} to ${money(updated.price)}. Still owed: ${money(updated.outstanding)}.`,
    }));
  }

  return (
    <>
      <div className="tab-tools">
        <label>
          <input type="checkbox" checked={unpaidOnly} onChange={e => { setUnpaidOnly(e.target.checked); setPage(1); }} />{" "}
          Only purchases still owed
        </label>
      </div>
      {fixing && (
        <FeeOverrideForm key={fixing.purchase_id} purchase={fixing} mode="change" onDone={priceChanged} onCancel={() => setFixing(null)} />
      )}
      {error && !data && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <p className="muted">Loading purchases...</p>}
      {data && data.total === 0 && (
        <p className="muted">No books bought. A book can be bought from the Current loans tab once it is 90 or more days overdue.</p>
      )}
      {data && data.total > 0 && <PurchasesTable data={data} loading={loading} onPay={pay} onChangePrice={setFixing} />}
      {data && <Pager page={data.page} pages={data.pages} onChange={setPage} />}
    </>
  );
}

// ---------- Reservations ----------

function ReservationsTab({ memberId, reloadKey, act }) {
  const [page, setPage] = useState(1);
  const [openOnly, setOpenOnly] = useState(true);
  const { data, error, loading } = useApi(
    `/members/${memberId}/reservations`,
    { open_only: openOnly ? "true" : "", page, page_size: 20 },
    reloadKey,
  );

  function cancel(r) {
    if (!window.confirm(`Cancel the reservation for "${r.title}"?`)) return;
    act(
      () => api(`/reservations/${r.reservation_id}/cancel`, { method: "POST" }),
      () => ({ type: "success", text: `Reservation for "${r.title}" cancelled.` }),
    );
  }

  return (
    <>
      <div className="tab-tools">
        <label>
          <input type="checkbox" checked={openOnly} onChange={e => { setOpenOnly(e.target.checked); setPage(1); }} />{" "}
          Only open reservations (waiting or ready for pickup)
        </label>
      </div>
      {error && !data && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <p className="muted">Loading reservations...</p>}
      {data && data.total === 0 && <p className="muted">No reservations.</p>}
      {data && data.total > 0 && (
        <>
          <div className={`desk-table-wrap ${loading ? "is-loading" : ""}`}>
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Reserved</th>
                  <th>Status</th>
                  <th>Details</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(r => {
                  const open = r.reservation_status === "Waiting" || r.reservation_status === "Ready for Pickup";
                  return (
                    <tr key={r.reservation_id}>
                      <td className="loan-title"><Link to={`/books/${r.book_id}`}>{r.title}</Link></td>
                      <td>{niceDate(r.reservation_date)}</td>
                      <td><StatusBadge status={r.reservation_status} /></td>
                      <td>
                        {r.reservation_status === "Waiting" && r.queue_position && `Number ${r.queue_position} in line`}
                        {r.reservation_status === "Ready for Pickup" &&
                          `On the hold shelf (${r.held_copy_barcode}) until ${niceDate(r.expiration_date)}`}
                      </td>
                      <td>
                        {open && (
                          <div className="row-actions">
                            <button type="button" className="secondary small" onClick={() => cancel(r)}>Cancel</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}

// ---------- Memberships ----------

function MembershipsTab({ memberId, reloadKey, act }) {
  const { data, error } = useApi(`/members/${memberId}/memberships`, null, reloadKey);
  const [type, setType] = useState("Adult");

  function renew(e) {
    e.preventDefault();
    act(
      () => api(`/members/${memberId}/memberships`, { method: "POST", body: { membership_type: type } }),
      ms => ({
        type: "success",
        text: `New ${ms.membership_type} membership: ${niceDate(ms.start_date)} to ${niceDate(ms.expiration_date)}.`,
      }),
    );
  }

  return (
    <>
      <form className="desk-filters card" onSubmit={renew}>
        <div className="field">
          <label htmlFor="renew-type">Membership type</label>
          <select id="renew-type" value={type} onChange={e => setType(e.target.value)}>
            {MEMBERSHIP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <button type="submit">Renew membership (one year from today)</button>
      </form>

      {error && !data && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <p className="muted">Loading memberships...</p>}
      {data && data.length === 0 && <p className="muted">No memberships yet.</p>}
      {data && data.length > 0 && (
        <div className="desk-table-wrap">
          <table className="desk-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Start</th>
                <th>Expires</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map(ms => (
                <tr key={ms.membership_id}>
                  <td>{ms.membership_type}</td>
                  <td>{niceDate(ms.start_date)}</td>
                  <td>{niceDate(ms.expiration_date)}</td>
                  <td><StatusBadge status={ms.membership_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// ---------- Edit contact details or status (PATCH /members/{id}) ----------

const EDIT_FIELDS = [
  ["first_name", "First name"], ["last_name", "Last name"], ["email", "Email"], ["phone", "Phone"],
  ["street_address", "Street address"], ["city", "City"], ["state", "State"], ["postal_code", "Postal code"],
];

function EditMember({ member, onSaved }) {
  const [form, setForm] = useState(() =>
    Object.fromEntries([...EDIT_FIELDS.map(([k]) => [k, member[k] ?? ""]), ["member_status", member.member_status]]),
  );
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    // Send only what changed; an emptied optional field is sent as null (cleared).
    const body = {};
    for (const [k, v] of Object.entries(form)) {
      const before = member[k] ?? "";
      if (v.trim() !== before) body[k] = v.trim() === "" ? null : v.trim();
    }
    if (Object.keys(body).length === 0) { onSaved(); return; }
    setSaving(true);
    try {
      await api(`/members/${member.member_id}`, { method: "PATCH", body });
      onSaved();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ marginTop: 16 }}>
      <Notice notice={notice} />
      <div className="desk-form-grid">
        {EDIT_FIELDS.map(([k, label]) => (
          <div className="field" key={k}>
            <label htmlFor={`edit-${k}`}>{label}</label>
            <input id={`edit-${k}`} value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} />
          </div>
        ))}
        <div className="field">
          <label htmlFor="edit-status">Member status</label>
          <select id="edit-status" value={form.member_status} onChange={e => setForm(f => ({ ...f, member_status: e.target.value }))}>
            {["Active", "Inactive", "Suspended", "Expired"].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
    </form>
  );
}
