// "Find a patron": one search box shown at the top of every desk tab
// (DeskRoutes.jsx puts it there). Type a name, email, phone or member number;
// GET /members?q=... lists the matches. Choosing one opens the page that fits
// the tab you are on: Checkout starts a checkout for them, Fines and
// Reservations open that tab of their account, the rest open their account.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { StatusBadge, useApi } from "./deskParts.jsx";

// Where a chosen patron goes, by the desk page you are on.
function pageFor(memberId, pathname, search) {
  if (pathname.startsWith("/desk/checkout")) return `/desk/checkout?member=${memberId}`;
  if (pathname.startsWith("/desk/fines")) return `/desk/members/${memberId}?tab=fines`;
  if (pathname.startsWith("/desk/reservations")) return `/desk/members/${memberId}?tab=reservations`;
  if (pathname.startsWith("/desk/overdue")) return `/desk/members/${memberId}`;
  // On a member's own page, stay on the same tab for the new member.
  if (/^\/desk\/members\/\d+/.test(pathname)) {
    const tab = new URLSearchParams(search).get("tab");
    return `/desk/members/${memberId}${tab ? `?tab=${tab}` : ""}`;
  }
  return `/desk/members/${memberId}`;
}

export default function PatronSearch() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  const { data, error, loading } = useApi(query ? "/members" : null, { q: query, page_size: 8 });

  // Search as the user types, after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  // Close the list when clicking anywhere else.
  useEffect(() => {
    function outside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);

  function choose(memberId) {
    setText("");
    setQuery("");
    setOpen(false);
    navigate(pageFor(memberId, pathname, search));
  }

  function submit(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    // A plain number is a member number: go straight to that member.
    if (/^\d+$/.test(t)) choose(t);
    else if (query === t && data?.items?.length === 1) choose(data.items[0].member_id);
    else { setQuery(t); setOpen(true); }
  }

  const where = pathname.startsWith("/desk/checkout") ? "start a checkout"
    : pathname.startsWith("/desk/fines") ? "see their fines"
    : pathname.startsWith("/desk/reservations") ? "see their reservations"
    : "open their account";

  const showList = open && query && (data || error);

  return (
    <div className="patron-search" ref={boxRef}>
      <form onSubmit={submit} role="search" className="patron-search-form">
        <label htmlFor="patron-search">Find a patron</label>
        <input
          id="patron-search"
          type="search"
          placeholder="Name, email, phone or member number"
          value={text}
          onChange={e => { setText(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}
          autoComplete="off"
        />
        <button type="submit" className="secondary">Find</button>
      </form>

      {showList && (
        <div className={`patron-search-results card ${loading ? "is-loading" : ""}`}>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {data && data.total === 0 && <p className="muted">No patrons match "{query}".</p>}
          {data && data.items.length > 0 && (
            <>
              <p className="muted small-note">Click a patron to {where}.</p>
              <ul>
                {data.items.map(m => (
                  <li key={m.member_id}>
                    <button type="button" className="patron-result" onClick={() => choose(m.member_id)}>
                      <span className="patron-name">{m.last_name}, {m.first_name}</span>
                      <span className="muted"> #{m.member_id}</span>
                      <span className="patron-contact muted">{[m.email, m.phone].filter(Boolean).join(" · ")}</span>
                      <StatusBadge status={m.member_status} />
                    </button>
                  </li>
                ))}
              </ul>
              {data.total > data.items.length && (
                <p className="muted small-note">
                  Showing {data.items.length} of {data.total}. Type more of the name to narrow it down.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
