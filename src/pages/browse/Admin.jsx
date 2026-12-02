// Screen 10 of API_REFERENCE.md section 7: admin pages for authors, books,
// categories, publishers and staff. Each tab is its own file in ./admin/.
import { Navigate, NavLink, Route, Routes } from "react-router-dom";
import AdminAuthors from "./admin/AdminAuthors.jsx";
import AdminBooks from "./admin/AdminBooks.jsx";
import AdminCategories from "./admin/AdminCategories.jsx";
import AdminPublishers from "./admin/AdminPublishers.jsx";
import "./browse.css";

const TABS = [
  { path: "authors", label: "Authors", element: <AdminAuthors /> },
  { path: "books", label: "Books", element: <AdminBooks /> },
  { path: "categories", label: "Categories", element: <AdminCategories /> },
  { path: "publishers", label: "Publishers", element: <AdminPublishers /> },
  { path: "staff", label: "Staff", element: <ComingSoon what="Staff" /> },
];

export default function Admin() {
  return (
    <section>
      <h1>Admin</h1>
      <nav className="tabs" aria-label="Admin pages">
        {TABS.map(t => <NavLink key={t.path} to={`/admin/${t.path}`}>{t.label}</NavLink>)}
      </nav>
      <Routes>
        <Route index element={<Navigate to="authors" replace />} />
        {TABS.map(t => <Route key={t.path} path={t.path} element={t.element} />)}
        <Route path="*" element={<p>Page not found.</p>} />
      </Routes>
    </section>
  );
}

function ComingSoon({ what }) {
  return (
    <>
      <h2>{what}</h2>
      <p className="muted">Coming soon</p>
    </>
  );
}
