const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { employeesToCsv, escapeCell } = require("./csv.cjs");
const { buildServer } = require("./index.cjs");

test("CSV export escapes commas, quotes, newlines and formulas", () => {
  assert.equal(escapeCell("plain"), "plain");
  assert.equal(escapeCell("Doe, Jane"), '"Doe, Jane"');
  assert.equal(escapeCell('Say "hi"'), '"Say ""hi"""');
  assert.equal(escapeCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  const csv = employeesToCsv([
    {
      name: "Doe, Jane",
      role: "Manager",
      department: "Ops",
      email: "jane@example.org",
      createdAt: "2026-12-14T00:00:00.000Z",
    },
  ]);
  assert.equal(
    csv,
    "name,role,department,email,createdAt\r\n" +
      '"Doe, Jane",Manager,Ops,jane@example.org,2026-12-14T00:00:00.000Z\r\n',
  );
});

test("GET /api/employees/export.csv requires sign-in and scopes to the account", async () => {
  const server = buildServer({ database: ":memory:" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  let cookie = "";
  const call = (route, method = "GET", body) =>
    fetch(url + route, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  try {
    assert.equal((await call("/api/employees/export.csv")).status, 401);
    const signup = await call("/api/auth/register", "POST", {
      name: "Owner",
      email: "csv-owner@example.org",
      password: "correct horse battery staple",
    });
    assert.equal(signup.status, 201);
    cookie = signup.headers.get("set-cookie").split(";")[0];
    await call("/api/employees", "POST", {
      name: "Doe, Jane",
      role: "Manager",
      department: "Ops",
      email: "jane@example.org",
    });
    const response = await call("/api/employees/export.csv");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/csv/);
    assert.match(
      response.headers.get("content-disposition"),
      /employees\.csv/,
    );
    const csv = await response.text();
    assert.match(csv, /^name,role,department,email,createdAt\r\n/);
    assert.match(csv, /"Doe, Jane",Manager,Ops,jane@example\.org/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
