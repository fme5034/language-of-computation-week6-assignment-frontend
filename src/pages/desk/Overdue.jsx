// Screen 6 of API_REFERENCE.md section 7: the overdue list.
// GET /loans?status=overdue, most overdue first (the backend sorts it), or
// ?status=long_overdue for only the books 90+ days overdue.
// Loans 90+ days overdue are highlighted and get a "Buy this book" button
// (POST /loans/{loan_id}/purchase, section 6.10).
// Each member links to their account page, where the loan can be renewed or returned.
// "Overdue", days_overdue and the fines are worked out by the backend on every request.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { niceDate } from "../../api.js";
import { BuyBookForm, Notice, Pager, boughtMessage, isLongOverdue, useApi } from "./deskParts.jsx";
import "./desk.css";

const PAGE_SIZE = 25;

export default function Overdue() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const longOnly = searchParams.get("show") === "long";

  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState(null);
  const [buying, setBuying] = useState(null); // the loan being bought

  const { data, error, loading } = useApi(
    "/loans",
    { status: longOnly ? "long_overdue" : "overdue", page, page_size: PAGE_SIZE },
    reloadKey,
  );
  const { data: rules } = useApi("/rules", null);

  const first = data && data.total > 0 ? (data.page - 1) * data.page_size + 1 : 0;
  const last = data ? Math.min(data.page * data.page_size, data.total) : 0;

  function showOnly(long) {
    setSearchParams(long ? { show: "long" } : {});
  }

  return (
    <section>
      <div className="desk-head">
        <div>
          <h1>Overdue loans</h1>
          {rules && <p className="muted">The library's date: {niceDate(rules.today)}. Most overdue first.</p>}
        </div>
      </div>

      <form className="desk-filters card" onSubmit={e => e.preventDefault()}>
        <div className="field">
          <label htmlFor="overdue-show">Show</label>
          <select id="overdue-show" value={longOnly ? "long" : "all"} onChange={e => showOnly(e.target.value === "long")}>
            <option value="all">All overdue loans</option>
            <option value="long">Only {rules?.long_overdue_days ?? 90}+ days overdue (can be bought)</option>
          </select>
        </div>
      </form>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      {buying && (
        <BuyBookForm
          key={buying.loan_id}
          loan={buying}
          onCancel={() => setBuying(null)}
          onDone={result => {
            setBuying(null);
            setNotice(boughtMessage(result));
            setReloadKey(k => k + 1);
          }}
        />
      )}

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <p className="muted">Loading overdue loans...</p>}

      {data && data.total === 0 && (
        <div className="alert alert-success" role="status">
          {longOnly ? `✓ No books are ${rules?.long_overdue_days ?? 90} or more days overdue.` : "✓ No overdue loans. Everything is back on time."}
        </div>
      )}

      {data && data.total > 0 && (
        <>
          <p>
            <strong>{data.total.toLocaleString()} overdue loan{data.total === 1 ? "" : "s"}</strong>
            <span className="muted"> · showing {first}-{last}</span>
          </p>
          <div className={`desk-table-wrap ${loading ? "is-loading" : ""}`}>
            <table className="desk-table">
              <thead>
                <tr>
                  <th className="num">Days overdue</th>
                  <th>Book</th>
                  <th>Barcode</th>
                  <th>Member</th>
                  <th>Checked out</th>
                  <th>Was due</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(l => {
                  const long = isLongOverdue(l, rules);
                  return (
                    <tr key={l.loan_id} className={long ? "long-overdue" : ""}>
                      <td className="num">
                        <span className={`badge ${l.days_overdue >= 30 ? "badge-bad" : "badge-warn"}`}>
                          {l.days_overdue} day{l.days_overdue === 1 ? "" : "s"}
                        </span>
                        {long && <div className="small-print" style={{ marginTop: 2 }}><strong>{rules.long_overdue_days}+ days: blocks checkout</strong></div>}
                      </td>
                      <td className="loan-title"><Link to={`/books/${l.book_id}`}>{l.title}</Link></td>
                      <td>{l.barcode}</td>
                      <td>
                        <Link to={`/desk/members/${l.member_id}`}>{l.member_name}</Link>
                        <span className="muted"> #{l.member_id}</span>
                      </td>
                      <td>{niceDate(l.checkout_date)}</td>
                      <td>{niceDate(l.due_date)}</td>
                      <td>
                        {long && (
                          <div className="row-actions">
                            <button type="button" className="small" onClick={() => { setBuying(l); window.scrollTo(0, 0); }}>
                              Buy this book
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager
            page={data.page}
            pages={data.pages}
            onChange={p => setSearchParams(prev => {
              const next = new URLSearchParams(prev);
              if (p === 1) next.delete("page"); else next.set("page", String(p));
              return next;
            })}
          />
          <p className="muted small-print">
            Overdue fines grow each day a book is out (see the Fines screen).
            Click a member to renew or return their books.
          </p>
        </>
      )}
    </section>
  );
}
