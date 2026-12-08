import { z } from "zod";
import {
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  COMMENT_VISIBILITIES,
  LOCALES,
  MAINTENANCE_TYPES,
  PRIORITIES,
  TICKET_STATUSES,
  TRANSFER_STATUSES,
} from "@/lib/constants";

const emptyToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);

export const optionalString = (max = 500) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

export const requiredString = (label: string, min = 2, max = 500) =>
  z.string({ error: `${label} is required.` }).trim().min(min, `${label} must be at least ${min} characters.`).max(max);

export const optionalEmail = z.preprocess(
  emptyToUndefined,
  z.string().trim().email("Enter a valid email address.").max(254).optional(),
);

export const optionalDate = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date.")
    .optional(),
);

export const optionalNumber = (min = 0, max = 1_000_000_000) =>
  z.preprocess((value) => {
    const v = emptyToUndefined(value);
    return v === undefined ? undefined : Number(v);
  }, z.number().min(min).max(max).optional());

export const optionalBoolean = z.preprocess(
  (value) => value === true || value === "true" || value === "on" || value === "1",
  z.boolean(),
);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: optionalString(150),
  sort: optionalString(50),
  dir: z.enum(["asc", "desc"]).optional(),
});

// ---------------------------------------------------------------- auth

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").max(200),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20, "Invalid reset token."),
    password: z.string().min(10, "Password must be at least 10 characters.").max(200),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    password: z.string().min(10, "Password must be at least 10 characters.").max(200),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const updateProfileSchema = z.object({
  name: requiredString("Name", 2, 120),
  phone: optionalString(30),
  locale: z.enum(LOCALES),
  timezone: z.string().trim().min(1).max(60),
});

export const notificationPreferenceSchema = z.object({
  inAppEnabled: optionalBoolean,
  emailEnabled: optionalBoolean,
});

// ---------------------------------------------------------------- organisation

export const wingSchema = z.object({
  name: requiredString("Wing name", 2, 100),
  code: requiredString("Wing code", 1, 20).regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers and dashes only."),
  description: optionalString(500),
  isActive: optionalBoolean,
  sortOrder: optionalNumber(0, 999),
});

export const departmentSchema = z.object({
  wingId: requiredString("Wing", 1, 40),
  name: requiredString("Department name", 2, 100),
  code: requiredString("Department code", 1, 20).regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers and dashes only."),
  description: optionalString(500),
  isActive: optionalBoolean,
});

export const roomSchema = z.object({
  departmentId: requiredString("Department", 1, 40),
  name: requiredString("Room name", 1, 100),
  number: requiredString("Room number", 1, 30),
  floor: optionalString(30),
  building: optionalString(100),
  capacity: optionalNumber(1, 500),
  isActive: optionalBoolean,
});

export const employeeSchema = z.object({
  name: requiredString("Full name", 2, 120),
  email: z.string().trim().email("Enter a valid email address."),
  password: optionalString(200),
  phone: optionalString(30),
  employeeCode: requiredString("Employee ID", 1, 30),
  wingId: requiredString("Wing", 1, 40),
  departmentId: requiredString("Department", 1, 40),
  roomId: optionalString(40),
  jobTitle: optionalString(120),
  joinDate: optionalDate,
  roleKeys: z.preprocess(
    (value) => {
      if (value === undefined || value === null || value === "") return ["EMPLOYEE"];
      return Array.isArray(value) ? value : [value];
    },
    z.array(z.enum(["SUPER_ADMIN", "ICT_ADMIN", "TECHNICIAN", "WING_ADMIN", "EMPLOYEE", "MANAGEMENT"])).min(1),
  ),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"]).default("ACTIVE"),
});

export const employeeTransferSchema = z.object({
  employeeId: requiredString("Employee", 1, 40),
  toWingId: requiredString("Destination wing", 1, 40),
  toDepartmentId: requiredString("Destination department", 1, 40),
  toRoomId: optionalString(40),
  reason: requiredString("Transfer reason", 5, 500),
  effectiveDate: optionalDate,
});

// ---------------------------------------------------------------- assets

export const assetCategorySchema = z.object({
  name: requiredString("Category name", 2, 100),
  code: requiredString("Category code", 2, 30).regex(/^[A-Za-z0-9_]+$/, "Use letters, numbers and underscores."),
  prefix: requiredString("Asset prefix", 1, 8).regex(/^[A-Za-z0-9]+$/, "Use letters and numbers only."),
  description: optionalString(500),
  parentId: optionalString(40),
  isActive: optionalBoolean,
  sortOrder: optionalNumber(0, 999),
});

