// Screen 4 of API_REFERENCE.md section 7: the checkout desk.
// 1. Find the member (search, or type a member number).
// 2. Show their summary: fee balance and checkout rule. If they can't borrow,
//    show every reason in red and turn checkout off (a hard stop with no
//    override, section 5 of API_REFERENCE.md).
// 3. Optional "staff at desk" picker, remembered between visits.
// 4. Type or scan a barcode, press Enter → POST /loans. Refusals show the backend's message
//    (e.g. "one book at a time" after their first book this visit).
// The member can come from the address too: /desk/checkout?member=58
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, money, niceDate } from "../../api.js";
import { CheckoutRule, Notice, StaffPicker, StatusBadge, useApi, useStaffChoice } from "./deskParts.jsx";
import "./desk.css";

// Days from the library's "today" to a due date (display only; the backend set the date).
function daysBetween(from, to) {
  return Math.round((new Date(`${to}T00:00`) - new Date(`${from}T00:00`)) / 86400000);
}

export default function Checkout() {
  const [searchParams, setSearchParams] = useSearchParams();
  const memberId = searchParams.get("member") ?? "";

  const [staffId, chooseStaff] = useStaffChoice();
  const { data: rules } = useApi("/rules", null);

  // Reload the member's summary after each checkout (their "books out" changes).
  const [reloadKey, setReloadKey] = useState(0);
  const { data: member, error: memberError } = useApi(memberId ? `/members/${memberId}` : null, null, reloadKey);
  const shownMember = member && String(member.member_id) === memberId ? member : null;

  // Books checked out during this visit (cleared when the member changes).
  const [visit, setVisit] = useState({ memberId: "", loans: [] });
  const visitLoans = visit.memberId === memberId ? visit.loans : [];

  function chooseMember(id) {
    setSearchParams(id ? { member: String(id) } : {});
  }

  return (
    <section>
      <div className="desk-head">
        <h1>Checkout</h1>
        <StaffPicker staffId={staffId} onChange={chooseStaff} />
      </div>

      {!memberId && <FindMember onChoose={chooseMember} />}

      {memberId && memberError && !shownMember && (
        <>
          <div className="alert alert-error" role="alert">{memberError}</div>
          <button type="button" className="secondary" onClick={() => chooseMember("")}>Find another member</button>
        </>
      )}
      {memberId && !memberError && !shownMember && <p className="muted">Loading member...</p>}

      {shownMember && (
        <>
          <MemberSummary member={shownMember} onChange={() => chooseMember("")} />
          <BarcodeBox
            member={shownMember}
            staffId={staffId}
            onCheckedOut={loan => {
              setVisit(v => ({ memberId, loans: [loan, ...(v.memberId === memberId ? v.loans : [])] }));
              setReloadKey(k => k + 1);
            }}
          />
          {visitLoans.length > 0 && <VisitList loans={visitLoans} today={rules?.today} />}
        </>
      )}
    </section>
  );
}

// ---------- Step 1: find the member ----------

