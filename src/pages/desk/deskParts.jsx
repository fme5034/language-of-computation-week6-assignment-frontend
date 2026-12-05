// Small pieces shared by the circulation desk screens (Person B's folder).
import { useEffect, useState } from "react";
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

// Amount box + Pay button for one fine. Starts at what's still owed.
// Give it key={`${fine_id}-${outstanding}`} so it resets after a payment.
export function PayForm({ fine, onPay }) {
  const [amount, setAmount] = useState(String(fine.outstanding));
  return (
    <form className="pay-form" onSubmit={e => { e.preventDefault(); onPay(fine, amount); }}>
      <label htmlFor={`pay-${fine.fine_id}`} className="visually-hidden">Amount to pay</label>
      <input
        id={`pay-${fine.fine_id}`}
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

// Supervisor-only fine changes (section 6.8 of API_REFERENCE.md):
//   mode "waive"  → POST /fines/{id}/waive    { staff_id, reason }
//   mode "change" → POST /fines/{id}/override { staff_id, new_amount, reason }
// Every active staff member is listed; the backend refuses anyone who isn't a
// supervisor, and its message is shown here as-is.
export function FineOverrideForm({ fine, mode, onDone, onCancel }) {
  const { data: staff } = useApi("/staff", { status: "Active" });
  const [staffId, setStaffId] = useState("");
  const [newAmount, setNewAmount] = useState(String(fine.amount_assessed));
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const waive = mode === "waive";

  async function submit(e) {
    e.preventDefault();
    // The backend refuses a blank reason too, but its message is technical.
    if (!reason.trim()) {
      setError("Please type a reason. It is required and is kept in the fine's history.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = waive
        ? await api(`/fines/${fine.fine_id}/waive`, { method: "POST", body: { staff_id: Number(staffId), reason: reason.trim() } })
        : await api(`/fines/${fine.fine_id}/override`, {
            method: "POST",
            body: { staff_id: Number(staffId), new_amount: Number(newAmount), reason: reason.trim() },
          });
      onDone(updated);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="card override-form" onSubmit={submit}>
      <h2>{waive ? "Waive this fine" : "Change the amount of this fine"}</h2>
      <p>
        {fine.member_name && <><strong>{fine.member_name}</strong>: </>}
        "{fine.title}", {fine.fine_type} fine of {money(fine.amount_assessed)}, {money(fine.outstanding)} still owed.
      </p>
      <p className="muted">Only a supervisor can do this, and a reason is required. It is recorded in the fine's history.</p>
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
          {busy ? "Saving..." : waive ? `Waive ${money(fine.outstanding)}` : "Change amount"}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// "Changed by a supervisor" badge on a fine; click it to see who, when and why
// (GET /fee-overrides?fine_id=...).
export function OverrideHistory({ fineId }) {
  const [open, setOpen] = useState(false);
  const { data, error } = useApi(open ? "/fee-overrides" : null, { fine_id: fineId });
  return (
    <div className="override-history">
      <button type="button" className="badge badge-warn badge-button" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        Changed by supervisor {open ? "▴" : "▾"}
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
