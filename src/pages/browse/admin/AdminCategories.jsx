// Admin: list, add, edit and delete categories (/categories endpoints).
import { Link } from "react-router-dom";
import SimpleAdmin from "./SimpleAdmin.jsx";

export default function AdminCategories() {
  return (
    <SimpleAdmin
      title="Categories"
      singular="category"
      endpoint="/categories"
      idKey="category_id"
      nameOf={c => c.category_name}
      fields={[
        { name: "category_name", label: "Name", required: true },
        { name: "description", label: "Description", type: "textarea" },
      ]}
      columns={[
        { label: "Name", render: c => <strong>{c.category_name}</strong> },
        { label: "Description", render: c => c.description ?? "—" },
        {
          label: "Books",
          render: c => (c.book_count > 0 ? <Link to={`/?category=${c.category_id}`}>{c.book_count.toLocaleString()}</Link> : 0),
        },
      ]}
      canDelete={c => c.book_count === 0}
      deleteNote="Delete only appears for categories with no books."
    />
  );
}
