import type { RoleKey } from "@prisma/client";

/**
 * Central permission catalogue. Every server-side authorization decision goes
 * through these keys — never through scattered role-name comparisons.
 */
export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",
  DASHBOARD_MANAGEMENT: "dashboard.management",

  ASSET_READ: "asset.read",
  ASSET_READ_OWN: "asset.read.own",
  ASSET_READ_WING: "asset.read.wing",
  ASSET_CREATE: "asset.create",
  ASSET_UPDATE: "asset.update",
  ASSET_DELETE: "asset.delete",
  ASSET_ASSIGN: "asset.assign",
  ASSET_ACKNOWLEDGE: "asset.acknowledge",
  ASSET_TRANSFER_REQUEST: "asset.transfer.request",
  ASSET_TRANSFER_APPROVE: "asset.transfer.approve",
  ASSET_MAINTENANCE_MANAGE: "asset.maintenance.manage",
  ASSET_DISPOSE: "asset.dispose",

  ORG_READ: "org.read",
  ORG_MANAGE: "org.manage",
  EMPLOYEE_READ_ALL: "employee.read.all",
  EMPLOYEE_READ_WING: "employee.read.wing",
  EMPLOYEE_READ_SELF: "employee.read.self",
  EMPLOYEE_MANAGE: "employee.manage",
  USER_MANAGE: "user.manage",
  ROLE_MANAGE: "role.manage",

  TICKET_READ_ALL: "ticket.read.all",
  TICKET_READ_WING: "ticket.read.wing",
  TICKET_READ_OWN: "ticket.read.own",
  TICKET_READ_ASSIGNED: "ticket.read.assigned",
  TICKET_CREATE: "ticket.create",
  TICKET_CREATE_FOR_OTHERS: "ticket.create.for.others",
  TICKET_ASSIGN: "ticket.assign",
  TICKET_UPDATE: "ticket.update",
  TICKET_COMMENT_PUBLIC: "ticket.comment.public",
  TICKET_COMMENT_INTERNAL: "ticket.comment.internal",
  TICKET_RESOLVE: "ticket.resolve",
  TICKET_CLOSE: "ticket.close",
  TICKET_REOPEN: "ticket.reopen",
  TICKET_PRIORITY_CHANGE: "ticket.priority.change",
  TICKET_HOLD: "ticket.hold",
  TICKET_ESCALATE: "ticket.escalate",
  TICKET_CANCEL: "ticket.cancel",
  TICKET_FEEDBACK: "ticket.feedback",
  TICKET_MANAGE: "ticket.manage",

  CATEGORY_MANAGE: "category.manage",
  REPORT_ASSET: "report.asset",
  REPORT_SERVICE: "report.service",
  REPORT_WING: "report.wing",
  REPORT_EXPORT: "report.export",
  AUDIT_READ: "audit.read",
  SETTINGS_MANAGE: "settings.manage",
  SLA_MANAGE: "sla.manage",
  NOTIFICATION_READ: "notification.read",
  NOTIFICATION_MANAGE: "notification.manage",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS = Object.values(PERMISSIONS);

