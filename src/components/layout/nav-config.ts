import {
  LayoutDashboard,
  Boxes,
  ArrowLeftRight,
  Wrench,
  Tags,
  TicketCheck,
  PlusCircle,
  MonitorCog,
  Building2,
  Users,
  Landmark,
  DoorOpen,
  ChartNoAxesCombined,
  ChartSpline,
  ScrollText,
  UserCog,
  ShieldCheck,
  Settings2,
  BookOpen,
  Bell,
  FileBarChart,
  type LucideIcon,
} from "lucide-react";
import { PERMISSIONS, type PermissionKey } from "@/lib/permissions";

export type NavItem = {
  href: string;
  key: string;
  icon: LucideIcon;
  permissions?: PermissionKey[];
  exact?: boolean;
};

export type NavSection = {
  key: string;
  items: NavItem[];
};

export const NAV_SECTIONS: NavSection[] = [
  {
    key: "operations",
    items: [
      { href: "/dashboard", key: "dashboard", icon: LayoutDashboard, permissions: [PERMISSIONS.DASHBOARD_VIEW], exact: true },
      { href: "/workspace", key: "workspace", icon: Wrench, permissions: [PERMISSIONS.TICKET_READ_ASSIGNED] },
      { href: "/tickets", key: "allTickets", icon: TicketCheck, permissions: [PERMISSIONS.TICKET_READ_OWN, PERMISSIONS.TICKET_READ_ALL, PERMISSIONS.TICKET_READ_WING, PERMISSIONS.TICKET_READ_ASSIGNED] },
      { href: "/tickets/new", key: "newRequest", icon: PlusCircle, permissions: [PERMISSIONS.TICKET_CREATE] },
    ],
  },
  {
    key: "assetManagement",
    items: [
      { href: "/assets", key: "assets", icon: Boxes, permissions: [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING, PERMISSIONS.ASSET_READ_OWN] },
      { href: "/assets/transfers", key: "transfers", icon: ArrowLeftRight, permissions: [PERMISSIONS.ASSET_TRANSFER_REQUEST, PERMISSIONS.ASSET_TRANSFER_APPROVE] },
      { href: "/assets/maintenance", key: "maintenance", icon: MonitorCog, permissions: [PERMISSIONS.ASSET_MAINTENANCE_MANAGE, PERMISSIONS.ASSET_READ] },
      { href: "/assets/categories", key: "categories", icon: Tags, permissions: [PERMISSIONS.CATEGORY_MANAGE] },
    ],
  },
  {
    key: "organisation",
    items: [
      { href: "/organisation/wings", key: "wings", icon: Landmark, permissions: [PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE] },
      { href: "/organisation/departments", key: "departments", icon: Building2, permissions: [PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE] },
      { href: "/organisation/rooms", key: "rooms", icon: DoorOpen, permissions: [PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE] },
      { href: "/employees", key: "employees", icon: Users, permissions: [PERMISSIONS.EMPLOYEE_READ_ALL, PERMISSIONS.EMPLOYEE_READ_WING, PERMISSIONS.EMPLOYEE_READ_SELF] },
    ],
  },
  {
    key: "insights",
    items: [
      { href: "/reports/assets", key: "assetReports", icon: ChartNoAxesCombined, permissions: [PERMISSIONS.REPORT_ASSET, PERMISSIONS.REPORT_WING] },
      { href: "/reports/service", key: "serviceReports", icon: ChartSpline, permissions: [PERMISSIONS.REPORT_SERVICE, PERMISSIONS.REPORT_WING] },
      { href: "/reports", key: "reports", icon: FileBarChart, permissions: [PERMISSIONS.REPORT_EXPORT, PERMISSIONS.REPORT_ASSET, PERMISSIONS.REPORT_SERVICE, PERMISSIONS.REPORT_WING] },
      { href: "/audit-logs", key: "auditLogs", icon: ScrollText, permissions: [PERMISSIONS.AUDIT_READ] },
    ],
  },
  {
    key: "administration",
    items: [
      { href: "/users", key: "users", icon: UserCog, permissions: [PERMISSIONS.USER_MANAGE] },
      { href: "/roles", key: "roles", icon: ShieldCheck, permissions: [PERMISSIONS.ROLE_MANAGE] },
      { href: "/settings", key: "settings", icon: Settings2, permissions: [PERMISSIONS.SETTINGS_MANAGE] },
      { href: "/notifications", key: "notifications", icon: Bell, permissions: [PERMISSIONS.NOTIFICATION_READ] },
      { href: "/docs", key: "documentation", icon: BookOpen },
    ],
  },
];

export const ROUTE_LABELS: Record<string, string> = {
  dashboard: "nav.dashboard",
  workspace: "nav.workspace",
  tickets: "nav.tickets",
  new: "nav.newRequest",
  assets: "nav.assets",
  transfers: "nav.transfers",
  maintenance: "nav.maintenance",
  categories: "nav.categories",
  organisation: "nav.organisation",
  wings: "nav.wings",
  departments: "nav.departments",
  rooms: "nav.rooms",
  employees: "nav.employees",
  reports: "nav.reports",
  service: "nav.serviceReports",
  "audit-logs": "nav.auditLogs",
  users: "nav.users",
  roles: "nav.roles",
  settings: "nav.settings",
  notifications: "nav.notifications",
  docs: "nav.documentation",
  profile: "nav.profile",
};
