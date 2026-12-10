// Auto-generated from prisma/schema.prisma by scripts/generate-erd.ts
// Do not edit manually; run `npm run erd:generate` after schema changes.

export const GENERATED_ERD_MERMAID = "erDiagram\n  Organisation {\n    String id PK\n    String code UK\n  }\n  Wing {\n    String id PK\n    String organisationId FK\n  }\n  Organisation ||--o{ Wing : \"organisation\"\n  Department {\n    String id PK\n    String wingId FK\n  }\n  Wing ||--o{ Department : \"wing\"\n  Room {\n    String id PK\n    String departmentId FK\n  }\n  Department ||--o{ Room : \"department\"\n  EmployeeProfile {\n    String id PK\n    String userId FK\n    String employeeCode UK\n    String wingId FK\n    String departmentId FK\n    String roomId FK\n  }\n  User ||--o{ EmployeeProfile : \"user\"\n  Wing ||--o{ EmployeeProfile : \"wing\"\n  Department ||--o{ EmployeeProfile : \"department\"\n  Room ||--o{ EmployeeProfile : \"room\"\n  EmployeeTransfer {\n    String id PK\n    String employeeId FK\n  }\n  EmployeeProfile ||--o{ EmployeeTransfer : \"employee\"\n  User {\n    String id PK\n    String email UK\n  }\n  EmployeeProfile ||--o{ User : \"employeeProfile\"\n  NotificationPreference ||--o{ User : \"notificationPreference\"\n  Role {\n    String id PK\n    Enum key UK\n  }\n  Permission {\n    String id PK\n    String key UK\n  }\n  UserRole {\n    String id PK\n    String userId FK\n    String roleId FK\n  }\n  User ||--o{ UserRole : \"user\"\n  Role ||--o{ UserRole : \"role\"\n  RolePermission {\n    String id PK\n    String roleId FK\n    String permissionId FK\n  }\n  Role ||--o{ RolePermission : \"role\"\n  Permission ||--o{ RolePermission : \"permission\"\n  Session {\n    String id PK\n    String userId FK\n    String tokenHash UK\n  }\n  User ||--o{ Session : \"user\"\n  PasswordResetToken {\n    String id PK\n    String userId FK\n    String tokenHash UK\n  }\n  User ||--o{ PasswordResetToken : \"user\"\n  LoginAttempt {\n    String id PK\n    String userId FK\n  }\n  User ||--o{ LoginAttempt : \"user\"\n  AssetCategory {\n    String id PK\n    String code UK\n    String parentId FK\n  }\n  AssetCategory ||--o{ AssetCategory : \"parent\"\n  Asset {\n    String id PK\n    String assetTag UK\n    String categoryId FK\n    String subcategoryId FK\n    String serialNumber UK\n    String wingId FK\n    String departmentId FK\n    String roomId FK\n    String currentAssigneeId FK\n    String createdById FK\n  }\n  AssetCategory ||--o{ Asset : \"category\"\n  AssetCategory ||--o{ Asset : \"subcategory\"\n  Wing ||--o{ Asset : \"wing\"\n  Department ||--o{ Asset : \"department\"\n  Room ||--o{ Asset : \"room\"\n  EmployeeProfile ||--o{ Asset : \"currentAssignee\"\n  User ||--o{ Asset : \"createdBy\"\n  User ||--o{ Asset : \"updatedBy\"\n  AssetAssignment {\n    String id PK\n    String assetId FK\n    String employeeId FK\n    String roomId FK\n    String departmentId FK\n    String wingId FK\n    String assignedById FK\n  }\n  Asset ||--o{ AssetAssignment : \"asset\"\n  EmployeeProfile ||--o{ AssetAssignment : \"employee\"\n  Room ||--o{ AssetAssignment : \"room\"\n  Department ||--o{ AssetAssignment : \"department\"\n  Wing ||--o{ AssetAssignment : \"wing\"\n  User ||--o{ AssetAssignment : \"assignedBy\"\n  AssetTransfer {\n    String id PK\n    String assetId FK\n    String fromEmployeeId FK\n    String toEmployeeId FK\n    String fromRoomId FK\n    String toRoomId FK\n    String fromDepartmentId FK\n    String toDepartmentId FK\n    String fromWingId FK\n    String toWingId FK\n  }\n  Asset ||--o{ AssetTransfer : \"asset\"\n  EmployeeProfile ||--o{ AssetTransfer : \"fromEmployee\"\n  EmployeeProfile ||--o{ AssetTransfer : \"toEmployee\"\n  Room ||--o{ AssetTransfer : \"fromRoom\"\n  Room ||--o{ AssetTransfer : \"toRoom\"\n  Department ||--o{ AssetTransfer : \"fromDepartment\"\n  Department ||--o{ AssetTransfer : \"toDepartment\"\n  Wing ||--o{ AssetTransfer : \"fromWing\"\n  Wing ||--o{ AssetTransfer : \"toWing\"\n  User ||--o{ AssetTransfer : \"requestedBy\"\n  User ||--o{ AssetTransfer : \"approvedBy\"\n  AssetMaintenance {\n    String id PK\n    String assetId FK\n    String technicianId FK\n    String createdById FK\n  }\n  Asset ||--o{ AssetMaintenance : \"asset\"\n  User ||--o{ AssetMaintenance : \"technician\"\n  User ||--o{ AssetMaintenance : \"createdBy\"\n  AssetDocument {\n    String id PK\n    String assetId FK\n    String maintenanceId FK\n    String storageKey UK\n    String uploadedById FK\n  }\n  Asset ||--o{ AssetDocument : \"asset\"\n  AssetMaintenance ||--o{ AssetDocument : \"maintenance\"\n  User ||--o{ AssetDocument : \"uploadedBy\"\n  AssetWarranty {\n    String id PK\n    String assetId FK\n  }\n  Asset ||--o{ AssetWarranty : \"asset\"\n  AssetDisposal {\n    String id PK\n    String assetId FK\n    String approvedById FK\n  }\n  Asset ||--o{ AssetDisposal : \"asset\"\n  User ||--o{ AssetDisposal : \"approvedBy\"\n  ServiceCategory {\n    String id PK\n    String code UK\n  }\n  SLAConfiguration {\n    String id PK\n    Enum priority UK\n  }\n  Holiday {\n    String id PK\n    String organisationId FK\n  }\n  Organisation ||--o{ Holiday : \"organisation\"\n  ServiceTicket {\n    String id PK\n    String ticketNumber UK\n    String categoryId FK\n    String assetId FK\n    String requesterId FK\n    String wingId FK\n    String departmentId FK\n    String roomId FK\n    String assignedToId FK\n    String createdById FK\n  }\n  ServiceCategory ||--o{ ServiceTicket : \"category\"\n  Asset ||--o{ ServiceTicket : \"asset\"\n  User ||--o{ ServiceTicket : \"requester\"\n  User ||--o{ ServiceTicket : \"createdBy\"\n  User ||--o{ ServiceTicket : \"assignedTo\"\n  Wing ||--o{ ServiceTicket : \"wing\"\n  Department ||--o{ ServiceTicket : \"department\"\n  Room ||--o{ ServiceTicket : \"room\"\n  TicketAssignment {\n    String id PK\n    String ticketId FK\n    String technicianId FK\n    String assignedById FK\n  }\n  ServiceTicket ||--o{ TicketAssignment : \"ticket\"\n  User ||--o{ TicketAssignment : \"technician\"\n  User ||--o{ TicketAssignment : \"assignedBy\"\n  TicketComment {\n    String id PK\n    String ticketId FK\n    String authorId FK\n  }\n  ServiceTicket ||--o{ TicketComment : \"ticket\"\n  User ||--o{ TicketComment : \"author\"\n  TicketAttachment {\n    String id PK\n    String ticketId FK\n    String commentId FK\n    String storageKey UK\n    String uploadedById FK\n  }\n  ServiceTicket ||--o{ TicketAttachment : \"ticket\"\n  TicketComment ||--o{ TicketAttachment : \"comment\"\n  User ||--o{ TicketAttachment : \"uploadedBy\"\n  TicketStatusHistory {\n    String id PK\n    String ticketId FK\n    String changedById FK\n  }\n  ServiceTicket ||--o{ TicketStatusHistory : \"ticket\"\n  User ||--o{ TicketStatusHistory : \"changedBy\"\n  TicketPriorityHistory {\n    String id PK\n    String ticketId FK\n    String changedById FK\n  }\n  ServiceTicket ||--o{ TicketPriorityHistory : \"ticket\"\n  User ||--o{ TicketPriorityHistory : \"changedBy\"\n  Notification {\n    String id PK\n    String userId FK\n    String organisationId FK\n  }\n  User ||--o{ Notification : \"user\"\n  Organisation ||--o{ Notification : \"organisation\"\n  NotificationPreference {\n    String id PK\n    String userId FK\n  }\n  User ||--o{ NotificationPreference : \"user\"\n  AuditLog {\n    String id PK\n    String actorId FK\n  }\n  User ||--o{ AuditLog : \"actor\"\n  SystemSetting {\n    String id PK\n    String organisationId FK\n    String key UK\n  }\n  Organisation ||--o{ SystemSetting : \"organisation\"\n  Sequence {\n    String key PK\n  }";