export const PERMISSION_GROUPS: {
  module: string;
  label: string;
  permissions: { key: PermissionKey; name: string; description: string }[];
}[] = [
  {
    module: "dashboard",
    label: "Dashboards",
    permissions: [
      { key: PERMISSIONS.DASHBOARD_VIEW, name: "View dashboard", description: "Access the operational dashboard" },
      { key: PERMISSIONS.DASHBOARD_MANAGEMENT, name: "View management analytics", description: "Organisation-wide management insights" },
    ],
  },
  {
    module: "assets",
    label: "Asset management",
    permissions: [
      { key: PERMISSIONS.ASSET_READ, name: "View all assets", description: "Read the organisation-wide asset register" },
      { key: PERMISSIONS.ASSET_READ_WING, name: "View wing assets", description: "Read assets within the user's wing" },
      { key: PERMISSIONS.ASSET_READ_OWN, name: "View own assets", description: "Read assets assigned to the user" },
      { key: PERMISSIONS.ASSET_CREATE, name: "Register assets", description: "Create new inventory records" },
      { key: PERMISSIONS.ASSET_UPDATE, name: "Update assets", description: "Edit asset details" },
      { key: PERMISSIONS.ASSET_DELETE, name: "Delete assets", description: "Delete asset records with no history" },
      { key: PERMISSIONS.ASSET_ASSIGN, name: "Assign assets", description: "Assign assets to employees or rooms" },
      { key: PERMISSIONS.ASSET_ACKNOWLEDGE, name: "Acknowledge assignment", description: "Accept or decline a handover" },
      { key: PERMISSIONS.ASSET_TRANSFER_REQUEST, name: "Request transfers", description: "Create asset transfer requests" },
      { key: PERMISSIONS.ASSET_TRANSFER_APPROVE, name: "Approve transfers", description: "Approve or reject transfer requests" },
      { key: PERMISSIONS.ASSET_MAINTENANCE_MANAGE, name: "Manage maintenance", description: "Record maintenance activity" },
      { key: PERMISSIONS.ASSET_DISPOSE, name: "Dispose assets", description: "Retire or dispose of equipment" },
    ],
  },
  {
    module: "organisation",
    label: "Organisation",
    permissions: [
      { key: PERMISSIONS.ORG_READ, name: "View organisation", description: "Read wings, departments and rooms" },
      { key: PERMISSIONS.ORG_MANAGE, name: "Manage organisation", description: "Create and edit organisational units" },
      { key: PERMISSIONS.EMPLOYEE_READ_ALL, name: "View all employees", description: "Read the full employee directory" },
      { key: PERMISSIONS.EMPLOYEE_READ_WING, name: "View wing employees", description: "Read employees in the user's wing" },
      { key: PERMISSIONS.EMPLOYEE_READ_SELF, name: "View own employee record", description: "Read the user's own profile" },
      { key: PERMISSIONS.EMPLOYEE_MANAGE, name: "Manage employees", description: "Create and transfer employee profiles" },
    ],
  },
  {
    module: "tickets",
    label: "Service desk",
    permissions: [
      { key: PERMISSIONS.TICKET_READ_ALL, name: "View all tickets", description: "Read every service ticket" },
      { key: PERMISSIONS.TICKET_READ_WING, name: "View wing tickets", description: "Read tickets raised in the user's wing" },
      { key: PERMISSIONS.TICKET_READ_OWN, name: "View own tickets", description: "Read tickets the user raised" },
      { key: PERMISSIONS.TICKET_READ_ASSIGNED, name: "View assigned tickets", description: "Read tickets assigned to the user" },
      { key: PERMISSIONS.TICKET_CREATE, name: "Submit requests", description: "Create service requisitions" },
      { key: PERMISSIONS.TICKET_CREATE_FOR_OTHERS, name: "Submit on behalf", description: "Raise requests for other employees" },
      { key: PERMISSIONS.TICKET_ASSIGN, name: "Assign tickets", description: "Assign or reassign technicians" },
      { key: PERMISSIONS.TICKET_UPDATE, name: "Update tickets", description: "Update ticket workflow state" },
      { key: PERMISSIONS.TICKET_COMMENT_PUBLIC, name: "Public comments", description: "Comment visible to the requester" },
      { key: PERMISSIONS.TICKET_COMMENT_INTERNAL, name: "Internal notes", description: "Add internal ICT notes" },
      { key: PERMISSIONS.TICKET_RESOLVE, name: "Resolve tickets", description: "Record resolution details" },
      { key: PERMISSIONS.TICKET_CLOSE, name: "Close tickets", description: "Close confirmed tickets" },
      { key: PERMISSIONS.TICKET_REOPEN, name: "Reopen tickets", description: "Reopen unresolved tickets" },
      { key: PERMISSIONS.TICKET_PRIORITY_CHANGE, name: "Change priority", description: "Adjust ticket priority" },
      { key: PERMISSIONS.TICKET_HOLD, name: "Hold tickets", description: "Place tickets on hold" },
      { key: PERMISSIONS.TICKET_ESCALATE, name: "Escalate tickets", description: "Escalate overdue tickets" },
      { key: PERMISSIONS.TICKET_CANCEL, name: "Cancel tickets", description: "Cancel invalid requisitions" },
      { key: PERMISSIONS.TICKET_FEEDBACK, name: "Give feedback", description: "Confirm resolution and rate service" },
      { key: PERMISSIONS.TICKET_MANAGE, name: "Manage service desk", description: "Full service-desk administration" },
    ],
  },
  {
    module: "governance",
    label: "Governance",
    permissions: [
      { key: PERMISSIONS.REPORT_ASSET, name: "Asset reports", description: "View asset reports" },
      { key: PERMISSIONS.REPORT_SERVICE, name: "Service reports", description: "View service performance reports" },
      { key: PERMISSIONS.REPORT_WING, name: "Wing reports", description: "View reports for the user's wing" },
      { key: PERMISSIONS.REPORT_EXPORT, name: "Export reports", description: "Download report data" },
      { key: PERMISSIONS.AUDIT_READ, name: "View audit trail", description: "Search and read audit logs" },
      { key: PERMISSIONS.USER_MANAGE, name: "Manage users", description: "Create and administer user accounts" },
      { key: PERMISSIONS.ROLE_MANAGE, name: "Manage roles", description: "Configure roles and permissions" },
      { key: PERMISSIONS.CATEGORY_MANAGE, name: "Manage categories", description: "Configure asset and ticket categories" },
      { key: PERMISSIONS.SETTINGS_MANAGE, name: "System settings", description: "Change organisation-wide settings" },
      { key: PERMISSIONS.SLA_MANAGE, name: "SLA configuration", description: "Configure service-level targets" },
      { key: PERMISSIONS.NOTIFICATION_READ, name: "Read notifications", description: "Access the notification centre" },
      { key: PERMISSIONS.NOTIFICATION_MANAGE, name: "Notification settings", description: "Manage notification delivery" },
    ],
  },
];

