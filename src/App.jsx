// The app's frame: the menu at the top and which page shows for each address.
// Shared file (owned by Person A).
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import BackendStatus from "./components/BackendStatus.jsx";
import Catalog from "./pages/browse/Catalog.jsx";
import BookDetail from "./pages/browse/BookDetail.jsx";
import Dashboard from "./pages/browse/Dashboard.jsx";
import Admin from "./pages/browse/Admin.jsx";
import DeskRoutes from "./pages/desk/DeskRoutes.jsx";

// The menu: one link per screen in section 7 of API_REFERENCE.md.
const browseLinks = [
  { to: "/", label: "Catalog", end: true },
  { to: "/books", label: "Book detail" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/admin", label: "Admin" },
];
const deskLinks = [
  { to: "/desk/members", label: "Members" },
  { to: "/desk/checkout", label: "Checkout" },
  { to: "/desk/return", label: "Return" },
  { to: "/desk/overdue", label: "Overdue" },
  { to: "/desk/fines", label: "Fines" },
  { to: "/desk/reservations", label: "Reservations" },
];

// One section of the menu: a header (Browse or Desk) with its screens as
// tabs underneath. The section you're in is highlighted.
function MenuGroup({ title, links, current }) {
  return (
    <div className={`menu-group ${current ? "menu-group-current" : ""}`}>
      <span className="menu-title">{title}</span>
      <div className="menu-tabs">
        {links.map(l => (
          <NavLink key={l.to} to={l.to} end={l.end}>
            {l.label}
          </NavLink>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const inDesk = useLocation().pathname.startsWith("/desk");
  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <NavLink to="/" className="brand">Library</NavLink>
          <nav className="menu">
            <MenuGroup title="Browse" links={browseLinks} current={!inDesk} />
            <MenuGroup title="Desk" links={deskLinks} current={inDesk} />
          </nav>
        </div>
      </header>
      <main className="container">
        <BackendStatus />
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/books" element={<BookDetail />} />
          <Route path="/books/:bookId" element={<BookDetail />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="/desk/*" element={<DeskRoutes />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
