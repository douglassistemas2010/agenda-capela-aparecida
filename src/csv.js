export function csvCell(value) {
  let text = String(value ?? "");
  if (typeof value !== "number" && /^[\s\uFEFF]*[=+@-]/u.test(text) && !/^-\d+(?:[.,]\d+)?$/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}
