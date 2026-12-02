// Helpers shared by the admin pages.

// Turn a record from the backend into form text (null becomes "").
export function toForm(record, fields) {
  const form = {};
  for (const f of fields) {
    const v = record?.[f];
    form[f] = v === null || v === undefined ? "" : String(v);
  }
  return form;
}

// For "Add": only the fields that were filled in (the backend fills in the rest).
export function filledFields(form, numberFields = []) {
  const body = {};
  for (const [k, raw] of Object.entries(form)) {
    const v = raw.trim();
    if (v !== "") body[k] = numberFields.includes(k) ? Number(v) : v;
  }
  return body;
}

// For "Edit": only the fields that changed. An emptied field is sent as null (no value).
export function changedFields(form, original, numberFields = []) {
  const body = {};
  for (const [k, raw] of Object.entries(form)) {
    const v = raw.trim();
    if (v === (original[k] ?? "")) continue;
    body[k] = v === "" ? null : numberFields.includes(k) ? Number(v) : v;
  }
  return body;
}
