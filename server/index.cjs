const path = require("node:path");
const { createApp, text, HttpError } = require("./http.cjs");
const { employeesToCsv } = require("./csv.cjs");
function email(value) {
  const result = text(value, "Email", 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
    throw new HttpError(400, "Enter a valid email.");
  return result;
}
function buildServer(options = {}) {
  return createApp({
    workspace: require("./workspace.cjs"),
    spaFallback: true,
    root: path.resolve(__dirname, "../build"),
    database:
      options.database || path.resolve(__dirname, "../.data/demo.sqlite"),
    // Account-scoped CSV export of the signed-in user's directory.
    extraRoute(req, res, url, context) {
      if (url.pathname !== "/api/employees/export.csv" || req.method !== "GET")
        return false;
      const user = context.requireUser();
      const csv = employeesToCsv(context.rowsFor("employees", user.id));
      res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="employees.csv"',
        "Cache-Control": "no-store",
      });
      res.end(csv);
      return true;
    },
    allowedOrigins: [
      "http://localhost:3000",
      "http://localhost:5173",
      "http://127.0.0.1:3000",
      "http://127.0.0.1:5173",
    ],
    resources: {
      employees: {
        writeOnly: false,
        validate: (body) => ({
          name: text(body.name, "Name", 80),
          role: text(body.role, "Role", 80),
          img:
            typeof body.img === "string" &&
            /^(https?:\/\/|\/photo\/)/.test(body.img)
              ? body.img.slice(0, 500)
              : "/photo/img (1).jpg",
        }),
      },
    },
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT || 4000);
  // Loopback by default for local use; hosts such as Render set HOST=0.0.0.0.
  const host = process.env.HOST || "127.0.0.1";
  buildServer().listen(port, host, () =>
    console.log(`Employee Directory listening on ${host}:${port}`),
  );
}
module.exports = { buildServer };
