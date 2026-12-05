// Screen 7 of API_REFERENCE.md section 7: fines.
// GET /fines?unpaid_only=true: who owes what, newest first. A Pay button (part
// or all) on each fine still owed, supervisor-only Change amount and Waive
// (they ask which supervisor and require a reason), and a "charge a fine" form
// for damage and similar (POST /fines). Above the fines: unpaid book purchases
// (GET /purchases?unpaid_only=true) with Pay and a supervisor-only Change price.
// Every amount comes from the backend.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, money, niceDate } from "../../api.js";
import { FeeOverrideForm, Notice, OverrideHistory, Pager, PayForm, PurchasesTable, StatusBadge, useApi } from "./deskParts.jsx";
import "./desk.css";

const PAGE_SIZE = 25;
const FINE_TYPES = ["Overdue", "Lost Book", "Damaged Book", "Other"];
const STATUSES = ["Unpaid", "Partially Paid", "Paid", "Waived"];

export default function Fines() {
  const [searchParams, setSearchParams] = useSearchParams();
  // "owed" (default) = Unpaid + Partially Paid; otherwise one payment_status, or "all".
  const show = searchParams.get("show") ?? "owed";
  const fineType = searchParams.get("type") ?? "";
  const page = Number(searchParams.get("page")) || 1;

  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState(null);
  const [showCharge, setShowCharge] = useState(false);

  function update(changes) {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(changes)) {
        if (v === "" || v === null || (k === "show" && v === "owed")) next.delete(k);
        else next.set(k, v);
      }
      if (!("page" in changes)) next.delete("page");
      return next;
    });
  }

  const params = {
    unpaid_only: show === "owed" ? "true" : "",
    status: STATUSES.includes(show) ? show : "",
    fine_type: fineType,
    page,
    page_size: PAGE_SIZE,
  };
  const { data, error, loading } = useApi("/fines", params, reloadKey);
  const { data: stats } = useApi("/stats", null, reloadKey);
  const [purchasePage, setPurchasePage] = useState(1);
  const purchases = useApi("/purchases", { unpaid_only: "true", page: purchasePage, page_size: 10 }, reloadKey);

  function payPurchase(purchase, amount) {
    act(
      () => api(`/purchases/${purchase.purchase_id}/payments`, { method: "POST", body: { amount: Number(amount) } }),
      updated => ({
        type: "success",
        text: `${purchase.member_name} paid ${money(amount)} toward buying "${purchase.title}". Still owed on this purchase: ${money(updated.outstanding)}.`,
      }),
    );
  }

  // Run a backend action, show its message, and reload the list.
  async function act(doIt, describe) {
    setNotice(null);
    try {
      setNotice(describe(await doIt()));
    } catch (e) {
      setNotice({ type: "error", text: e.message });
    }
    setReloadKey(k => k + 1);
  }

  function pay(fine, amount) {
    act(
      () => api(`/fines/${fine.fine_id}/payments`, { method: "POST", body: { amount: Number(amount) } }),
      updated => ({
        type: "success",
        text: `${fine.member_name} paid ${money(amount)} toward "${fine.title}". Still owed on this fine: ${money(updated.outstanding)}.`,
      }),
    );
  }

  // Waive / Change amount / Change price: open the supervisor form for one fine or purchase.
  const [fixing, setFixing] = useState(null); // { fine } or { purchase }, plus mode: "waive" | "change"

  function overrideDone(updated) {
    const { fine, purchase, mode } = fixing;
    setFixing(null);
    setNotice({
      type: "success",
      text: purchase
        ? `Price of "${purchase.title}" changed from ${money(purchase.price)} to ${money(updated.price)}. Still owed: ${money(updated.outstanding)}.`
        : mode === "waive"
          ? `Fine waived: ${fine.member_name} no longer owes anything for "${fine.title}".`
          : `Fine for "${fine.title}" changed from ${money(fine.amount_assessed)} to ${money(updated.amount_assessed)}. Still owed: ${money(updated.outstanding)}.`,
    });
    setReloadKey(k => k + 1);
  }

  return (
    <section>
      <div className="desk-head">
        <div>
          <h1>Fines</h1>
          {stats && (
            <p className="muted">
              Owed to the library in fines: <strong className="owed-total">{money(stats.unpaid_fines_total)}</strong>
              {stats.unpaid_purchases_total > 0 && <> · for bought books: <strong>{money(stats.unpaid_purchases_total)}</strong></>}
            </p>
          )}
        </div>
        <button type="button" onClick={() => setShowCharge(s => !s)}>
          {showCharge ? "Close charge form" : "+ Charge a fine"}
        </button>
      </div>

      {showCharge && (
        <ChargeFine
          onCharged={fine => {
            setShowCharge(false);
            setNotice({ type: "success", text: `Charged ${fine.member_name} ${money(fine.amount_assessed)} (${fine.fine_type}) for "${fine.title}".` });
            setReloadKey(k => k + 1);
          }}
        />
      )}

      <form className="desk-filters card" onSubmit={e => e.preventDefault()}>
        <div className="field">
          <label htmlFor="fines-show">Show</label>
          <select id="fines-show" value={show} onChange={e => update({ show: e.target.value })}>
            <option value="owed">Still owed (unpaid or part paid)</option>
            {STATUSES.map(s => <option key={s} value={s}>{s} only</option>)}
            <option value="all">All fines</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="fines-type">Type</label>
          <select id="fines-type" value={fineType} onChange={e => update({ type: e.target.value })}>
            <option value="">All types</option>
            {FINE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </form>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      {fixing && (
        <FeeOverrideForm
          key={fixing.fine ? `f${fixing.fine.fine_id}-${fixing.mode}` : `p${fixing.purchase.purchase_id}`}
          fine={fixing.fine}
          purchase={fixing.purchase}
          mode={fixing.mode}
          onDone={overrideDone}
          onCancel={() => setFixing(null)}
        />
      )}

      {purchases.error && !purchases.data && <div className="alert alert-error" role="alert">{purchases.error}</div>}
      {purchases.data && purchases.data.total > 0 && (
        <div className="card purchases-card">
          <h2>Bought books still owed ({purchases.data.total})</h2>
          <p className="muted">Books 90+ days overdue that the member chose to buy. The price counts in what they owe until it's paid.</p>
          <PurchasesTable
            data={purchases.data}
            loading={purchases.loading}
            showMember
            onPay={payPurchase}
            onChangePrice={p => { setFixing({ purchase: p, mode: "change" }); window.scrollTo(0, 0); }}
          />
          <Pager page={purchases.data.page} pages={purchases.data.pages} onChange={setPurchasePage} />
        </div>
      )}

      <h2>Fines</h2>

      {error && !data && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <p className="muted">Loading fines...</p>}
      {data && data.total === 0 && <p className="muted">No fines match.</p>}

      {data && data.total > 0 && (
        <>
          <p><strong>{data.total.toLocaleString()} fine{data.total === 1 ? "" : "s"}</strong></p>
          <div className={`desk-table-wrap ${loading ? "is-loading" : ""}`}>
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Member</th>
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
                {data.items.map(f => {
                  const open = f.outstanding > 0 && (f.payment_status === "Unpaid" || f.payment_status === "Partially Paid");
                  return (
                    <tr key={f.fine_id}>
                      <td>
                        <Link to={`/desk/members/${f.member_id}?tab=fines`}>{f.member_name}</Link>
                        <span className="muted"> #{f.member_id}</span>
                      </td>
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
                        {open && (
                          <div className="row-actions">
                            <PayForm key={`${f.fine_id}-${f.outstanding}`} fine={f} onPay={pay} />
                            <button type="button" className="secondary small" onClick={() => { setFixing({ fine: f, mode: "change" }); window.scrollTo(0, 0); }}>Change amount</button>
                            <button type="button" className="secondary small" onClick={() => { setFixing({ fine: f, mode: "waive" }); window.scrollTo(0, 0); }}>Waive</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onChange={p => update({ page: p })} />
        </>
      )}
    </section>
  );
}

// "Charge a fine" (POST /fines). A fine belongs to a loan, so the desk types the
// copy's barcode and the fine goes on that copy's most recent loan.
function ChargeFine({ onCharged }) {
  const [barcode, setBarcode] = useState("");
  const [fineType, setFineType] = useState("Damaged Book");
  const [amount, setAmount] = useState("");
  const [loan, setLoan] = useState(null); // the loan the fine will go on, once found
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  async function findLoan(e) {
    e.preventDefault();
    const code = barcode.trim().toUpperCase();
    if (!code) return;
    setBusy(true);
    setNotice(null);
    setLoan(null);
    try {
      const copies = await api("/copies", { params: { barcode: code } });
      const copy = copies.items[0];
      if (!copy) {
        setNotice({ type: "error", text: `Unknown barcode: ${code}.` });
      } else {
        const loans = await api("/loans", { params: { copy_id: copy.copy_id, status: "all", page_size: 1 } });
        if (loans.items.length === 0) setNotice({ type: "warning", text: `"${copy.title}" (${code}) has never been borrowed, so there is no loan to charge.` });
        else setLoan(loans.items[0]);
      }
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    }
    setBusy(false);
  }

  async function charge(e) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const fine = await api("/fines", {
        method: "POST",
        body: { loan_id: loan.loan_id, fine_type: fineType, amount_assessed: Number(amount) },
      });
      onCharged(fine);
    } catch (err) {
      setNotice({ type: "error", text: err.message });
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h2>Charge a fine</h2>
      <p className="muted">For damage or anything else. Type the copy's barcode; the fine goes on its most recent loan.</p>
      <Notice notice={notice} />

      <form className="desk-filters" onSubmit={findLoan} style={{ marginBottom: 12 }}>
        <div className="field grow">
          <label htmlFor="charge-barcode">Barcode</label>
          <input
            id="charge-barcode"
            className="barcode-input"
            value={barcode}
            onChange={e => { setBarcode(e.target.value); setLoan(null); }}
            placeholder="e.g. LIB100003"
            autoComplete="off"
            autoFocus
          />
        </div>
        <button type="submit" className="secondary" disabled={busy || !barcode.trim()}>Find loan</button>
      </form>

      {loan && (
        <form onSubmit={charge}>
          <p>
            Charging <Link to={`/desk/members/${loan.member_id}`}>{loan.member_name}</Link> (member #{loan.member_id})
            for <strong>{loan.title}</strong>, borrowed {niceDate(loan.checkout_date)}
            {loan.return_date ? `, returned ${niceDate(loan.return_date)}` : " (still out)"}.
          </p>
          <div className="desk-filters">
            <div className="field">
              <label htmlFor="charge-type">Type</label>
              <select id="charge-type" value={fineType} onChange={e => setFineType(e.target.value)}>
                {FINE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="charge-amount">Amount ($)</label>
              <input
                id="charge-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                required
              />
            </div>
            <button type="submit" disabled={busy || !amount}>Charge fine</button>
          </div>
        </form>
      )}
    </div>
  );
}
