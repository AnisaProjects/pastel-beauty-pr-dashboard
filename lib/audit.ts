import { isIP } from "node:net";
import { db, schema } from "@/lib/db";

const DETAILS_MAX_BYTES = 2_048;
const FIELD_NAME = /^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/;

export type AuditDetails = {
  ids?: Array<string | number>;
  id?: string | number;
  count?: number;
  counts?: Record<string, number>;
  fields?: string[];
  changedFields?: string[];
};

export type AuditInput = {
  userId?: string | null;
  userEmail?: string | null;
  action: string;
  module: string;
  recordId?: string | number | null;
  headers?: Headers;
  details?: AuditDetails;
};

type AuditWriter = (row: typeof schema.auditLog.$inferInsert) => Promise<unknown>;

function sanitizeDetails(details: AuditDetails | undefined): Record<string, unknown> {
  if (!details) return {};
  const safe: Record<string, unknown> = {};
  const validId = (id: unknown): id is string | number =>
    (typeof id === "string" && id.length <= 128) || (typeof id === "number" && Number.isSafeInteger(id));
  if (validId(details.id)) safe.id = details.id;
  if (Array.isArray(details.ids)) safe.ids = details.ids.slice(0, 100).filter(validId);
  if (Number.isSafeInteger(details.count) && (details.count ?? -1) >= 0) safe.count = details.count;
  if (details.counts && typeof details.counts === "object") {
    const counts = Object.fromEntries(Object.entries(details.counts).slice(0, 30).filter(([key, value]) => FIELD_NAME.test(key) && Number.isSafeInteger(value) && value >= 0));
    if (Object.keys(counts).length) safe.counts = counts;
  }
  for (const key of ["fields", "changedFields"] as const) {
    const value = details[key];
    if (Array.isArray(value)) safe[key] = [...new Set(value.filter((field) => typeof field === "string" && FIELD_NAME.test(field)))].slice(0, 50);
  }
  let serialized = JSON.stringify(safe);
  while (Buffer.byteLength(serialized, "utf8") > DETAILS_MAX_BYTES) {
    if (Array.isArray(safe.ids) && safe.ids.length) safe.ids.pop();
    else if (Array.isArray(safe.fields) && safe.fields.length) safe.fields.pop();
    else if (Array.isArray(safe.changedFields) && safe.changedFields.length) safe.changedFields.pop();
    else if (safe.counts && Object.keys(safe.counts as object).length) delete (safe.counts as Record<string, number>)[Object.keys(safe.counts as object).at(-1)!];
    else { delete safe.id; delete safe.count; break; }
    serialized = JSON.stringify(safe);
  }
  return safe;
}

function requestIp(headers?: Headers): string | null {
  if (!headers) return null;
  // Forwarded headers can be client supplied; this value is informational only.
  const candidate = headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim()
    || headers.get("x-real-ip")?.trim()
    || "";
  return candidate.length <= 45 && isIP(candidate) ? candidate : null;
}

async function insertAudit(row: typeof schema.auditLog.$inferInsert): Promise<unknown> {
  return db.insert(schema.auditLog).values(row);
}

/** Writes an audit event without allowing logging failures to affect the caller. */
export async function logAudit(input: AuditInput, writer: AuditWriter = insertAudit): Promise<void> {
  try {
    await writer({
      userId: input.userId ?? null,
      userEmail: input.userEmail?.slice(0, 320) ?? null,
      action: input.action.slice(0, 100),
      module: input.module.slice(0, 100),
      recordId: input.recordId == null ? null : String(input.recordId).slice(0, 128),
      ip: requestIp(input.headers),
      userAgent: input.headers?.get("user-agent")?.slice(0, 512) ?? null,
      details: sanitizeDetails(input.details),
    });
  } catch (error) {
    try {
      console.error("Audit log write failed", error);
    } catch {
      // Even an unavailable console must not make the caller's action fail.
    }
  }
}