function FindMember({ onChoose }) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const { data, error, loading } = useApi(query ? "/members" : null, { q: query, page_size: 10 });

  // Search as the user types, after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  function submit(e) {
    e.preventDefault();
    const t = text.trim();
    // A plain number is a member number: go straight to that member.
    if (/^\d+$/.test(t)) onChoose(t);
    else if (data?.items?.length === 1) onChoose(data.items[0].member_id);
    else setQuery(t);
  }

  return (
    <div className="card">
      <form className="desk-filters" onSubmit={submit} style={{ marginBottom: 8 }}>
        <div className="field grow">
          <label htmlFor="find-member">Member</label>
          <input
            id="find-member"
            type="search"
            placeholder="Member number or name, then Enter"
            value={text}
            onChange={e => setText(e.target.value)}
            autoFocus
          />
        </div>
        <button type="submit">Find member</button>
      </form>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {query && data && !loading && data.total === 0 && <p className="muted">No members match "{query}".</p>}
      {query && data && data.items.length > 0 && (
        <div className={`desk-table-wrap ${loading ? "is-loading" : ""}`}>
          <table className="desk-table">
            <thead>
              <tr><th className="num">Member #</th><th>Name</th><th>Email</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {data.items.map(m => (
                <tr key={m.member_id}>
                  <td className="num">{m.member_id}</td>
                  <td>{m.last_name}, {m.first_name}</td>
                  <td>{m.email}</td>
                  <td><StatusBadge status={m.member_status} /></td>
                  <td className="num">
                    <button type="button" className="small" onClick={() => onChoose(m.member_id)}>Choose</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.total > data.items.length && (
            <p className="muted">Showing {data.items.length} of {data.total}. Type more of the name to narrow it down.</p>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Step 2: who is borrowing ----------

function MemberSummary({ member: m, onChange }) {
  return (
    <div className="card member-header">
      <div className="desk-head" style={{ marginBottom: 8 }}>
        <div className="member-title">
          <h2 style={{ margin: 0, fontSize: "1.4rem" }}>{m.first_name} {m.last_name}</h2>
          <StatusBadge status={m.member_status} />
          <span className="muted">Member #{m.member_id}</span>
        </div>
        <div className="form-actions">
          <Link className="button secondary" to={`/desk/members/${m.member_id}`}>Open account</Link>
          <button type="button" className="secondary" onClick={onChange}>Next member</button>
        </div>
      </div>

      {m.can_borrow ? (
        <div className="alert alert-success borrow-ok" role="status">✓ Can borrow</div>
      ) : (
        <div className="alert alert-error borrow-blocked" role="alert">
          <strong>⚠ Can't check out. Checkout is turned off for this member.</strong>
          <ul>{m.borrow_blockers.map(b => <li key={b}>{b}</li>)}</ul>
        </div>
      )}

      <div className="member-numbers" style={{ marginBottom: 0 }}>
        <div className={`card member-number ${m.balance_due > 0 ? "tone-warn" : ""}`}>
          <span className="value">{money(m.balance_due)}</span>
          <span className="muted">Fee balance</span>
          <span style={{ marginTop: 4 }}><CheckoutRule rule={m.checkout_rule} /></span>
        </div>
        <div className="card member-number">
          <span className="value">{m.open_loans}</span>
          <span className="muted">Books out</span>
        </div>
        <div className={`card member-number ${m.overdue_loans > 0 ? "tone-bad" : ""}`}>
          <span className="value">{m.overdue_loans}</span>
          <span className="muted">Overdue</span>
        </div>
        {m.long_overdue_loans > 0 && (
          <div className="card member-number tone-bad">
            <span className="value">{m.long_overdue_loans}</span>
            <span className="muted">90+ days overdue</span>
          </div>
        )}
        <div className="card member-number">
          <span className="value">{m.open_reservations}</span>
          <span className="muted">Open reservations</span>
        </div>
      </div>
    </div>
  );
}

// ---------- Step 4: scan a barcode ----------

function BarcodeBox({ member, staffId, onCheckedOut }) {
  const [barcode, setBarcode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const inputRef = useRef(null);

  async function submit(e) {
    e.preventDefault();
    const code = barcode.trim().toUpperCase();
    if (!code || busy) return;
    setBusy(true);
    setNotice(null);
    const body = { member_id: member.member_id, barcode: code };
    if (staffId) body.staff_id = Number(staffId);
    try {
      const loan = await api("/loans", { method: "POST", body });
      setNotice({ type: "success", text: `✓ Checked out "${loan.title}" (${loan.barcode}). Due ${niceDate(loan.due_date)}.` });
      setBarcode("");
      onCheckedOut(loan);
    } catch (err) {
      setNotice({ type: "error", text: `✗ ${code}: ${err.message}` });
      setBarcode("");
    }
    setBusy(false);
    inputRef.current?.focus();
  }

  // Hard stop: the backend says this member can't check out right now.
  const off = !member.can_borrow;

  return (
    <div className={`card ${off ? "barcode-off" : ""}`} style={{ marginBottom: 16 }}>
      <form className="desk-filters" onSubmit={submit} style={{ marginBottom: notice || off ? 12 : 0 }}>
        <div className="field grow">
          <label htmlFor="barcode">Barcode</label>
          <input
            id="barcode"
            ref={inputRef}
            className="barcode-input"
            placeholder={off ? "Checkout is turned off for this member" : "Scan or type a barcode, then Enter (e.g. LIB100002)"}
            value={barcode}
            onChange={e => setBarcode(e.target.value)}
            disabled={off}
            autoFocus
            autoComplete="off"
          />
        </div>
        <button type="submit" disabled={off || busy || !barcode.trim()}>{busy ? "Checking out..." : "Check out"}</button>
      </form>
      {off && (
        <p className="muted" style={{ margin: 0 }}>
          Fix the reasons above first (for example, take a payment on their{" "}
          <Link to={`/desk/members/${member.member_id}?tab=fines`}>Fines tab</Link>), then come back.
        </p>
      )}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
}

// ---------- Step 5: what went out this visit ----------

function VisitList({ loans, today }) {
  return (
    <div className="card">
      <h2>Checked out this visit ({loans.length})</h2>
      <div className="desk-table-wrap">
        <table className="desk-table">
          <thead>
            <tr><th>Book</th><th>Barcode</th><th>Due</th></tr>
          </thead>
          <tbody>
            {loans.map(l => (
              <tr key={l.loan_id}>
                <td className="loan-title">{l.title}</td>
                <td>{l.barcode}</td>
                <td>
                  <strong>{niceDate(l.due_date)}</strong>
                  {today && <span className="muted"> (in {daysBetween(today, l.due_date)} days)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
