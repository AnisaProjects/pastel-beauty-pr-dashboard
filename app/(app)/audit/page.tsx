import Link from "next/link";
import { redirect } from "next/navigation";

import { AUDIT_ACTION_NAMES } from "@/lib/audit-actions";
import { AUDIT_MODULES, AUDIT_PAGE_SIZE, buildAuditFilters, getAuditPage, listAuditUsers } from "@/lib/audit-query";
import { requirePagePermission } from "@/lib/session";

type SearchParams = Record<string, string | string[] | undefined>;

function paramsUrl(filters: ReturnType<typeof buildAuditFilters>, page: number): string {
  const params = new URLSearchParams();
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.user) params.set("user", filters.user);
  if (filters.action) params.set("action", filters.action);
  if (filters.module) params.set("module", filters.module);
  params.set("page", String(page));
  return `/audit?${params.toString()}`;
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requirePagePermission("audit.read");
  if (!user) redirect("/");

  const search = await searchParams;
  const urlParams = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (typeof value === "string") urlParams.set(key, value);
  }
  const filters = buildAuditFilters(urlParams);
  const [result, users] = await Promise.all([getAuditPage(filters), listAuditUsers()]);
  const exportParams = new URLSearchParams(urlParams);
  exportParams.delete("page");

  return (
    <main className="wrap">
      <section className="panel audit-panel">
        <div className="section-head">
          <div><h2>Audit log</h2><p className="note">Administrative activity, newest first.</p></div>
          <a className="btn ghost small" href={`/api/audit/export?${exportParams.toString()}`}>Export CSV</a>
        </div>
        <form className="audit-filters" action="/audit" method="get">
          <label>From<input type="date" name="from" defaultValue={filters.from} /></label>
          <label>To<input type="date" name="to" defaultValue={filters.to} /></label>
          <label>User<select name="user" defaultValue={filters.user}><option value="">All users</option>{users.map((email) => <option key={email} value={email}>{email}</option>)}</select></label>
          <label>Action<select name="action" defaultValue={filters.action}><option value="">All actions</option>{AUDIT_ACTION_NAMES.map((action) => <option key={action} value={action}>{action}</option>)}</select></label>
          <label>Module<select name="module" defaultValue={filters.module}><option value="">All modules</option>{AUDIT_MODULES.map((module) => <option key={module} value={module}>{module}</option>)}</select></label>
          <button className="btn small" type="submit">Filter</button>
          <a className="btn ghost small" href="/audit">Reset</a>
        </form>
        <div className="table-toolbar"><span className="note">{result.total} entries · page {filters.page} of {result.pageCount} · {AUDIT_PAGE_SIZE} per page</span></div>
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Module</th><th>Record</th><th>IP</th><th>More</th></tr></thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.createdAt.toLocaleString()}</td><td>{row.userEmail ?? "—"}</td><td>{row.action}</td><td>{row.module}</td><td>{row.recordId ?? "—"}</td><td>{row.ip ?? "—"}</td>
                  <td><details><summary>Details</summary><div className="audit-detail"><strong>User agent</strong><p>{row.userAgent ?? "—"}</p><strong>Details</strong><pre>{JSON.stringify(row.details, null, 2)}</pre></div></details></td>
                </tr>
              ))}
              {result.rows.length === 0 && <tr><td colSpan={7}>No audit events match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="audit-pagination">
          {filters.page > 1 ? <Link className="btn ghost small" href={paramsUrl(filters, filters.page - 1)}>Previous</Link> : <span />}
          {filters.page < result.pageCount ? <Link className="btn ghost small" href={paramsUrl(filters, filters.page + 1)}>Next</Link> : <span />}
        </div>
      </section>
    </main>
  );
}
