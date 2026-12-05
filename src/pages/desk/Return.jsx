// Screen 5 of API_REFERENCE.md section 7: the return desk.
// 1. Barcode → GET /copies?barcode=... → its current_loan_id.
//    No copy: "Unknown barcode". No loan: "This copy isn't checked out".
// 2. POST /loans/{loan_id}/return.
// 3. Show the result: title, member, on time or late, any fine, and a very
//    visible "put on the hold shelf" alert when someone reserved the book.
// Fines and holds are decided by the backend; this screen only shows them.
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, money, niceDate } from "../../api.js";
import { StaffPicker, StatusBadge, useStaffChoice } from "./deskParts.jsx";
import "./desk.css";

export default function Return() {
  const [staffId, chooseStaff] = useStaffChoice();
  const [barcode, setBarcode] = useState("");
  const [busy, setBusy] = useState(false);
  // The latest result: { kind: "returned", loan, fine, hold } or { kind: "problem", type, text }.
  const [result, setResult] = useState(null);
  // Everything returned while this page has been open, newest first.
  const [session, setSession] = useState([]);
  const inputRef = useRef(null);

  async function submit(e) {
    e.preventDefault();
    const code = barcode.trim().toUpperCase();
    if (!code || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const found = await api("/copies", { params: { barcode: code } });
      const copy = found.items[0];
      if (!copy) {
        setResult({ kind: "problem", type: "error", text: `Unknown barcode: ${code}. No copy has this barcode.` });
      } else if (!copy.current_loan_id) {
        setResult({
          kind: "problem",
          type: "warning",
          text: `This copy isn't checked out. "${copy.title}" (${copy.barcode}) is ${copy.copy_status}.`,
        });
      } else {
        const body = staffId ? { staff_id: Number(staffId) } : undefined;
        const { loan, fine, hold } = await api(`/loans/${copy.current_loan_id}/return`, { method: "POST", body });
        setResult({ kind: "returned", loan, fine, hold });
        setSession(s => [{ loan, fine, hold }, ...s]);
      }
    } catch (err) {
      setResult({ kind: "problem", type: "error", text: `${code}: ${err.message}` });
    }
    setBarcode("");
    setBusy(false);
    inputRef.current?.focus();
  }

  return (
    <section>
      <div className="desk-head">
        <h1>Return</h1>
        <StaffPicker staffId={staffId} onChange={chooseStaff} />
      </div>

      <form className="card desk-filters" onSubmit={submit}>
        <div className="field grow">
          <label htmlFor="return-barcode">Barcode</label>
          <input
            id="return-barcode"
            ref={inputRef}
            className="barcode-input"
            placeholder="Scan or type a barcode, then Enter (e.g. LIB100002)"
            value={barcode}
            onChange={e => setBarcode(e.target.value)}
            autoFocus
            autoComplete="off"
          />
        </div>
        <button type="submit" disabled={busy || !barcode.trim()}>{busy ? "Returning..." : "Return"}</button>
      </form>

      {result?.kind === "problem" && (
        <div className={`alert alert-${result.type}`} role="alert">{result.text}</div>
      )}
      {result?.kind === "returned" && <ReturnResult {...result} />}

      {session.length > 0 && <SessionList items={session} />}
    </section>
  );
}

// The big result card for one return.
function ReturnResult({ loan, fine, hold }) {
  return (
    <div className="return-result">
      {/* The hold alert comes first and is the loudest thing on the page. */}
      {hold && (
        <div className="hold-alert" role="alert">
          <div className="hold-alert-title">⚠ PUT ON THE HOLD SHELF</div>
          <div className="hold-alert-name">
            For <Link to={`/desk/members/${hold.member_id}`}>{hold.member_name}</Link>
            <span> (member #{hold.member_id})</span>
          </div>
          <div>
            Copy {hold.held_copy_barcode ?? loan.barcode}. Don't put it back on the shelf.
            {hold.expiration_date && <> They can pick it up until <strong>{niceDate(hold.expiration_date)}</strong>.</>}
          </div>
        </div>
      )}

      <div className={`card return-card ${fine ? "return-late" : "return-ok"}`}>
        <div className="return-status">{fine ? "Returned late" : "✓ Returned on time"}</div>
        <p className="loan-title" style={{ fontSize: "1.15rem", margin: "4px 0" }}>{loan.title}</p>
        <p className="muted">
          {loan.barcode} · borrowed by{" "}
          <Link to={`/desk/members/${loan.member_id}`}>{loan.member_name}</Link> (member #{loan.member_id})
        </p>
        <p>
          Due {niceDate(loan.due_date)}, returned {niceDate(loan.return_date)}.
        </p>
        {fine ? (
          <div className="alert alert-warning" style={{ marginBottom: 0 }}>
            <strong>Fine charged: {money(fine.amount_assessed)}</strong> ({fine.fine_type}).
            {" "}It's on {loan.member_name}'s account under Fines.
          </div>
        ) : (
          <p style={{ marginBottom: 0 }}>No fine.</p>
        )}
      </div>
    </div>
  );
}

function SessionList({ items }) {
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2>Returned while this page was open ({items.length})</h2>
      <div className="desk-table-wrap">
        <table className="desk-table">
          <thead>
            <tr><th>Book</th><th>Barcode</th><th>Member</th><th className="num">Fine</th><th>Next step</th></tr>
          </thead>
          <tbody>
            {items.map(({ loan, fine, hold }) => (
              <tr key={loan.loan_id}>
                <td className="loan-title">{loan.title}</td>
                <td>{loan.barcode}</td>
                <td><Link to={`/desk/members/${loan.member_id}`}>{loan.member_name}</Link></td>
                <td className="num">{fine ? money(fine.amount_assessed) : "—"}</td>
                <td>
                  {hold
                    ? <StatusBadge status="Ready for Pickup" />
                    : <span className="muted">Back on the shelf</span>}
                  {hold && <span> for {hold.member_name}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