export const assetSchema = z.object({
  name: requiredString("Asset name", 2, 150),
  categoryId: requiredString("Category", 1, 40),
  subcategoryId: optionalString(40),
  brand: optionalString(80),
  model: optionalString(80),
  serialNumber: optionalString(120),
  manufacturer: optionalString(120),
  purchaseDate: optionalDate,
  purchasePrice: optionalNumber(0, 10_000_000_000),
  currency: z.string().trim().length(3).default("BDT"),
  warrantyStart: optionalDate,
  warrantyEnd: optionalDate,
  supplier: optionalString(150),
  invoiceNumber: optionalString(80),
  condition: z.enum(ASSET_CONDITIONS).default("GOOD"),
  status: z.enum(ASSET_STATUSES).default("AVAILABLE"),
  wingId: optionalString(40),
  departmentId: optionalString(40),
  roomId: optionalString(40),
  currentAssigneeId: optionalString(40),
  ipAddress: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(45).refine((v) => !v || /^[0-9a-fA-F:.]+$/.test(v), "Enter a valid IP address.").optional(),
  ),
  macAddress: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(20)
      .refine((v) => !v || /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/.test(v), "Enter a valid MAC address.")
      .optional(),
  ),
  specifications: optionalString(5000),
  description: optionalString(2000),
  customFields: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export const assetAssignmentSchema = z.object({
  employeeId: optionalString(40),
  roomId: optionalString(40),
  departmentId: optionalString(40),
  wingId: optionalString(40),
  handoverNotes: optionalString(1000),
  conditionAtHandover: z.enum(ASSET_CONDITIONS).optional(),
});

export const assetTransferSchema = z.object({
  toEmployeeId: optionalString(40),
  toRoomId: optionalString(40),
  toDepartmentId: optionalString(40),
  toWingId: optionalString(40),
  reason: requiredString("Transfer reason", 5, 1000),
  notes: optionalString(1000),
});

export const transferDecisionSchema = z.object({
  decision: z.enum(TRANSFER_STATUSES),
  rejectionReason: optionalString(500),
});

export const maintenanceSchema = z.object({
  type: z.enum(MAINTENANCE_TYPES),
  problemDescription: requiredString("Problem description", 5, 2000),
  maintenanceDate: optionalDate,
  technicianId: optionalString(40),
  serviceProvider: optionalString(150),
  cost: optionalNumber(0, 100_000_000),
  partsReplaced: optionalString(1000),
  workPerformed: optionalString(3000),
  downtimeHours: optionalNumber(0, 10000),
  resolution: optionalString(2000),
  nextMaintenanceDate: optionalDate,
  status: z.enum(["OPEN", "COMPLETED", "CANCELLED"]).default("COMPLETED"),
});

export const disposalSchema = z.object({
  reason: requiredString("Disposal reason", 5, 1000),
  method: optionalString(100),
  proceeds: optionalNumber(0, 100_000_000),
  disposedAt: optionalDate,
  notes: optionalString(1000),
});

export const assetStatusSchema = z.object({
  status: z.enum(ASSET_STATUSES),
  reason: optionalString(500),
  expectedReturn: optionalDate,
});

// ---------------------------------------------------------------- tickets

export const ticketCreateSchema = z.object({
  title: requiredString("Request title", 5, 180),
  description: requiredString("Problem description", 10, 5000),
  categoryId: requiredString("Service category", 1, 40),
  assetId: optionalString(40),
  priority: z.enum(PRIORITIES).default("NORMAL"),
  wingId: optionalString(40),
  departmentId: optionalString(40),
  roomId: optionalString(40),
  contactPhone: optionalString(30),
  contactEmail: optionalEmail,
  preferredVisitAt: optionalDate,
  requesterId: optionalString(40),
});

export const ticketPrioritySchema = z.object({
  priority: z.enum(PRIORITIES),
  reason: requiredString("Priority change reason", 3, 500),
});

export const ticketAssignSchema = z.object({
  technicianId: requiredString("Technician", 1, 40),
  notes: optionalString(1000),
  dueAt: optionalDate,
});

export const ticketStatusSchema = z.object({
  toStatus: z.enum(TICKET_STATUSES),
  note: optionalString(2000),
  resolutionNotes: optionalString(5000),
  resolutionCategory: optionalString(100),
  holdReason: optionalString(500),
});

export const ticketCommentSchema = z.object({
  body: z.string().trim().min(1, "Write a comment.").max(5000, "Comment is too long."),
  visibility: z.enum(COMMENT_VISIBILITIES).default("PUBLIC"),
});

