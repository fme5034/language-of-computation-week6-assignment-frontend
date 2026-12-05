// Screen 8 of API_REFERENCE.md section 7: reservations and the hold shelf.
// - Hold shelf: GET /reservations?status=Ready for Pickup (barcode, member, last pickup day).
// - Queue:      GET /reservations?status=Waiting (who is waiting for which book, and their place in line).
// - Button:     Expire old holds → POST /reservations/expire.
// Who gets a copy next, and when a hold runs out, is decided by the backend.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, niceDate } from "../../api.js";
import { Notice, Pager, useApi } from "./deskParts.jsx";
import "./desk.css";

const QUEUE_PAGE_SIZE = 25;

export default function Reservations() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queuePage = Number(searchParams.get("page")) || 1;

  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const shelf = useApi("/reservations", { status: "Ready for Pickup", page_size: 100 }, reloadKey);
  const queue = useApi("/reservations", { status: "Waiting", page: queuePage, page_size: QUEUE_PAGE_SIZE }, reloadKey);
  const { data: rules } = useApi("/rules", null);

  async function act(doIt, describe) {
    setBusy(true);
    setNotice(null);
    try {
      setNotice(describe(await doIt()));
    } catch (e) {
      setNotice({ type: "error", text: e.message });
    }
    setBusy(false);
    setReloadKey(k => k + 1);
  }

  function cancel(r) {
    if (!window.confirm(`Cancel ${r.member_name}'s reservation for "${r.title}"?`)) return;
    act(
      () => api(`/reservations/${r.reservation_id}/cancel`, { method: "POST" }),
      () => ({
        type: "success",
        text: r.reservation_status === "Ready for Pickup"
          ? `Cancelled ${r.member_name}'s hold on "${r.title}". Take copy ${r.held_copy_barcode} off the hold shelf: it goes to the next person waiting, or back on the shelf (check the hold shelf list below).`
          : `Cancelled ${r.member_name}'s place in line for "${r.title}".`,
      }),
    );
  }

  function expireOld() {
    act(
      () => api("/reservations/expire", { method: "POST" }),
      res => res.expired === 0
        ? { type: "success", text: "No holds were past their pickup day. Nothing to expire." }
        : {
            type: "warning",
            text: `${res.expired} hold${res.expired === 1 ? "" : "s"} expired: ${res.reservations
              .map(r => `${r.title} (${r.held_copy_barcode ?? "copy"}, ${r.member_name})`)
              .join("; ")}. Take ${res.expired === 1 ? "that copy" : "those copies"} off the hold shelf; each goes to the next person waiting or back on the shelf.`,
          },
    );
  }

  return (
    <section>
      <div className="desk-head">
        <div>
          <h1>Reservations and hold shelf</h1>
          {rules && (
            <p className="muted">
              The library's date: {niceDate(rules.today)}. Holds wait {rules.hold_pickup_days} days for pickup.
            </p>
          )}
        </div>
        <button type="button" className="secondary" onClick={expireOld} disabled={busy}>
          Expire old holds
        </button>
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      {/* ---------- Hold shelf ---------- */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h2>On the hold shelf {shelf.data && <span className="muted">({shelf.data.total})</span>}</h2>
        <p className="muted">Copies set aside for one member. Only that member can check them out.</p>
        {shelf.error && !shelf.data && <div className="alert alert-error" role="alert">{shelf.error}</div>}
        {!shelf.data && !shelf.error && <p className="muted">Loading the hold shelf...</p>}
        {shelf.data && shelf.data.total === 0 && <p className="muted">The hold shelf is empty.</p>}
        {shelf.data && shelf.data.total > 0 && (
          <div className={`desk-table-wrap ${shelf.loading ? "is-loading" : ""}`}>
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Barcode</th>
                  <th>Book</th>
                  <th>Held for</th>
                  <th>Set aside</th>
                  <th>Last pickup day</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shelf.data.items.map(r => {
                  const pastDue = rules && r.expiration_date && r.expiration_date < rules.today;
                  return (
                    <tr key={r.reservation_id}>
                      <td><strong>{r.held_copy_barcode}</strong></td>
                      <td className="loan-title"><Link to={`/books/${r.book_id}`}>{r.title}</Link></td>
                      <td>
                        <Link to={`/desk/members/${r.member_id}?tab=reservations`}>{r.member_name}</Link>
                        <span className="muted"> #{r.member_id}</span>
                      </td>
                      <td>{niceDate(r.notification_date) || "—"}</td>
                      <td>
                        {niceDate(r.expiration_date)}
                        {pastDue && <> <span className="badge badge-bad">Past pickup day</span></>}
                      </td>
                      <td>
                        <div className="row-actions">
                          <Link className="button small" to={`/desk/checkout?member=${r.member_id}`}>Check out</Link>
                          <button type="button" className="secondary small" onClick={() => cancel(r)} disabled={busy}>Cancel</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ---------- Queue ---------- */}
      <div className="card">
        <h2>Waiting in line {queue.data && <span className="muted">({queue.data.total})</span>}</h2>
        <p className="muted">Members waiting for a copy to come back. When one is returned, it goes to number 1.</p>
        {queue.error && !queue.data && <div className="alert alert-error" role="alert">{queue.error}</div>}
        {!queue.data && !queue.error && <p className="muted">Loading the queue...</p>}
        {queue.data && queue.data.total === 0 && <p className="muted">Nobody is waiting.</p>}
        {queue.data && queue.data.total > 0 && (
          <>
            <div className={`desk-table-wrap ${queue.loading ? "is-loading" : ""}`}>
              <table className="desk-table">
                <thead>
                  <tr>
                    <th>Book</th>
                    <th>Member</th>
                    <th className="num">Place in line</th>
                    <th>Reserved on</th>
                    <th className="num">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.data.items.map(r => (
                    <tr key={r.reservation_id}>
                      <td className="loan-title"><Link to={`/books/${r.book_id}`}>{r.title}</Link></td>
                      <td>
                        <Link to={`/desk/members/${r.member_id}?tab=reservations`}>{r.member_name}</Link>
                        <span className="muted"> #{r.member_id}</span>
                      </td>
                      <td className="num">
                        <span className={`badge ${r.queue_position === 1 ? "badge-good" : ""}`}>
                          {r.queue_position === 1 ? "Next in line" : `Number ${r.queue_position}`}
                        </span>
                      </td>
                      <td>{niceDate(r.reservation_date)}</td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="secondary small" onClick={() => cancel(r)} disabled={busy}>Cancel</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              page={queue.data.page}
              pages={queue.data.pages}
              onChange={p => setSearchParams(p === 1 ? {} : { page: String(p) })}
            />
          </>
        )}
      </div>
    </section>
  );
}