export const GENERATED_SCHEMA_MODELS: {
  name: string;
  tableName: string;
  fieldCount: number;
  relations: string[];
}[] = [
  {
    "name": "Organisation",
    "tableName": "organisations",
    "fieldCount": 12,
    "relations": []
  },
  {
    "name": "Wing",
    "tableName": "wings",
    "fieldCount": 9,
    "relations": [
      "Organisation"
    ]
  },
  {
    "name": "Department",
    "tableName": "departments",
    "fieldCount": 8,
    "relations": [
      "Wing"
    ]
  },
  {
    "name": "Room",
    "tableName": "rooms",
    "fieldCount": 10,
    "relations": [
      "Department"
    ]
  },
  {
    "name": "EmployeeProfile",
    "tableName": "employee_profiles",
    "fieldCount": 12,
    "relations": [
      "User",
      "Wing",
      "Department",
      "Room"
    ]
  },
  {
    "name": "EmployeeTransfer",
    "tableName": "employee_transfers",
    "fieldCount": 18,
    "relations": [
      "EmployeeProfile"
    ]
  },
  {
    "name": "User",
    "tableName": "users",
    "fieldCount": 17,
    "relations": [
      "EmployeeProfile",
      "NotificationPreference"
    ]
  },
  {
    "name": "Role",
    "tableName": "roles",
    "fieldCount": 7,
    "relations": []
  },
  {
    "name": "Permission",
    "tableName": "permissions",
    "fieldCount": 5,
    "relations": []
  },
  {
    "name": "UserRole",
    "tableName": "user_roles",
    "fieldCount": 5,
    "relations": [
      "User",
      "Role"
    ]
  },
  {
    "name": "RolePermission",
    "tableName": "role_permissions",
    "fieldCount": 3,
    "relations": [
      "Role",
      "Permission"
    ]
  },
  {
    "name": "Session",
    "tableName": "sessions",
    "fieldCount": 9,
    "relations": [
      "User"
    ]
  },
  {
    "name": "PasswordResetToken",
    "tableName": "password_reset_tokens",
    "fieldCount": 6,
    "relations": [
      "User"
    ]
  },
  {
    "name": "LoginAttempt",
    "tableName": "login_attempts",
    "fieldCount": 8,
    "relations": [
      "User"
    ]
  },
  {
    "name": "AssetCategory",
    "tableName": "asset_categories",
    "fieldCount": 12,
    "relations": [
      "AssetCategory"
    ]
  },
  {
    "name": "Asset",
    "tableName": "assets",
    "fieldCount": 35,
    "relations": [
      "AssetCategory",
      "Wing",
      "Department",
      "Room",
      "EmployeeProfile",
      "User"
    ]
  },
  {
    "name": "AssetAssignment",
    "tableName": "asset_assignments",
    "fieldCount": 18,
    "relations": [
      "Asset",
      "EmployeeProfile",
      "Room",
      "Department",
      "Wing",
      "User"
    ]
  },
  {
    "name": "AssetTransfer",
    "tableName": "asset_transfers",
    "fieldCount": 21,
    "relations": [
      "Asset",
      "EmployeeProfile",
      "Room",
      "Department",
      "Wing",
      "User"
    ]
  },
  {
    "name": "AssetMaintenance",
    "tableName": "asset_maintenance",
    "fieldCount": 17,
    "relations": [
      "Asset",
      "User"
    ]
  },
  {
    "name": "AssetDocument",
    "tableName": "asset_documents",
    "fieldCount": 10,
    "relations": [
      "Asset",
      "AssetMaintenance",
      "User"
    ]
  },
  {
    "name": "AssetWarranty",
    "tableName": "asset_warranties",
    "fieldCount": 9,
    "relations": [
      "Asset"
    ]
  },
  {
    "name": "AssetDisposal",
    "tableName": "asset_disposals",
    "fieldCount": 9,
    "relations": [
      "Asset",
      "User"
    ]
  },
  {
    "name": "ServiceCategory",
    "tableName": "service_categories",
    "fieldCount": 9,
    "relations": []
  },
  {
    "name": "SLAConfiguration",
    "tableName": "sla_configurations",
    "fieldCount": 7,
    "relations": []
  },
  {
    "name": "Holiday",
    "tableName": "holidays",
    "fieldCount": 7,
    "relations": [
      "Organisation"
    ]
  },
  {
    "name": "ServiceTicket",
    "tableName": "service_tickets",
    "fieldCount": 39,
    "relations": [
      "ServiceCategory",
      "Asset",
      "User",
      "Wing",
      "Department",
      "Room"
    ]
  },
  {
    "name": "TicketAssignment",
    "tableName": "ticket_assignments",
    "fieldCount": 10,
    "relations": [
      "ServiceTicket",
      "User"
    ]
  },
  {
    "name": "TicketComment",
    "tableName": "ticket_comments",
    "fieldCount": 8,
    "relations": [
      "ServiceTicket",
      "User"
    ]
  },
  {
    "name": "TicketAttachment",
    "tableName": "ticket_attachments",
    "fieldCount": 9,
    "relations": [
      "ServiceTicket",
      "TicketComment",
      "User"
    ]
  },
  {
    "name": "TicketStatusHistory",
    "tableName": "ticket_status_history",
    "fieldCount": 7,
    "relations": [
      "ServiceTicket",
      "User"
    ]
  },
  {
    "name": "TicketPriorityHistory",
    "tableName": "ticket_priority_history",
    "fieldCount": 7,
    "relations": [
      "ServiceTicket",
      "User"
    ]
  },
  {
    "name": "Notification",
    "tableName": "notifications",
    "fieldCount": 14,
    "relations": [
      "User",
      "Organisation"
    ]
  },
  {
    "name": "NotificationPreference",
    "tableName": "notification_preferences",
    "fieldCount": 7,
    "relations": [
      "User"
    ]
  },
  {
    "name": "AuditLog",
    "tableName": "audit_logs",
    "fieldCount": 14,
    "relations": [
      "User"
    ]
  },
  {
    "name": "SystemSetting",
    "tableName": "system_settings",
    "fieldCount": 8,
    "relations": [
      "Organisation"
    ]
  },
  {
    "name": "Sequence",
    "tableName": "sequences",
    "fieldCount": 3,
    "relations": []
  }
];
