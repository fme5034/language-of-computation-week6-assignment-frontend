// A simple admin page for a short list that isn't paged (categories,
// publishers, staff): a table, a filter box, and add / edit / delete forms.
// Each page only describes its fields and columns; see AdminCategories.jsx.
import { useCallback, useEffect, useState } from "react";
import { api } from "../../../api.js";
import { changedFields, filledFields, toForm } from "./adminParts.js";

export default function SimpleAdmin({
  title,        // "Categories"
  singular,     // "category"
  endpoint,     // "/categories"
  idKey,        // "category_id"
  nameOf,       // record => text to show in messages
  fields,       // [{ name, label, type?: "text"|"textarea"|"email"|"date"|"url"|"select"|"checkbox", options?, required?, default?, hint? }]
                // A "checkbox" field holds "true" or "false" (give it default: "false").
  columns,      // [{ label, render: record => content }]
  canDelete,    // optional: record => true if the Delete button should show
  deleteNote,   // optional: text under the list explaining when delete is possible
}) {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [editing, setEditing] = useState(null); // null, "new", or the record being edited

  const load = useCallback(() => {
    return api(endpoint)
      .then(list => { setItems(list); setError(null); })
      .catch(e => setError(e.message));
  }, [endpoint]);

  useEffect(() => { load(); }, [load]);

  function saved(message) {
    setEditing(null);
    setNotice(message);
    load();
  }

  async function remove(record) {
    if (!window.confirm(`Delete the ${singular} "${nameOf(record)}"?`)) return;
    setNotice(null);
    setError(null);
    try {
      await api(`${endpoint}/${record[idKey]}`, { method: "DELETE" });
      saved(`Deleted ${nameOf(record)}.`);
    } catch (e) {
      setError(e.message);
    }
  }

  // The filter box only narrows the list already on screen (the lists are short).
  const words = filter.trim().toLowerCase();
  const shown = (items ?? []).filter(r =>
    words === "" || Object.values(r).some(v => typeof v === "string" && v.toLowerCase().includes(words)),
  );

  return (
    <div>
      <div className="admin-head">
        <h2>{title}</h2>
        <button type="button" onClick={() => { setNotice(null); setEditing("new"); }}>+ Add {singular}</button>
      </div>

      {editing && (
        <RecordForm
          key={editing === "new" ? "new" : editing[idKey]}
          record={editing === "new" ? null : editing}
          singular={singular}
          endpoint={endpoint}
          idKey={idKey}
          nameOf={nameOf}
          fields={fields}
          onSaved={saved}
          onCancel={() => setEditing(null)}
        />
      )}

      <div className="field admin-search">
        <label htmlFor={`${singular}-filter`}>Filter</label>
        <input
          id={`${singular}-filter`}
          type="search"
          className="wide"
          placeholder={`Type to narrow the list of ${title.toLowerCase()}`}
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
      </div>

      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!items && !error && <p className="muted">Loading...</p>}

      {items && (
        <>
          <p className="muted">
            {words ? `${shown.length} of ${items.length}` : items.length} {items.length === 1 ? singular : title.toLowerCase()}
          </p>
          {shown.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {columns.map(c => <th key={c.label}>{c.label}</th>)}
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(r => (
                    <tr key={r[idKey]}>
                      {columns.map(c => <td key={c.label}>{c.render(r)}</td>)}
                      <td className="row-actions">
                        <button
                          type="button"
                          className="secondary small"
                          onClick={() => { setNotice(null); setEditing(r); window.scrollTo(0, 0); }}
                        >
                          Edit
                        </button>
                        {canDelete?.(r) && (
                          <button type="button" className="secondary small" onClick={() => remove(r)}>Delete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {deleteNote && <p className="muted small-print">{deleteNote}</p>}
        </>
      )}
    </div>
  );
}

function RecordForm({ record, singular, endpoint, idKey, nameOf, fields, onSaved, onCancel }) {
  const names = fields.map(f => f.name);
  const [original] = useState(() => {
    const form = toForm(record, names);
    if (!record) for (const f of fields) if (f.default !== undefined) form[f.name] = f.default;
    return form;
  });
  const [form, setForm] = useState(original);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = name => e => setForm(f => ({ ...f, [name]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError(null);
    try {
      setBusy(true);
      if (record) {
        const body = changedFields(form, toForm(record, names));
        if (Object.keys(body).length === 0) return onCancel();
        const r = await api(`${endpoint}/${record[idKey]}`, { method: "PATCH", body });
        onSaved(`Saved ${nameOf(r)}.`);
      } else {
        const r = await api(endpoint, { method: "POST", body: filledFields(form) });
        onSaved(`Added ${nameOf(r)}.`);
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="card panel" onSubmit={submit}>
      <h3>{record ? `Edit ${nameOf(record)}` : `Add a ${singular}`}</h3>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="form-grid">
        {fields.filter(f => f.type !== "textarea").map((f, i) => (
          <div className="field" key={f.name}>
            <label htmlFor={`f-${f.name}`}>{f.label}{f.required && " *"}</label>
            <Input field={f} value={form[f.name]} onChange={set(f.name)} autoFocus={i === 0} />
            {f.hint && <span className="muted small-print">{f.hint}</span>}
          </div>
        ))}
      </div>
      {fields.filter(f => f.type === "textarea").map(f => (
        <div className="field" key={f.name}>
          <label htmlFor={`f-${f.name}`}>{f.label}{f.required && " *"}</label>
          <textarea id={`f-${f.name}`} className="wide" rows="3" value={form[f.name]} onChange={set(f.name)} />
        </div>
      ))}
      <p className="muted small-print">* needed</p>
      <div className="actions">
        <button type="submit" disabled={busy}>{record ? "Save changes" : `Add ${singular}`}</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Input({ field, value, onChange, autoFocus }) {
  const id = `f-${field.name}`;
  if (field.type === "checkbox") {
    return (
      <input
        id={id}
        type="checkbox"
        style={{ width: "auto", height: 20, alignSelf: "flex-start" }}
        checked={value === "true"}
        onChange={e => onChange({ target: { value: e.target.checked ? "true" : "false" } })}
      />
    );
  }
  if (field.type === "select") {
    return (
      <select id={id} value={value} onChange={onChange}>
        {field.options.map(o => <option key={o}>{o}</option>)}
      </select>
    );
  }
  return (
    <input
      id={id}
      type={field.type ?? "text"}
      value={value}
      onChange={onChange}
      required={field.required}
      autoFocus={autoFocus}
    />
  );
}
