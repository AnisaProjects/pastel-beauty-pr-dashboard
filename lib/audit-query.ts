import { and, count, desc, eq, gte, isNotNull, lt, type SQL } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { AUDIT_ACTION_NAMES } from "@/lib/audit-actions";

export const AUDIT_MODULES = ["account", "audit", "auth", "pr", "product_price", "report", "user"] as const;
export const AUDIT_PAGE_SIZE = 50;
export const AUDIT_EXPORT_MAX_ROWS = 5_000;

export type AuditFilters = {
  from: string;
  to: string;
  user: string;
  action: string;
  module: string;
  page: number;
};

function dateParam(value: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? "" : value;
}

export function buildAuditFilters(params: URLSearchParams): AuditFilters {
  const requestedAction = params.get("action") ?? "";
  const requestedModule = params.get("module") ?? "";
  const requestedPage = Number(params.get("page") ?? 1);
  return {
    from: dateParam(params.get("from")),
    to: dateParam(params.get("to")),
    user: (params.get("user") ?? "").slice(0, 320),
    action: AUDIT_ACTION_NAMES.includes(requestedAction as (typeof AUDIT_ACTION_NAMES)[number]) ? requestedAction : "",
    module: AUDIT_MODULES.includes(requestedModule as (typeof AUDIT_MODULES)[number]) ? requestedModule : "",
    page: Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 1_000_000) : 1,
  };
}

export function buildAuditWhere(filters: AuditFilters): SQL | undefined {
  const conditions: SQL[] = [];
  if (filters.from) conditions.push(gte(schema.auditLog.createdAt, new Date(`${filters.from}T00:00:00.000Z`)));
  if (filters.to) {
    const end = new Date(`${filters.to}T00:00:00.000Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    conditions.push(lt(schema.auditLog.createdAt, end));
  }
  if (filters.user) conditions.push(eq(schema.auditLog.userEmail, filters.user));
  if (filters.action) conditions.push(eq(schema.auditLog.action, filters.action));
  if (filters.module) conditions.push(eq(schema.auditLog.module, filters.module));
  return conditions.length ? and(...conditions) : undefined;
}

export async function listAuditUsers(): Promise<string[]> {
  const rows = await db.selectDistinct({ userEmail: schema.auditLog.userEmail }).from(schema.auditLog).where(isNotNull(schema.auditLog.userEmail)).orderBy(schema.auditLog.userEmail);
  return rows.map((row) => row.userEmail).filter((email): email is string => !!email);
}

export async function getAuditPage(filters: AuditFilters) {
  const where = buildAuditWhere(filters);
  const [rows, totals] = await Promise.all([
    db.select().from(schema.auditLog).where(where).orderBy(desc(schema.auditLog.createdAt), desc(schema.auditLog.id)).limit(AUDIT_PAGE_SIZE).offset((filters.page - 1) * AUDIT_PAGE_SIZE),
    db.select({ total: count() }).from(schema.auditLog).where(where),
  ]);
  const total = totals[0]?.total ?? 0;
  return { rows, total, pageCount: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)) };
}

export async function getAuditExportRows(filters: AuditFilters) {
  return db.select().from(schema.auditLog).where(buildAuditWhere(filters))
    .orderBy(desc(schema.auditLog.createdAt), desc(schema.auditLog.id)).limit(AUDIT_EXPORT_MAX_ROWS);
}
