import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { hasPermission, PERMISSIONS, type PermissionKey } from "@/lib/permissions";
import { getSessionUser, type SessionUser } from "./session";

export class AuthorizationError extends Error {
  status = 403;
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/** Page guard: returns the user or redirects to login. */
export async function requireUser(nextPath?: string, options?: { allowTemporaryPassword?: boolean }): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    const params = new URLSearchParams({ session: "expired" });
    if (nextPath) params.set("next", nextPath);
    redirect(`/login?${params.toString()}`);
  }
  if (user.mustChangePassword && !options?.allowTemporaryPassword) redirect("/profile");
  return user;
}

/** Page guard: requires at least one of the given permissions. */
export async function requirePermission(
  permission: PermissionKey | PermissionKey[],
  nextPath?: string,
): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!hasPermission(user.permissions, permission)) redirect("/forbidden");
  return user;
}

/** Server-action / API guard: throws AuthorizationError when denied. */
export async function requireUserOrThrow(options?: { allowTemporaryPassword?: boolean }): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    const error = new AuthorizationError("Authentication required.");
    error.status = 401;
    throw error;
  }
  if (user.mustChangePassword && !options?.allowTemporaryPassword) {
    throw new AuthorizationError("Change your temporary password to continue.");
  }
  return user;
}

export function assertPermission(user: SessionUser, permission: PermissionKey | PermissionKey[]): void {
  if (!hasPermission(user.permissions, permission)) throw new AuthorizationError();
}

export async function requirePermissionOrThrow(
  permission: PermissionKey | PermissionKey[],
): Promise<SessionUser> {
  const user = await requireUserOrThrow();
  assertPermission(user, permission);
  return user;
}

export function primaryRole(user: SessionUser) {
  const order = ["SUPER_ADMIN", "ICT_ADMIN", "WING_ADMIN", "TECHNICIAN", "MANAGEMENT", "EMPLOYEE"] as const;
  return order.find((role) => user.roles.includes(role)) ?? "EMPLOYEE";
}

const NONE = "__no_access__";

/** Asset visibility scope, translated into a Prisma filter. */
export function assetScopeWhere(user: SessionUser): Prisma.AssetWhereInput {
  const scopes: Prisma.AssetWhereInput[] = [];
  if (hasPermission(user.permissions, PERMISSIONS.ASSET_READ)) return {};
  if (hasPermission(user.permissions, PERMISSIONS.ASSET_READ_WING) && user.employee) {
    scopes.push({ wingId: user.employee.wingId });
  }
  if (hasPermission(user.permissions, PERMISSIONS.ASSET_READ_OWN) && user.employee) {
    scopes.push({ currentAssigneeId: user.employee.id });
  }
  return scopes.length ? { OR: scopes } : { id: NONE };
}

/** Ticket visibility scope. */
export function ticketScopeWhere(user: SessionUser): Prisma.ServiceTicketWhereInput {
  const scopes: Prisma.ServiceTicketWhereInput[] = [];
  if (hasPermission(user.permissions, PERMISSIONS.TICKET_READ_ALL)) return {};
  if (hasPermission(user.permissions, PERMISSIONS.TICKET_READ_WING) && user.employee) {
    scopes.push({ wingId: user.employee.wingId });
  }
  if (hasPermission(user.permissions, PERMISSIONS.TICKET_READ_OWN)) {
    scopes.push({ requesterId: user.id });
    scopes.push({ createdById: user.id });
  }
  if (hasPermission(user.permissions, PERMISSIONS.TICKET_READ_ASSIGNED)) {
    scopes.push({ assignedToId: user.id });
    scopes.push({ assignments: { some: { technicianId: user.id, isActive: true } } });
  }
  return scopes.length ? { OR: scopes } : { id: NONE };
}

/** Employee directory scope. */
export function employeeScopeWhere(user: SessionUser): Prisma.EmployeeProfileWhereInput {
  if (hasPermission(user.permissions, PERMISSIONS.EMPLOYEE_READ_ALL)) return {};
  if (hasPermission(user.permissions, PERMISSIONS.EMPLOYEE_READ_WING) && user.employee) {
    return { wingId: user.employee.wingId };
  }
  if (hasPermission(user.permissions, PERMISSIONS.EMPLOYEE_READ_SELF) && user.employee) {
    return { id: user.employee.id };
  }
  return { id: NONE };
}

export async function canAccessAsset(user: SessionUser, assetId: string): Promise<boolean> {
  const { prisma } = await import("@/lib/prisma");
  const count = await prisma.asset.count({ where: { AND: [{ id: assetId }, assetScopeWhere(user)] } });
  return count > 0;
}

export async function canAccessTicket(user: SessionUser, ticketId: string): Promise<boolean> {
  const { prisma } = await import("@/lib/prisma");
  const count = await prisma.serviceTicket.count({
    where: { AND: [{ id: ticketId }, ticketScopeWhere(user)] },
  });
  return count > 0;
}
