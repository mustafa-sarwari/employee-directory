"use strict";

// RFC 4180 CSV writer for directory export. Values containing commas,
// quotes or newlines are quoted, embedded quotes are doubled, and cells
// starting with =, +, - or @ are prefixed so spreadsheets cannot treat
// exported names as formulas.
const COLUMNS = ["name", "role", "department", "email", "createdAt"];

function escapeCell(value) {
  let cell = value === undefined || value === null ? "" : String(value);
  if (/^[=+\-@]/.test(cell)) cell = "'" + cell;
  if (/[",\n\r]/.test(cell)) cell = '"' + cell.replace(/"/g, '""') + '"';
  return cell;
}

function employeesToCsv(employees) {
  const lines = [COLUMNS.join(",")];
  for (const employee of employees)
    lines.push(COLUMNS.map((column) => escapeCell(employee[column])).join(","));
  return lines.join("\r\n") + "\r\n";
}

module.exports = { employeesToCsv, escapeCell, COLUMNS };
