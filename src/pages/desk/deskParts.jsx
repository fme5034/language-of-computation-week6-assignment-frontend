// Small pieces shared by the circulation desk screens (Person B's folder).
import { useEffect, useState } from "react";
import { api } from "../../api.js";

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
  Available: "good", "On Loan": "warn", Reserved: "warn", Damaged: "bad", "In Repair": "bad",
};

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
