// Screen 9 of API_REFERENCE.md section 7: the library's numbers (GET /stats),
// each linking to the screen it's about. All numbers come from the backend.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, money, niceDate } from "../../api.js";
import "./browse.css";

const count = n => Number(n ?? 0).toLocaleString();

// Colour of each status in the breakdowns.
const TONE = {
  Available: "good", Active: "good",
  "On Loan": "warn", Reserved: "warn", Expired: "warn",
  Damaged: "bad", "In Repair": "bad", Lost: "bad", Suspended: "bad",
  Inactive: "",
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [today, setToday] = useState(null);
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(() => {
    Promise.all([api("/stats"), api("/rules")])
      .then(([s, rules]) => {
        setStats(s);
        setToday(rules.today);
        setError(null);
        setUpdatedAt(new Date());
      })
      .catch(e => setError(e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <section>
      <div className="dashboard-head">
        <div>
          <h1>Dashboard</h1>
          {today && <p className="muted">The library's date: {niceDate(today)}</p>}
        </div>
        <button type="button" className="secondary" onClick={load}>Refresh numbers</button>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!stats && !error && <p className="muted">Loading numbers...</p>}

      {stats && (
        <>
          <div className="tiles">
            <Tile to="/" value={count(stats.books)} label="Books in the catalog" sub={`${count(stats.authors)} authors`} />
            <Tile to="/desk/members" value={count(stats.members)} label="Members" sub={`${count(stats.members_by_status?.Active)} active`} />
            <Tile to="/desk/checkout" value={count(stats.open_loans)} label="Loans out" sub="Open the checkout desk" />
            <Tile
              to="/desk/overdue"
              value={count(stats.overdue_loans)}
              label="Overdue loans"
              sub="See the overdue list"
              tone={stats.overdue_loans > 0 ? "bad" : ""}
            />
            <Tile
              to="/desk/overdue?show=long"
              value={count(stats.long_overdue_loans)}
              label="90+ days overdue"
              sub="These block checkout until bought or returned"
              tone={stats.long_overdue_loans > 0 ? "bad" : ""}
            />
            <Tile
              to="/desk/fines"
              value={money(stats.unpaid_fines_total)}
              label="Unpaid fines"
              sub="See who owes what"
              tone={stats.unpaid_fines_total > 0 ? "warn" : ""}
            />
            <Tile
              to="/desk/fines"
              value={money(stats.unpaid_purchases_total)}
              label="Unpaid book purchases"
              sub="Books bought but not yet paid for"
              tone={stats.unpaid_purchases_total > 0 ? "warn" : ""}
            />
            <Tile to="/desk/reservations" value={count(stats.waiting_reservations)} label="Holds waiting" sub="Members in a queue" />
            <Tile
              to="/desk/reservations"
              value={count(stats.ready_for_pickup)}
              label="Ready for pickup"
              sub="On the hold shelf"
            />
          </div>

          <div className="breakdowns">
            <Breakdown
              title="Copies"
              total={stats.copies}
              byStatus={stats.copies_by_status}
              linkFor={status => (status === "Available" ? "/?available=true" : null)}
            />
            <Breakdown
              title="Members"
              total={stats.members}
              byStatus={stats.members_by_status}
              linkFor={() => "/desk/members"}
            />
          </div>

          {updatedAt && <p className="muted small-print">Numbers as of {updatedAt.toLocaleTimeString()}.</p>}
        </>
      )}
    </section>
  );
}

function Tile({ to, value, label, sub, tone = "" }) {
  return (
    <Link to={to} className={`tile card ${tone ? `tile-${tone}` : ""}`}>
      <span className="tile-value">{value}</span>
      <span className="tile-label">{label}</span>
      {sub && <span className="tile-sub">{sub} →</span>}
    </Link>
  );
}

function Breakdown({ title, total, byStatus, linkFor }) {
  const entries = Object.entries(byStatus ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <div className="card breakdown">
      <h2>{title} <span className="muted">({count(total)})</span></h2>
      <table>
        <tbody>
          {entries.map(([status, n]) => {
            const to = linkFor(status);
            const badge = <span className={`badge ${TONE[status] ? `badge-${TONE[status]}` : ""}`}>{status}</span>;
            return (
              <tr key={status}>
                <td>{to ? <Link to={to}>{badge}</Link> : badge}</td>
                <td className="num">{count(n)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
