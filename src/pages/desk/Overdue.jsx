// Screen 6 of API_REFERENCE.md section 7: the overdue list.
// GET /loans?status=overdue, most overdue first (the backend sorts it).
// Each member links to their account page, where the loan can be renewed or returned.
// "Overdue" and days_overdue are worked out by the backend on every request.
import { Link, useSearchParams } from "react-router-dom";
import { niceDate } from "../../api.js";
import { Pager, useApi } from "./deskParts.jsx";
import "./desk.css";

const PAGE_SIZE = 25;

export default function Overdue() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const { data, error, loading } = useApi("/loans", { status: "overdue", page, page_size: PAGE_SIZE });
  const { data: rules } = useApi("/rules", null);

  const first = data && data.total > 0 ? (data.page - 1) * data.page_size + 1 : 0;
  const last = data ? Math.min(data.page * data.page_size, data.total) : 0;

  return (
    <section>
      <div className="desk-head">
        <div>
          <h1>Overdue loans</h1>
          {rules && <p className="muted">The library's date: {niceDate(rules.today)}. Most overdue first.</p>}
        </div>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!data && !error && <p className="muted">Loading overdue loans...</p>}

      {data && data.total === 0 && (
        <div className="alert alert-success" role="status">✓ No overdue loans. Everything is back on time.</div>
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
                </tr>
              </thead>
              <tbody>
                {data.items.map(l => (
                  <tr key={l.loan_id}>
                    <td className="num">
                      <span className={`badge ${l.days_overdue >= 30 ? "badge-bad" : "badge-warn"}`}>
                        {l.days_overdue} day{l.days_overdue === 1 ? "" : "s"}
                      </span>
                    </td>
                    <td className="loan-title"><Link to={`/books/${l.book_id}`}>{l.title}</Link></td>
                    <td>{l.barcode}</td>
                    <td>
                      <Link to={`/desk/members/${l.member_id}`}>{l.member_name}</Link>
                      <span className="muted"> #{l.member_id}</span>
                    </td>
                    <td>{niceDate(l.checkout_date)}</td>
                    <td>{niceDate(l.due_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={data.page}
            pages={data.pages}
            onChange={p => setSearchParams(p === 1 ? {} : { page: String(p) })}
          />
          <p className="muted small-print">
            Fines for these books are charged by the library when each one is returned.
            Click a member to renew or return their books.
          </p>
        </>
      )}
    </section>
  );
}