export const ROLE_DEFINITIONS: {
  key: RoleKey;
  name: string;
  description: string;
}[] = [
  {
    key: "SUPER_ADMIN",
    name: "Super Administrator",
    description: "Unrestricted system administration, security and configuration.",
  },
  {
    key: "ICT_ADMIN",
    name: "ICT Administrator",
    description: "Manages the ICT estate, service desk operations and reporting.",
  },
  {
    key: "TECHNICIAN",
    name: "ICT Technician",
    description: "Resolves assigned service tickets and records maintenance.",
  },
  {
    key: "WING_ADMIN",
    name: "Wing Administrator",
    description: "Coordinates ICT needs and tracking within a single wing.",
  },
  {
    key: "EMPLOYEE",
    name: "Employee",
    description: "Raises ICT service requests and manages their own assignments.",
  },
  {
    key: "MANAGEMENT",
    name: "Management / Auditor",
    description: "Read-only oversight of operations, reports and audit trail.",
  },
];

const ICT_ADMIN_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.ASSET_READ,
  PERMISSIONS.ASSET_CREATE,
  PERMISSIONS.ASSET_UPDATE,
  PERMISSIONS.ASSET_ASSIGN,
  PERMISSIONS.ASSET_TRANSFER_REQUEST,
  PERMISSIONS.ASSET_TRANSFER_APPROVE,
  PERMISSIONS.ASSET_MAINTENANCE_MANAGE,
  PERMISSIONS.ASSET_DISPOSE,
  PERMISSIONS.ORG_READ,
  PERMISSIONS.EMPLOYEE_READ_ALL,
  PERMISSIONS.EMPLOYEE_MANAGE,
  PERMISSIONS.TICKET_READ_ALL,
  PERMISSIONS.TICKET_CREATE,
  PERMISSIONS.TICKET_CREATE_FOR_OTHERS,
  PERMISSIONS.TICKET_ASSIGN,
  PERMISSIONS.TICKET_UPDATE,
  PERMISSIONS.TICKET_COMMENT_PUBLIC,
  PERMISSIONS.TICKET_COMMENT_INTERNAL,
  PERMISSIONS.TICKET_RESOLVE,
  PERMISSIONS.TICKET_CLOSE,
  PERMISSIONS.TICKET_REOPEN,
  PERMISSIONS.TICKET_PRIORITY_CHANGE,
  PERMISSIONS.TICKET_HOLD,
  PERMISSIONS.TICKET_ESCALATE,
  PERMISSIONS.TICKET_CANCEL,
  PERMISSIONS.TICKET_FEEDBACK,
  PERMISSIONS.TICKET_MANAGE,
  PERMISSIONS.CATEGORY_MANAGE,
  PERMISSIONS.REPORT_ASSET,
  PERMISSIONS.REPORT_SERVICE,
  PERMISSIONS.REPORT_EXPORT,
  PERMISSIONS.NOTIFICATION_READ,
  PERMISSIONS.NOTIFICATION_MANAGE,
];

