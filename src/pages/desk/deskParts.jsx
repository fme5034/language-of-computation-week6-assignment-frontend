// Small pieces shared by the circulation desk screens (Person B's folder).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, money, niceDate } from "../../api.js";

// Colour of each status value from section 4 of API_REFERENCE.md.
const TONE = {
  // members, memberships, staff
  Active: "good", Inactive: "", Suspended: "bad", Expired: "warn", Cancelled: "",
  // loans
  "Checked Out": "", Overdue: "bad", Returned: "good", Lost: "bad",
  // fines
  Unpaid: "bad", "Partially Paid": "warn", Paid: "good", Waived: "",
  // reservations
  Waiting: "", "Ready for Pickup": "warn", Fulfilled: "good",
  // copies
  Available: "good", "On Loan": "warn", Reserved: "warn", Damaged: "bad", "In Repair": "bad", Sold: "",
  // loans bought by the member (90+ days overdue)
  Purchased: "",
};

// The member's checkout_rule from GET /members/{id} (decided by the backend).
// It's about the fee balance only; other blockers (e.g. a 90+ day overdue
// book) are in borrow_blockers, so it's labelled "Fee rule".
const RULE_TONE = { "no limit": "good", "one book at a time": "warn", blocked: "bad" };

export function CheckoutRule({ rule }) {
  if (!rule) return null;
  return <span className={`badge badge-${RULE_TONE[rule] ?? ""}`}>Fee rule: {rule}</span>;
}

export function StatusBadge({ status }) {
  if (!status) return null;
  const tone = TONE[status];
  return <span className={`badge ${tone ? `badge-${tone}` : ""}`}>{status}</span>;
}

// Previous / Next buttons for a paged list from the backend.
export function Pager({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  return (
    <nav className="desk-pager" aria-label="Pages">
      <button type="button" className="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>‹ Previous</button>
      <span>Page {page} of {pages}</span>
      <button type="button" className="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next ›</button>
    </nav>
  );
}

// Loads a backend address and reloads it whenever the address, its
// parameters or reloadKey change. Returns { data, error, loading }.
export function useApi(path, params, reloadKey = 0) {
  const key = JSON.stringify([path, params, reloadKey]);
  const [state, setState] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    const [p, prm] = JSON.parse(key);
    api(p, { params: prm })
      .then(data => { if (!cancelled) setState({ key, data, error: null }); })
      .catch(e => { if (!cancelled) setState(old => ({ key, data: old.data, error: e.message })); });
    return () => { cancelled = true; };
  }, [key, path]);

  return { data: state.data, error: state.error, loading: state.key !== key };
}

// "Staff at the desk": who is working, remembered in this browser between
// visits and shared by the checkout and return desks. "" = not recorded.
const STAFF_KEY = "desk-staff-id";

export function useStaffChoice() {
  const [staffId, setStaffId] = useState(() => {
    try { return localStorage.getItem(STAFF_KEY) ?? ""; } catch { return ""; }
  });
  function choose(id) {
    setStaffId(id);
    try { localStorage.setItem(STAFF_KEY, id); } catch { /* not available: just don't remember */ }
  }
  return [staffId, choose];
}

export function StaffPicker({ staffId, onChange }) {
  const { data: staff } = useApi("/staff", { status: "Active" });
  return (
    <div className="field" style={{ marginBottom: 0 }}>
      <label htmlFor="desk-staff">Staff at the desk</label>
      <select id="desk-staff" value={staffId} onChange={e => onChange(e.target.value)}>
        <option value="">Not recorded (self-service)</option>
        {(staff ?? []).map(s => (
          <option key={s.staff_id} value={s.staff_id}>{s.first_name} {s.last_name}</option>
        ))}
      </select>
    </div>
  );
}

// Amount box + Pay button for one fine or one book purchase. Starts at what's
// still owed. Give it key={`${id}-${outstanding}`} so it resets after a payment.
export function PayForm({ fine, onPay }) {
  const [amount, setAmount] = useState(String(fine.outstanding));
  const inputId = fine.fine_id ? `pay-${fine.fine_id}` : `pay-purchase-${fine.purchase_id}`;
  return (
    <form className="pay-form" onSubmit={e => { e.preventDefault(); onPay(fine, amount); }}>
      <label htmlFor={inputId} className="visually-hidden">Amount to pay</label>
      <input
        id={inputId}
        type="number"
        step="0.01"
        min="0.01"
        value={amount}
        onChange={e => setAmount(e.target.value)}
        required
      />
      <button type="submit" className="small">Pay</button>
    </form>
  );
}

