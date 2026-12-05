// Admin: list, add and edit staff (/staff endpoints). Staff are never deleted:
// when someone leaves, set their status to Inactive.
import { niceDate } from "../../../api.js";
import SimpleAdmin from "./SimpleAdmin.jsx";

export default function AdminStaff() {
  return (
    <SimpleAdmin
      title="Staff"
      singular="staff member"
      endpoint="/staff"
      idKey="staff_id"
      nameOf={s => `${s.first_name} ${s.last_name}`}
      fields={[
        { name: "first_name", label: "First name", required: true },
        { name: "last_name", label: "Last name", required: true },
        { name: "job_title", label: "Job title" },
        { name: "email", label: "Email", type: "email" },
        { name: "hire_date", label: "Hire date", type: "date" },
        { name: "staff_status", label: "Status", type: "select", options: ["Active", "Inactive"], default: "Active" },
        {
          name: "is_supervisor",
          label: "Supervisor",
          type: "checkbox",
          default: "false",
          hint: "Supervisors may waive or change fees (with a reason).",
        },
      ]}
      columns={[
        { label: "Name", render: s => <strong>{s.first_name} {s.last_name}</strong> },
        { label: "Job title", render: s => s.job_title ?? "—" },
        {
          // Only supervisors may waive or change fees (the backend checks it).
          label: "Supervisor",
          render: s => (s.is_supervisor ? <span className="badge badge-good">Supervisor</span> : "—"),
        },
        { label: "Email", render: s => s.email ?? "—" },
        { label: "Hired", render: s => niceDate(s.hire_date) ?? "—" },
        {
          label: "Status",
          render: s => <span className={`badge ${s.staff_status === "Active" ? "badge-good" : "badge-bad"}`}>{s.staff_status}</span>,
        },
      ]}
      deleteNote="Staff are never deleted. When someone leaves, click Edit and set their status to Inactive."
    />
  );
}