export const ROLE_PERMISSIONS: Record<RoleKey, PermissionKey[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  ICT_ADMIN: ICT_ADMIN_PERMISSIONS,
  TECHNICIAN: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ASSET_READ,
    PERMISSIONS.TICKET_READ_ASSIGNED,
    PERMISSIONS.TICKET_UPDATE,
    PERMISSIONS.TICKET_COMMENT_PUBLIC,
    PERMISSIONS.TICKET_COMMENT_INTERNAL,
    PERMISSIONS.TICKET_RESOLVE,
    PERMISSIONS.TICKET_HOLD,
    PERMISSIONS.ASSET_MAINTENANCE_MANAGE,
    PERMISSIONS.EMPLOYEE_READ_SELF,
    PERMISSIONS.NOTIFICATION_READ,
  ],
  WING_ADMIN: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ASSET_READ_WING,
    PERMISSIONS.ASSET_ACKNOWLEDGE,
    PERMISSIONS.ASSET_TRANSFER_REQUEST,
    PERMISSIONS.EMPLOYEE_READ_WING,
    PERMISSIONS.EMPLOYEE_READ_SELF,
    PERMISSIONS.ORG_READ,
    PERMISSIONS.TICKET_READ_WING,
    PERMISSIONS.TICKET_READ_OWN,
    PERMISSIONS.TICKET_CREATE,
    PERMISSIONS.TICKET_CREATE_FOR_OTHERS,
    PERMISSIONS.TICKET_COMMENT_PUBLIC,
    PERMISSIONS.TICKET_FEEDBACK,
    PERMISSIONS.REPORT_ASSET,
    PERMISSIONS.REPORT_SERVICE,
    PERMISSIONS.REPORT_WING,
    PERMISSIONS.REPORT_EXPORT,
    PERMISSIONS.NOTIFICATION_READ,
  ],
  EMPLOYEE: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ASSET_READ_OWN,
    PERMISSIONS.ASSET_ACKNOWLEDGE,
    PERMISSIONS.EMPLOYEE_READ_SELF,
    PERMISSIONS.TICKET_READ_OWN,
    PERMISSIONS.TICKET_CREATE,
    PERMISSIONS.TICKET_COMMENT_PUBLIC,
    PERMISSIONS.TICKET_REOPEN,
    PERMISSIONS.TICKET_FEEDBACK,
    PERMISSIONS.NOTIFICATION_READ,
  ],
  MANAGEMENT: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_MANAGEMENT,
    PERMISSIONS.ASSET_READ,
    PERMISSIONS.ORG_READ,
    PERMISSIONS.EMPLOYEE_READ_ALL,
    PERMISSIONS.TICKET_READ_ALL,
    PERMISSIONS.REPORT_ASSET,
    PERMISSIONS.REPORT_SERVICE,
    PERMISSIONS.REPORT_EXPORT,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.NOTIFICATION_READ,
  ],
};

export const ROLE_LABELS: Record<RoleKey, string> = {
  SUPER_ADMIN: "Super Administrator",
  ICT_ADMIN: "ICT Administrator",
  TECHNICIAN: "ICT Technician",
  WING_ADMIN: "Wing Administrator",
  EMPLOYEE: "Employee",
  MANAGEMENT: "Management / Auditor",
};

export const ROLE_BADGE_STYLES: Record<RoleKey, string> = {
  SUPER_ADMIN: "bg-slate-900 text-white border-slate-900",
  ICT_ADMIN: "bg-blue-50 text-blue-700 border-blue-200",
  TECHNICIAN: "bg-teal-50 text-teal-700 border-teal-200",
  WING_ADMIN: "bg-amber-50 text-amber-700 border-amber-200",
  EMPLOYEE: "bg-neutral-100 text-neutral-700 border-neutral-200",
  MANAGEMENT: "bg-violet-50 text-violet-700 border-violet-200",
};

export function hasPermission(
  permissions: ReadonlySet<string> | readonly string[] | undefined,
  permission: PermissionKey | PermissionKey[],
): boolean {
  if (!permissions) return false;
  const set = permissions instanceof Set ? permissions : new Set(permissions);
  if (Array.isArray(permission)) return permission.some((p) => set.has(p));
  return set.has(permission);
}

export function permissionsForRoles(roles: readonly RoleKey[]): Set<string> {
  const result = new Set<string>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) result.add(permission);
  }
  return result;
}

/** Landing route after login, by primary role. */
export function homeForRoles(roles: readonly RoleKey[]): string {
  if (roles.includes("TECHNICIAN") && !roles.some((r) => ["ICT_ADMIN", "SUPER_ADMIN"].includes(r))) {
    return "/workspace";
  }
  return "/dashboard";
}