export const ticketFeedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: optionalString(1000),
  confirmed: z.coerce.boolean(),
});

export const ticketReopenSchema = z.object({
  reason: requiredString("Reason for reopening", 5, 2000),
});

export const ticketEscalateSchema = z.object({
  note: requiredString("Escalation note", 5, 1000),
});

// ---------------------------------------------------------------- settings & users

export const userCreateSchema = z.object({
  name: requiredString("Name", 2, 120),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(10, "Temporary password must be at least 10 characters.").max(200),
  roleKeys: z.preprocess(
    (value) => (Array.isArray(value) ? value : value ? [value] : []),
    z.array(z.enum(["SUPER_ADMIN", "ICT_ADMIN", "TECHNICIAN", "WING_ADMIN", "EMPLOYEE", "MANAGEMENT"])).min(1),
  ),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"]).default("ACTIVE"),
});

export const userUpdateSchema = z.object({
  name: requiredString("Name", 2, 120),
  email: z.string().trim().email("Enter a valid email address."),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"]),
  roleKeys: z.preprocess(
    (value) => (Array.isArray(value) ? value : value ? [value] : []),
    z.array(z.enum(["SUPER_ADMIN", "ICT_ADMIN", "TECHNICIAN", "WING_ADMIN", "EMPLOYEE", "MANAGEMENT"])).min(1),
  ),
});

export const rolePermissionsSchema = z.object({
  roleKey: z.enum(["SUPER_ADMIN", "ICT_ADMIN", "TECHNICIAN", "WING_ADMIN", "EMPLOYEE", "MANAGEMENT"]),
  permissions: z.preprocess((value) => (Array.isArray(value) ? value : value ? [value] : []), z.array(z.string())),
});

export const organisationSettingsSchema = z.object({
  name: requiredString("Organisation name", 2, 150),
  legalName: optionalString(200),
  email: optionalEmail,
  phone: optionalString(30),
  address: optionalString(300),
  timezone: requiredString("Timezone", 1, 60),
  defaultLocale: z.enum(LOCALES),
  assetPrefix: requiredString("Asset ID prefix", 1, 10),
  ticketPrefix: requiredString("Ticket prefix", 1, 15),
  workingHoursStart: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM."),
  workingHoursEnd: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM."),
  workingDays: z.preprocess((v) => (Array.isArray(v) ? v.map(Number) : [Number(v)]), z.array(z.number().int().min(0).max(6))),
  maxUploadMb: z.coerce.number().int().min(1).max(100),
  autoCloseDays: z.coerce.number().int().min(1).max(60),
});

export const slaSchema = z.object({
  priority: z.enum(PRIORITIES),
  responseMinutes: z.coerce.number().int().min(1).max(100_000),
  resolutionMinutes: z.coerce.number().int().min(1).max(1_000_000),
  workingHoursOnly: optionalBoolean,
  isActive: optionalBoolean,
});

export const holidaySchema = z.object({
  name: requiredString("Holiday name", 2, 120),
  date: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date."),
  recurring: optionalBoolean,
  description: optionalString(500),
});

export const serviceCategorySchema = z.object({
  name: requiredString("Category name", 2, 100),
  code: requiredString("Category code", 2, 30).regex(/^[A-Za-z0-9_]+$/, "Use letters, numbers and underscores."),
  description: optionalString(500),
  defaultPriority: z.enum(PRIORITIES).default("NORMAL"),
  isActive: optionalBoolean,
  sortOrder: optionalNumber(0, 999),
});

// ---------------------------------------------------------------- exports / filters

export const assetFilterSchema = paginationSchema.extend({
  status: z.enum(ASSET_STATUSES).optional(),
  condition: z.enum(ASSET_CONDITIONS).optional(),
  categoryId: optionalString(40),
  wingId: optionalString(40),
  departmentId: optionalString(40),
  roomId: optionalString(40),
  employeeId: optionalString(40),
  brand: optionalString(80),
  warrantyExpiring: z.coerce.boolean().optional(),
});

export const ticketFilterSchema = paginationSchema.extend({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  categoryId: optionalString(40),
  wingId: optionalString(40),
  departmentId: optionalString(40),
  technicianId: optionalString(40),
  requesterId: optionalString(40),
  view: z.enum(["all", "new", "unassigned", "assigned", "in_progress", "on_hold", "overdue", "resolved", "closed", "reopened"]).optional(),
  from: optionalDate,
  to: optionalDate,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type AssetInput = z.infer<typeof assetSchema>;
export type TicketCreateInput = z.infer<typeof ticketCreateSchema>;
