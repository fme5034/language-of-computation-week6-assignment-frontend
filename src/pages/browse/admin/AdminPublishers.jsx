// Admin: list, add, edit and delete publishers (/publishers endpoints).
import { Link } from "react-router-dom";
import SimpleAdmin from "./SimpleAdmin.jsx";

export default function AdminPublishers() {
  return (
    <SimpleAdmin
      title="Publishers"
      singular="publisher"
      endpoint="/publishers"
      idKey="publisher_id"
      nameOf={p => p.publisher_name}
      fields={[
        { name: "publisher_name", label: "Name", required: true },
        { name: "city", label: "City" },
        { name: "state", label: "State" },
        { name: "country", label: "Country" },
        { name: "website", label: "Website", type: "url", hint: "Starting with https://" },
      ]}
      columns={[
        { label: "Name", render: p => <strong>{p.publisher_name}</strong> },
        { label: "Location", render: p => [p.city, p.state, p.country].filter(Boolean).join(", ") || "—" },
        {
          label: "Website",
          render: p => (p.website ? <a href={p.website} target="_blank" rel="noreferrer">{p.website.replace(/^https?:\/\//, "")}</a> : "—"),
        },
        {
          label: "Books",
          render: p => (p.book_count > 0 ? <Link to={`/?publisher=${p.publisher_id}`}>{p.book_count.toLocaleString()}</Link> : 0),
        },
      ]}
      canDelete={p => p.book_count === 0}
      deleteNote="Delete only appears for publishers with no books."
    />
  );
}
