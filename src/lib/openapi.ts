export type ApiDocEntry = {
  method: "GET" | "POST" | "PATCH";
  path: string;
  summary: string;
  auth: "Public" | "Session Cookie";
  permission: string;
  requestSchema?: string;
  responseExample: string;
  errors: string[];
};

export const API_ENDPOINTS: ApiDocEntry[] = [
  {
    method: "GET",
    path: "/api/health",
    summary: "Database & application readiness probe",
    auth: "Public",
    permission: "None",
    responseExample: '{ "success": true, "data": { "status": "ok", "database": "up" } }',
    errors: ["503 DB_UNAVAILABLE"],
  },
  {
    method: "POST",
    path: "/api/auth/login",
    summary: "Authenticate with email and password, sets HTTP-only session cookie",
    auth: "Public",
    permission: "Rate-limited",
    requestSchema: '{ email: string, password: string }',
    responseExample: '{ "success": true, "data": { "id": "...", "email": "...", "roles": ["EMPLOYEE"] } }',
    errors: ["401 INVALID_CREDENTIALS", "423 ACCOUNT_LOCKED", "429 RATE_LIMITED"],
  },
  {
    method: "GET",
    path: "/api/auth/me",
    summary: "Return the authenticated user's profile, roles, permissions and placement",
    auth: "Session Cookie",
    permission: "Authenticated",
    responseExample: '{ "success": true, "data": { "id": "...", "roles": [...], "permissions": [...] } }',
    errors: ["401 UNAUTHENTICATED"],
  },
  {
    method: "POST",
    path: "/api/auth/logout",
    summary: "Revoke the active session token and clear session cookie",
    auth: "Session Cookie",
    permission: "Authenticated",
    responseExample: '{ "success": true, "data": { "loggedOut": true } }',
    errors: ["403 INVALID_ORIGIN"],
  },
  {
    method: "GET",
    path: "/api/search",
    summary: "Permission-scoped global search across assets, tickets, employees and organisation",
    auth: "Session Cookie",
    permission: "Scoped per module",
    requestSchema: "Query: ?q=<search>",
    responseExample: '{ "success": true, "data": { "assets": [], "tickets": [], "employees": [], "organisation": [] } }',
    errors: ["401 UNAUTHENTICATED"],
  },
  {
    method: "GET",
    path: "/api/assets",
    summary: "List ICT assets with pagination, filtering and role-based scope",
    auth: "Session Cookie",
    permission: "asset.read | asset.read.wing | asset.read.own",
    requestSchema: "Query: ?q=&status=&categoryId=&wingId=&page=&pageSize=",
    responseExample: '{ "success": true, "data": [...], "meta": { "total": 36, "page": 1, "pageSize": 20 } }',
    errors: ["401 UNAUTHENTICATED", "403 FORBIDDEN"],
  },
  {
    method: "POST",
    path: "/api/assets",
    summary: "Register a new ICT asset with atomic sequential asset ID generation",
    auth: "Session Cookie",
    permission: "asset.create",
    requestSchema: "{ name, categoryId, brand?, model?, serialNumber?, wingId?, departmentId?, roomId? }",
    responseExample: '{ "success": true, "data": { "id": "...", "assetTag": "ICT-LAP-2026-0001" } }',
    errors: ["403 FORBIDDEN", "422 VALIDATION_ERROR"],
  },
  {
    method: "GET",
    path: "/api/assets/{id}",
    summary: "Retrieve full asset details, assignment history, maintenance and tickets",
    auth: "Session Cookie",
    permission: "asset.read | asset.read.wing | asset.read.own",
    responseExample: '{ "success": true, "data": { "id": "...", "assetTag": "...", "assignments": [...] } }',
    errors: ["404 NOT_FOUND"],
  },
  {
    method: "PATCH",
    path: "/api/assets/{id}",
    summary: "Update asset metadata inside user scope",
    auth: "Session Cookie",
    permission: "asset.update",
    requestSchema: "Partial<AssetInput>",
    responseExample: '{ "success": true, "data": { "id": "...", "updatedAt": "..." } }',
    errors: ["403 FORBIDDEN", "404 NOT_FOUND", "422 VALIDATION_ERROR"],
  },
  {
    method: "POST",
    path: "/api/assets/assignments",
    summary: "Assign an asset to an employee or room with FOR UPDATE row lock",
    auth: "Session Cookie",
    permission: "asset.assign",
    requestSchema: "{ assetId, employeeId?, roomId?, handoverNotes?, conditionAtHandover? }",
    responseExample: '{ "success": true, "data": { "id": "...", "isCurrent": true } }',
    errors: ["403 FORBIDDEN", "422 ASSET_NOT_ASSIGNABLE"],
  },
  {
    method: "POST",
    path: "/api/assets/transfers",
    summary: "Submit an asset transfer request while preventing duplicate pending transfers",
    auth: "Session Cookie",
    permission: "asset.transfer.request",
    requestSchema: "{ assetId, toEmployeeId?, toWingId?, toDepartmentId?, toRoomId?, reason }",
    responseExample: '{ "success": true, "data": { "id": "...", "status": "PENDING" } }',
    errors: ["409 CONFLICT", "422 VALIDATION_ERROR"],
  },
  {
    method: "POST",
    path: "/api/assets/maintenance",
    summary: "Record preventive or corrective maintenance against an asset",
    auth: "Session Cookie",
    permission: "asset.maintenance.manage",
    requestSchema: "{ assetId, type, problemDescription, cost?, partsReplaced?, resolution? }",
    responseExample: '{ "success": true, "data": { "id": "...", "status": "COMPLETED" } }',
    errors: ["403 FORBIDDEN", "404 NOT_FOUND"],
  },
  {
    method: "GET",
    path: "/api/tickets",
    summary: "List service tickets scoped by requester, wing, technician or global view",
    auth: "Session Cookie",
    permission: "ticket.read.all | ticket.read.wing | ticket.read.assigned | ticket.read.own",
    requestSchema: "Query: ?view=&status=&priority=&wingId=&q=&page=",
    responseExample: '{ "success": true, "data": [...], "meta": { "total": 28, "page": 1 } }',
    errors: ["401 UNAUTHENTICATED", "403 FORBIDDEN"],
  },
  {
    method: "POST",
    path: "/api/tickets",
    summary: "Submit a service requisition with atomic ticket number & SLA deadlines",
    auth: "Session Cookie",
    permission: "ticket.create",
    requestSchema: "{ title, description, categoryId, priority?, assetId?, wingId?, departmentId? }",
    responseExample: '{ "success": true, "data": { "id": "...", "ticketNumber": "ICT-REQ-2026-00029" } }',
    errors: ["403 FORBIDDEN", "422 VALIDATION_ERROR"],
  },
  {
    method: "GET",
    path: "/api/tickets/{id}",
    summary: "Get ticket details; internal ICT notes are stripped for non-ICT roles",
    auth: "Session Cookie",
    permission: "Scoped ticket access",
    responseExample: '{ "success": true, "data": { "id": "...", "ticketNumber": "...", "comments": [...] } }',
    errors: ["404 NOT_FOUND"],
  },
  {
    method: "PATCH",
    path: "/api/tickets/{id}",
    summary: "Transition ticket state enforcing valid state machine & resolution rules",
    auth: "Session Cookie",
    permission: "ticket.update | ticket.resolve | ticket.close | ticket.reopen",
    requestSchema: "{ toStatus, note?, resolutionNotes? }",
    responseExample: '{ "success": true, "data": { "id": "...", "status": "RESOLVED" } }',
    errors: ["403 FORBIDDEN", "422 INVALID_TRANSITION | RESOLUTION_REQUIRED"],
  },
  {
    method: "POST",
    path: "/api/tickets/{id}/comments",
    summary: "Post a public comment or internal ICT note",
    auth: "Session Cookie",
    permission: "ticket.comment.public (and ticket.comment.internal for INTERNAL)",
    requestSchema: '{ body: string, visibility: "PUBLIC" | "INTERNAL" }',
    responseExample: '{ "success": true, "data": { "id": "...", "visibility": "PUBLIC" } }',
    errors: ["403 FORBIDDEN", "404 NOT_FOUND"],
  },
  {
    method: "POST",
    path: "/api/tickets/{id}/attachments",
    summary: "Upload a validated attachment (magic-byte checked) to a ticket",
    auth: "Session Cookie",
    permission: "ticket.create | ticket.comment.public | ticket.update",
    requestSchema: "multipart/form-data: file",
    responseExample: '{ "success": true, "data": { "id": "...", "name": "screenshot.png" } }',
    errors: ["403 FORBIDDEN", "422 INVALID_FILE"],
  },
  {
    method: "GET",
    path: "/api/files/{kind}/{id}",
    summary: "Download an asset document or ticket attachment after verifying access",
    auth: "Session Cookie",
    permission: "Asset or Ticket read scope",
    responseExample: "Binary stream with Content-Disposition: attachment",
    errors: ["401 UNAUTHENTICATED", "404 NOT_FOUND"],
  },
  {
    method: "GET",
    path: "/api/reports/export",
    summary: "Export scoped asset or service reports as CSV or Excel XML",
    auth: "Session Cookie",
    permission: "report.export + report.asset | report.service | report.wing",
    requestSchema: "Query: ?domain=assets|service&type=&format=csv|excel",
    responseExample: "Attachment download (.csv or .xls)",
    errors: ["403 FORBIDDEN"],
  },
  {
    method: "GET",
    path: "/api/wings",
    summary: "List configurable organisational wings and counts",
    auth: "Session Cookie",
    permission: "org.read | org.manage",
    responseExample: '{ "success": true, "data": [{ "code": "W01", "name": "Wing 01" }] }',
    errors: ["403 FORBIDDEN"],
  },
  {
    method: "GET",
    path: "/api/employees",
    summary: "List employee directory scoped by global, wing or self permission",
    auth: "Session Cookie",
    permission: "employee.read.all | employee.read.wing | employee.read.self",
    responseExample: '{ "success": true, "data": [...], "meta": { "total": 34 } }',
    errors: ["403 FORBIDDEN"],
  },
  {
    method: "GET",
    path: "/api/audit-logs",
    summary: "Query immutable append-only audit trail",
    auth: "Session Cookie",
    permission: "audit.read",
    responseExample: '{ "success": true, "data": [...], "meta": { "total": 120 } }',
    errors: ["403 FORBIDDEN"],
  },
  {
    method: "GET",
    path: "/api/notifications",
    summary: "Read user notifications and unread counts",
    auth: "Session Cookie",
    permission: "notification.read",
    responseExample: '{ "success": true, "data": [...], "meta": { "unreadCount": 2 } }',
    errors: ["401 UNAUTHENTICATED"],
  },
];

export function buildOpenApiDocument() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const ep of API_ENDPOINTS) {
    const openApiPath = ep.path;
    const method = ep.method.toLowerCase();
    paths[openApiPath] = {
      ...(paths[openApiPath] ?? {}),
      [method]: {
        summary: ep.summary,
        security: ep.auth === "Public" ? [] : [{ sessionCookie: [] }],
        "x-required-permission": ep.permission,
        responses: {
          "200": {
            description: "Standard JSON envelope",
            content: { "application/json": { example: ep.responseExample } },
          },
          "401": { description: "Authentication required" },
          "403": { description: "Insufficient permissions" },
        },
      },
    };
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "ICT-AMS Enterprise API",
      version: "1.0.0",
      description:
        "REST API for the Enterprise ICT Asset & Service Management System across seven administrative wings.",
    },
    servers: [{ url: "/" }],
    components: {
      securitySchemes: {
        sessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "ictams_session",
        },
      },
    },
    paths,
  };
}