// Supervisor-only fee changes (sections 6.8 and 6.10 of API_REFERENCE.md):
//   fine,     mode "waive"  → POST /fines/{id}/waive         { staff_id, reason }
//   fine,     mode "change" → POST /fines/{id}/override      { staff_id, new_amount, reason }
//   purchase, mode "change" → POST /purchases/{id}/override  { staff_id, new_amount, reason }
// Pass either fine={...} or purchase={...}. Every active staff member is
// listed; the backend refuses anyone who isn't a supervisor, and its message
// is shown here as-is.
export function FeeOverrideForm({ fine, purchase, mode, onDone, onCancel }) {
  const { data: staff } = useApi("/staff", { status: "Active" });
  const item = fine ?? purchase;
  const current = fine ? fine.amount_assessed : purchase.price;
  const [staffId, setStaffId] = useState("");
  const [newAmount, setNewAmount] = useState(String(current));
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const waive = mode === "waive";

  async function submit(e) {
    e.preventDefault();
    // The backend refuses a blank reason too, but its message is technical.
    if (!reason.trim()) {
      setError("Please type a reason. It is required and is kept in the history.");
      return;
    }
    setBusy(true);
    setError(null);
    const who = { staff_id: Number(staffId), reason: reason.trim() };
    const path = fine ? `/fines/${fine.fine_id}` : `/purchases/${purchase.purchase_id}`;
    try {
      const updated = waive
        ? await api(`${path}/waive`, { method: "POST", body: who })
        : await api(`${path}/override`, { method: "POST", body: { ...who, new_amount: Number(newAmount) } });
      onDone(updated);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const heading = waive ? "Waive this fine" : fine ? "Change the amount of this fine" : "Change the price of this purchase";

  return (
    <form className="card override-form" onSubmit={submit}>
      <h2>{heading}</h2>
      <p>
        {item.member_name && <><strong>{item.member_name}</strong>: </>}
        "{item.title}", {fine ? `${fine.fine_type} fine of` : "bought for"} {money(current)}, {money(item.outstanding)} still owed.
      </p>
      <p className="muted">Only a supervisor can do this, and a reason is required. It is recorded in the history.</p>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="desk-form-grid">
        <div className="field">
          <label htmlFor="ovr-staff">Supervisor</label>
          <select id="ovr-staff" value={staffId} onChange={e => setStaffId(e.target.value)} required>
            <option value="">Choose who is approving...</option>
            {(staff ?? []).map(s => (
              <option key={s.staff_id} value={s.staff_id}>
                {s.first_name} {s.last_name}{s.is_supervisor ? " (supervisor)" : ""}
              </option>
            ))}
          </select>
        </div>
        {!waive && (
          <div className="field">
            <label htmlFor="ovr-amount">New amount ($)</label>
            <input
              id="ovr-amount"
              type="number"
              step="0.01"
              min="0"
              value={newAmount}
              onChange={e => setNewAmount(e.target.value)}
              required
            />
          </div>
        )}
      </div>
      <div className="field">
        <label htmlFor="ovr-reason">Reason (required)</label>
        <textarea
          id="ovr-reason"
          rows={2}
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="e.g. Book drop was broken for a week"
        />
      </div>
      <div className="form-actions">
        <button type="submit" disabled={busy || !staffId}>
          {busy ? "Saving..." : waive ? `Waive ${money(fine.outstanding)}` : fine ? "Change amount" : "Change price"}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// "Amount changed" badge on a fine or purchase changed by a supervisor (or a
// fine wiped by buying the book); click it to see who, when and why
// (GET /fee-overrides?fine_id=... or ?purchase_id=...).
export function OverrideHistory({ fineId, purchaseId }) {
  const [open, setOpen] = useState(false);
  const { data, error } = useApi(open ? "/fee-overrides" : null, fineId ? { fine_id: fineId } : { purchase_id: purchaseId });
  return (
    <div className="override-history">
      <button type="button" className="badge badge-warn badge-button" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        Amount changed {open ? "▴" : "▾"}
      </button>
      {open && error && <div className="small-print">{error}</div>}
      {open && !data && !error && <div className="small-print muted">Loading...</div>}
      {open && data && (
        <ul className="small-print">
          {data.items.map(o => (
            <li key={o.override_id}>
              {niceDate(o.override_date)}, {o.staff_name ?? "—"}: {o.action}
              {o.old_amount != null && o.new_amount != null && ` (${money(o.old_amount)} → ${money(o.new_amount)})`}.{" "}
              <em>"{o.reason}"</em>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Is this loan 90+ days overdue? Uses the backend's days_overdue and its
// long_overdue_days rule (display only: the backend decides who may buy).
export function isLongOverdue(loan, rules) {
  return Boolean(rules && loan.days_overdue != null && loan.days_overdue >= rules.long_overdue_days);
}

// "Buy this book" for a loan 90+ days overdue (section 6.10 of API_REFERENCE.md).
// Shows the price first (the copy's replacement_cost from GET /copies/{id}),
// then POST /loans/{loan_id}/purchase with the desk's staff member and an
// optional payment made at the same time.
export function BuyBookForm({ loan, onDone, onCancel }) {
  const { data: copy, error: copyError } = useApi(`/copies/${loan.copy_id}`, null);
  const [staffId] = useStaffChoice();
  const [payNow, setPayNow] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = {};
    if (staffId) body.staff_id = Number(staffId);
    if (Number(payNow) > 0) body.pay_now = Number(payNow);
    try {
      onDone(await api(`/loans/${loan.loan_id}/purchase`, { method: "POST", body }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const price = copy?.replacement_cost;

  return (
    <form className="card override-form" onSubmit={submit}>
      <h2>Buy this book</h2>
      <p>
        {loan.member_name && <><strong>{loan.member_name}</strong> (member #{loan.member_id}) </>}
        buys <strong>{loan.title}</strong> ({loan.barcode}), {loan.days_overdue} days overdue.
      </p>
      {copyError && <div className="alert alert-error" role="alert">{copyError}</div>}
      {!copy && !copyError && <p className="muted">Looking up the price...</p>}
      {copy && price == null && (
        <div className="alert alert-warning" role="status">This copy has no replacement cost recorded, so it can't be bought.</div>
      )}
      {copy && price != null && (
        <>
          <p className="buy-price">Price (replacement cost): <strong>{money(price)}</strong></p>
          <p className="muted">
            The loan is closed, the copy is marked Sold, and this book's unpaid fines are wiped.
            The price is added to what the member owes until it is paid.
          </p>
          <div className="field">
            <label htmlFor="buy-pay-now">Paying now ($, optional)</label>
            <input
              id="buy-pay-now"
              type="number"
              step="0.01"
              min="0"
              value={payNow}
              onChange={e => setPayNow(e.target.value)}
              placeholder="0.00"
            />
          </div>
        </>
      )}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="form-actions">
        <button type="submit" disabled={busy || price == null}>
          {busy ? "Saving..." : price != null ? `Buy for ${money(price)}` : "Buy"}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// The message shown after a purchase (POST /loans/{id}/purchase → { loan, purchase }).
export function boughtMessage({ purchase }) {
  return {
    type: "success",
    text: `${purchase.member_name} bought "${purchase.title}" (${purchase.barcode}) for ${money(purchase.price)}. ` +
      (purchase.outstanding > 0
        ? `Still owed on the purchase: ${money(purchase.outstanding)}. Take payment on the Purchases tab or the Fines screen.`
        : "Paid in full."),
  };
}

// The purchases table, shared by the member page's Purchases tab and the Fines screen.
export function PurchasesTable({ data, loading, onPay, onChangePrice, showMember = false }) {
  return (
    <div className={`desk-table-wrap ${loading ? "is-loading" : ""}`}>
      <table className="desk-table">
        <thead>
          <tr>
            {showMember && <th>Member</th>}
            <th>Book</th>
            <th>Barcode</th>
            <th>Bought</th>
            <th className="num">Price</th>
            <th className="num">Paid</th>
            <th className="num">Owed</th>
            <th>Status</th>
            <th className="num">Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map(p => (
            <tr key={p.purchase_id}>
              {showMember && (
                <td>
                  <Link to={`/desk/members/${p.member_id}?tab=purchases`}>{p.member_name}</Link>
                  <span className="muted"> #{p.member_id}</span>
                </td>
              )}
              <td className="loan-title"><Link to={`/books/${p.book_id}`}>{p.title}</Link></td>
              <td>{p.barcode}</td>
              <td>{niceDate(p.purchase_date)}</td>
              <td className="num">{money(p.price)}</td>
              <td className="num">{money(p.amount_paid)}</td>
              <td className="num"><strong>{money(p.outstanding)}</strong></td>
              <td>
                <StatusBadge status={p.payment_status} />
                {p.overridden && <OverrideHistory purchaseId={p.purchase_id} />}
              </td>
              <td>
                {p.outstanding > 0 && (
                  <div className="row-actions">
                    <PayForm key={`${p.purchase_id}-${p.outstanding}`} fine={p} onPay={onPay} />
                    <button type="button" className="secondary small" onClick={() => onChangePrice(p)}>Change price</button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// A message box: { type: "success" | "warning" | "error", text }.
export function Notice({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div className={`alert alert-${notice.type} desk-notice`} role={notice.type === "error" ? "alert" : "status"}>
      <div>{notice.text}</div>
      {onClose && (
        <button type="button" className="secondary small" onClick={onClose} aria-label="Close message">✕</button>
      )}
    </div>
  );
}
