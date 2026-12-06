import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import type { Permission } from "@/lib/permissions";
import type { UserRole } from "@/lib/types";
import { roleHasPermission } from "@/lib/permissions";

export type SessionUser = { id: string; role: UserRole; name: string | null; email: string | null };
type AuthorizedUser = Omit<SessionUser, "role"> & { role: string };

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  const u = session?.user as { id?: string; role?: string; name?: string | null; email?: string | null } | undefined;
  if (!u?.id) return null;
  return {
    id: u.id,
    role: u.role === "admin" ? "admin" : "team_member",
    name: u.name ?? null,
    email: u.email ?? null,
  };
}

export class UnauthorizedError extends Error {}
export class ForbiddenError extends Error {}

export type CurrentUserRecord = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
};

export type CurrentUserLookup = (userId: string) => Promise<CurrentUserRecord | null>;

async function findCurrentUser(userId: string): Promise<CurrentUserRecord | null> {
  const [current] = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.users.role, isActive: schema.users.isActive })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  return current ?? null;
}

export async function getCurrentUser(userId: string, lookup: CurrentUserLookup = findCurrentUser): Promise<AuthorizedUser> {
  const current = await lookup(userId);
  if (!current || !current.isActive) throw new UnauthorizedError("Account is missing or inactive.");
  return {
    id: current.id,
    name: current.name,
    email: current.email,
    role: current.role === "member" ? "team_member" : current.role,
  };
}

export async function requireCurrentUserPermission(
  userId: string,
  permission: Permission,
  lookup: CurrentUserLookup = findCurrentUser,
): Promise<AuthorizedUser> {
  const user = await getCurrentUser(userId, lookup);
  if (!roleHasPermission(user.role, permission)) throw new ForbiddenError("Permission denied.");
  return user;
}

export async function requireUser(): Promise<AuthorizedUser> {
  const user = await getSessionUser();
  if (!user) throw new UnauthorizedError("Not signed in.");
  return getCurrentUser(user.id);
}

export async function requirePermission(permission: Permission): Promise<AuthorizedUser> {
  const user = await getSessionUser();
  if (!user) throw new UnauthorizedError("Not signed in.");
  return requireCurrentUserPermission(user.id, permission);
}

export async function requirePagePermission(permission: Permission): Promise<AuthorizedUser | null> {
  let user: AuthorizedUser | null = null;
  let failure: "signed_out" | "forbidden" | null = null;
  let unexpectedError: unknown;

  try {
    user = await requirePermission(permission);
  } catch (error) {
    if (error instanceof UnauthorizedError) failure = "signed_out";
    else if (error instanceof ForbiddenError) failure = "forbidden";
    else unexpectedError = error;
  }

  if (unexpectedError) throw unexpectedError;
  if (failure === "signed_out") redirect("/login");
  if (failure === "forbidden") return null;
  return user;
}

export function authorizationErrorResponse(error: unknown): NextResponse | null {
  if (error instanceof UnauthorizedError) return NextResponse.json({ error: error.message }, { status: 401 });
  if (error instanceof ForbiddenError) return NextResponse.json({ error: error.message }, { status: 403 });
  return null;
}

export async function requireUserId(): Promise<string> {
  return (await requireUser()).id;
}

export async function requireAdminUserId(): Promise<string> {
  return (await requirePermission("users.manage")).id;
}
