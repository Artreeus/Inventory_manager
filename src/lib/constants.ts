export const LOCALES = ["en", "bn"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "ictams_locale";
export const LOCALE_LABELS: Record<Locale, string> = { en: "English", bn: "বাংলা" };
export const BANGLA_FONT_STACK = '"Noto Sans Bengali", "Hind Siliguri", "SolaimanLipi", sans-serif';

export const ASSET_STATUSES = [
  "AVAILABLE",
  "ASSIGNED",
  "IN_USE",
  "UNDER_MAINTENANCE",
  "FAULTY",
  "INACTIVE",
  "RETIRED",
  "DISPOSED",
] as const;
export type AssetStatusValue = (typeof ASSET_STATUSES)[number];

export const ASSET_CONDITIONS = ["EXCELLENT", "GOOD", "FAIR", "POOR", "DAMAGED"] as const;
export type AssetConditionValue = (typeof ASSET_CONDITIONS)[number];

export const PRIORITIES = ["LOW", "NORMAL", "HIGH", "CRITICAL"] as const;
export type PriorityValue = (typeof PRIORITIES)[number];

export const TICKET_STATUSES = [
  "NEW",
  "SUBMITTED",
  "UNDER_REVIEW",
  "ASSIGNED",
  "ACCEPTED",
  "IN_PROGRESS",
  "ON_HOLD",
  "RESOLVED",
  "EMPLOYEE_CONFIRMATION",
  "CLOSED",
  "REJECTED",
  "CANCELLED",
  "REOPENED",
] as const;
export type TicketStatusValue = (typeof TICKET_STATUSES)[number];

export const OPEN_TICKET_STATUSES: TicketStatusValue[] = [
  "NEW",
  "SUBMITTED",
  "UNDER_REVIEW",
  "ASSIGNED",
  "ACCEPTED",
  "IN_PROGRESS",
  "ON_HOLD",
  "RESOLVED",
  "EMPLOYEE_CONFIRMATION",
  "REOPENED",
];

export const TERMINAL_TICKET_STATUSES: TicketStatusValue[] = ["CLOSED", "REJECTED", "CANCELLED"];

export const TICKET_STATUS_LABELS: Record<TicketStatusValue, { en: string; bn: string }> = {
  NEW: { en: "New", bn: "নতুন" },
  SUBMITTED: { en: "Submitted", bn: "জমা দেওয়া" },
  UNDER_REVIEW: { en: "Under review", bn: "পর্যালোচনাধীন" },
  ASSIGNED: { en: "Assigned", bn: "নির্ধারিত" },
  ACCEPTED: { en: "Accepted", bn: "গৃহীত" },
  IN_PROGRESS: { en: "In progress", bn: "চলমান" },
  ON_HOLD: { en: "On hold", bn: "স্থগিত" },
  RESOLVED: { en: "Resolved", bn: "সমাধান হয়েছে" },
  EMPLOYEE_CONFIRMATION: { en: "Awaiting confirmation", bn: "নিশ্চিতকরণের অপেক্ষায়" },
  CLOSED: { en: "Closed", bn: "বন্ধ" },
  REJECTED: { en: "Rejected", bn: "প্রত্যাখ্যাত" },
  CANCELLED: { en: "Cancelled", bn: "বাতিল" },
  REOPENED: { en: "Reopened", bn: "পুনরায় খোলা" },
};

export const TICKET_STATUS_STYLES: Record<TicketStatusValue, string> = {
  NEW: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70",
  SUBMITTED: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70",
  UNDER_REVIEW: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  ASSIGNED: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70",
  ACCEPTED: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70",
  IN_PROGRESS: "bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/70",
  ON_HOLD: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70",
  RESOLVED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  EMPLOYEE_CONFIRMATION: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/70",
  CLOSED: "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
  CANCELLED: "bg-neutral-100 text-neutral-500 border-neutral-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
  REOPENED: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70",
};

export const PRIORITY_LABELS: Record<PriorityValue, { en: string; bn: string }> = {
  LOW: { en: "Low", bn: "নিম্ন" },
  NORMAL: { en: "Normal", bn: "স্বাভাবিক" },
  HIGH: { en: "High", bn: "উচ্চ" },
  CRITICAL: { en: "Critical", bn: "জরুরি" },
};

export const PRIORITY_STYLES: Record<PriorityValue, string> = {
  LOW: "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
  NORMAL: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70",
  HIGH: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  CRITICAL: "bg-red-600 text-white border-red-600 dark:bg-red-600 dark:border-red-500",
};

export const ASSET_STATUS_LABELS: Record<AssetStatusValue, { en: string; bn: string }> = {
  AVAILABLE: { en: "Available", bn: "উপলব্ধ" },
  ASSIGNED: { en: "Assigned", bn: "বরাদ্দকৃত" },
  IN_USE: { en: "In use", bn: "ব্যবহারে" },
  UNDER_MAINTENANCE: { en: "Under maintenance", bn: "রক্ষণাবেক্ষণে" },
  FAULTY: { en: "Faulty", bn: "ত্রুটিপূর্ণ" },
  INACTIVE: { en: "Inactive", bn: "নিষ্ক্রিয়" },
  RETIRED: { en: "Retired", bn: "অবসরপ্রাপ্ত" },
  DISPOSED: { en: "Disposed", bn: "বিতাড়িত" },
};

export const ASSET_STATUS_STYLES: Record<AssetStatusValue, string> = {
  AVAILABLE: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  ASSIGNED: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70",
  IN_USE: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70",
  UNDER_MAINTENANCE: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  FAULTY: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
  INACTIVE: "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
  RETIRED: "bg-neutral-100 text-neutral-500 border-neutral-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
  DISPOSED: "bg-neutral-900 text-white border-neutral-900 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-700",
};

export const ASSET_CONDITION_LABELS: Record<AssetConditionValue, { en: string; bn: string }> = {
  EXCELLENT: { en: "Excellent", bn: "চমৎকার" },
  GOOD: { en: "Good", bn: "ভালো" },
  FAIR: { en: "Fair", bn: "মোটামুটি" },
  POOR: { en: "Poor", bn: "দুর্বল" },
  DAMAGED: { en: "Damaged", bn: "ক্ষতিগ্রস্ত" },
};

export const TRANSFER_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED", "COMPLETED"] as const;
export type TransferStatusValue = (typeof TRANSFER_STATUSES)[number];

export const MAINTENANCE_TYPES = ["PREVENTIVE", "CORRECTIVE", "INSPECTION", "UPGRADE", "EMERGENCY"] as const;
export type MaintenanceTypeValue = (typeof MAINTENANCE_TYPES)[number];

export const MAINTENANCE_TYPE_LABELS: Record<MaintenanceTypeValue, { en: string; bn: string }> = {
  PREVENTIVE: { en: "Preventive", bn: "প্রতিরোধমূলক" },
  CORRECTIVE: { en: "Corrective", bn: "সংশোধনমূলক" },
  INSPECTION: { en: "Inspection", bn: "পরিদর্শন" },
  UPGRADE: { en: "Upgrade", bn: "আপগ্রেড" },
  EMERGENCY: { en: "Emergency", bn: "জরুরি" },
};

export const COMMENT_VISIBILITIES = ["PUBLIC", "INTERNAL"] as const;
export type CommentVisibilityValue = (typeof COMMENT_VISIBILITIES)[number];

/** Valid ticket state transitions. Enforced server-side by the workflow service. */
export const TICKET_TRANSITIONS: Record<TicketStatusValue, TicketStatusValue[]> = {
  NEW: ["SUBMITTED", "REJECTED", "CANCELLED"],
  SUBMITTED: ["UNDER_REVIEW", "ASSIGNED", "REJECTED", "CANCELLED"],
  UNDER_REVIEW: ["ASSIGNED", "REJECTED", "CANCELLED", "ON_HOLD"],
  ASSIGNED: ["ACCEPTED", "IN_PROGRESS", "UNDER_REVIEW", "CANCELLED"],
  ACCEPTED: ["IN_PROGRESS", "ON_HOLD", "ASSIGNED"],
  IN_PROGRESS: ["RESOLVED", "ON_HOLD", "UNDER_REVIEW"],
  ON_HOLD: ["IN_PROGRESS", "ASSIGNED", "CANCELLED"],
  RESOLVED: ["EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED"],
  EMPLOYEE_CONFIRMATION: ["CLOSED", "REOPENED"],
  CLOSED: ["REOPENED"],
  REJECTED: ["REOPENED"],
  CANCELLED: [],
  REOPENED: ["UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS", "CANCELLED"],
};

export const TICKET_TRANSITION_PERMISSIONS: Partial<Record<`${TicketStatusValue}->${TicketStatusValue}`, import("./permissions").PermissionKey>> = {
  "NEW->SUBMITTED": "ticket.create",
  "NEW->REJECTED": "ticket.manage",
  "NEW->CANCELLED": "ticket.cancel",
  "SUBMITTED->UNDER_REVIEW": "ticket.update",
  "SUBMITTED->ASSIGNED": "ticket.assign",
  "SUBMITTED->REJECTED": "ticket.manage",
  "SUBMITTED->CANCELLED": "ticket.cancel",
  "UNDER_REVIEW->ASSIGNED": "ticket.assign",
  "UNDER_REVIEW->REJECTED": "ticket.manage",
  "UNDER_REVIEW->CANCELLED": "ticket.cancel",
  "UNDER_REVIEW->ON_HOLD": "ticket.hold",
  "ASSIGNED->ACCEPTED": "ticket.update",
  "ASSIGNED->IN_PROGRESS": "ticket.update",
  "ASSIGNED->UNDER_REVIEW": "ticket.assign",
  "ASSIGNED->CANCELLED": "ticket.cancel",
  "ACCEPTED->IN_PROGRESS": "ticket.update",
  "ACCEPTED->ON_HOLD": "ticket.hold",
  "ACCEPTED->ASSIGNED": "ticket.assign",
  "IN_PROGRESS->RESOLVED": "ticket.resolve",
  "IN_PROGRESS->ON_HOLD": "ticket.hold",
  "IN_PROGRESS->UNDER_REVIEW": "ticket.manage",
  "ON_HOLD->IN_PROGRESS": "ticket.update",
  "ON_HOLD->ASSIGNED": "ticket.assign",
  "ON_HOLD->CANCELLED": "ticket.cancel",
  "RESOLVED->EMPLOYEE_CONFIRMATION": "ticket.resolve",
  "RESOLVED->CLOSED": "ticket.close",
  "RESOLVED->REOPENED": "ticket.reopen",
  "EMPLOYEE_CONFIRMATION->CLOSED": "ticket.close",
  "EMPLOYEE_CONFIRMATION->REOPENED": "ticket.reopen",
  "CLOSED->REOPENED": "ticket.reopen",
  "REJECTED->REOPENED": "ticket.reopen",
  "REOPENED->UNDER_REVIEW": "ticket.update",
  "REOPENED->ASSIGNED": "ticket.assign",
  "REOPENED->IN_PROGRESS": "ticket.update",
  "REOPENED->CANCELLED": "ticket.cancel",
};

export const ASSET_STATUS_TRANSITIONS: Record<AssetStatusValue, AssetStatusValue[]> = {
  AVAILABLE: ["ASSIGNED", "IN_USE", "UNDER_MAINTENANCE", "FAULTY", "INACTIVE", "RETIRED", "DISPOSED"],
  ASSIGNED: ["AVAILABLE", "IN_USE", "UNDER_MAINTENANCE", "FAULTY", "RETIRED"],
  IN_USE: ["ASSIGNED", "AVAILABLE", "UNDER_MAINTENANCE", "FAULTY", "RETIRED"],
  UNDER_MAINTENANCE: ["AVAILABLE", "ASSIGNED", "IN_USE", "FAULTY", "RETIRED"],
  FAULTY: ["UNDER_MAINTENANCE", "AVAILABLE", "RETIRED", "DISPOSED", "INACTIVE"],
  INACTIVE: ["AVAILABLE", "RETIRED", "DISPOSED"],
  RETIRED: ["DISPOSED"],
  DISPOSED: [],
};

export const DEFAULT_ASSET_CATEGORIES = [
  { name: "Desktop Computers", code: "DESKTOP", prefix: "CPU" },
  { name: "Laptop Computers", code: "LAPTOP", prefix: "LAP" },
  { name: "Printers", code: "PRINTER", prefix: "PRN" },
  { name: "Scanners", code: "SCANNER", prefix: "SCN" },
  { name: "Monitors", code: "MONITOR", prefix: "MON" },
  { name: "UPS", code: "UPS", prefix: "UPS" },
  { name: "Routers", code: "ROUTER", prefix: "RTR" },
  { name: "Switches", code: "SWITCH", prefix: "SWT" },
  { name: "Network Equipment", code: "NETWORK", prefix: "NET" },
  { name: "Servers", code: "SERVER", prefix: "SRV" },
  { name: "Projectors", code: "PROJECTOR", prefix: "PRJ" },
  { name: "Photocopiers", code: "PHOTOCOPIER", prefix: "PHC" },
  { name: "Keyboards", code: "KEYBOARD", prefix: "KBD" },
  { name: "Mice", code: "MOUSE", prefix: "MSE" },
  { name: "Storage Devices", code: "STORAGE", prefix: "STR" },
  { name: "Other ICT Equipment", code: "OTHER", prefix: "OTH" },
];

export type KnownManufacturer = {
  name: string;
  focus: string;
};

/** Well-known ICT hardware manufacturers shown in searchable selectors and filters. */
export const WELL_KNOWN_MANUFACTURERS: readonly KnownManufacturer[] = [
  { name: "Dell", focus: "Desktops, Laptops, Monitors, Servers" },
  { name: "HP", focus: "Desktops, Laptops, Printers, Monitors" },
  { name: "HPE", focus: "Enterprise Servers, Storage, Networking" },
  { name: "Lenovo", focus: "ThinkPad, ThinkCentre, Servers, Monitors" },
  { name: "Apple", focus: "MacBook, iMac, Mac Studio, Displays" },
  { name: "Asus", focus: "Desktops, Laptops, Monitors, Networking" },
  { name: "Acer", focus: "Laptops, Desktops, Monitors, Projectors" },
  { name: "Microsoft", focus: "Surface Devices, Accessories" },
  { name: "MSI", focus: "Workstations, Laptops, Monitors" },
  { name: "Samsung", focus: "Monitors, SSDs, Displays, Tablets" },
  { name: "LG", focus: "IPS Monitors, Signage, Displays" },
  { name: "Cisco", focus: "Routers, Switches, Firewalls, Wireless" },
  { name: "TP-Link", focus: "Switches, Routers, Access Points" },
  { name: "D-Link", focus: "Switches, Routers, Network Equipment" },
  { name: "Ubiquiti", focus: "UniFi Access Points, Switches, Gateways" },
  { name: "MikroTik", focus: "Routers, Switches, Wireless Systems" },
  { name: "Juniper Networks", focus: "Enterprise Routers, Switches, Security" },
  { name: "Fortinet", focus: "FortiGate Firewalls, Switches, APs" },
  { name: "Aruba Networks", focus: "Campus Switches, Wireless Access Points" },
  { name: "Netgear", focus: "Business Switches, Routers, NAS" },
  { name: "Huawei", focus: "Enterprise Networking, Servers, Storage" },
  { name: "Canon", focus: "Printers, Scanners, Photocopiers" },
  { name: "Epson", focus: "Printers, Projectors, Scanners" },
  { name: "Brother", focus: "Laser Printers, Scanners, Multifunction" },
  { name: "Ricoh", focus: "Photocopiers, Multifunction Printers" },
  { name: "Xerox", focus: "Photocopiers, Enterprise Printers" },
  { name: "Kyocera", focus: "Printers, Document Copiers" },
  { name: "Konica Minolta", focus: "Multifunction Copiers, Production Print" },
  { name: "Fujitsu", focus: "Document Scanners, Servers, Workstations" },
  { name: "APC", focus: "UPS Systems, Power Distribution, Racks" },
  { name: "Eaton", focus: "UPS, Surge Protection, Power Management" },
  { name: "Vertiv", focus: "Data Center UPS, Thermal, Racks" },
  { name: "CyberPower", focus: "UPS Backup, Power Strips" },
  { name: "Walton", focus: "UPS, Desktops, Laptops, Displays" },
  { name: "BenQ", focus: "Projectors, Business Monitors, Displays" },
  { name: "ViewSonic", focus: "Projectors, Monitors, Interactive Displays" },
  { name: "Sony", focus: "Projectors, Professional Displays, Cameras" },
  { name: "Panasonic", focus: "Projectors, Toughbooks, IP Telephony" },
  { name: "Logitech", focus: "Keyboards, Mice, Webcams, Conferencing" },
  { name: "Seagate", focus: "External Drives, Enterprise Storage" },
  { name: "Western Digital", focus: "Hard Drives, SSDs, Backup Storage" },
  { name: "Synology", focus: "NAS Storage, Backup Appliances" },
  { name: "QNAP", focus: "NAS Storage, Network Storage Systems" },
  { name: "Kingston", focus: "Memory, SSDs, Flash Storage" },
  { name: "SanDisk", focus: "External SSDs, Flash Storage" },
  { name: "Intel", focus: "NUC Mini PCs, Processors, Network Cards" },
  { name: "Supermicro", focus: "Rack Servers, Storage Systems" },
  { name: "Rittal", focus: "Server Racks, Enclosures, Cooling" },
  { name: "Hikvision", focus: "Security Cameras, NVRs, Access Control" },
  { name: "Dahua", focus: "Surveillance, NVRs, Security Systems" },
  { name: "Gigabyte", focus: "Workstations, Servers, Monitors" },
  { name: "Philips", focus: "Monitors, Commercial Displays" },
  { name: "AOC", focus: "Office Monitors, Displays" },
];

export function mergeManufacturerOptions(existingNames: (string | null | undefined)[] = []): KnownManufacturer[] {
  const seen = new Map<string, KnownManufacturer>();
  for (const item of WELL_KNOWN_MANUFACTURERS) {
    seen.set(item.name.toLowerCase(), item);
  }
  for (const raw of existingNames) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, { name: trimmed, focus: "Custom" });
    }
  }
  return Array.from(seen.values());
}

export type KnownSupplier = {
  name: string;
  focus: string;
};

/** Well-known ICT hardware suppliers, authorized distributors, and vendors in Bangladesh. */
export const WELL_KNOWN_BD_SUPPLIERS: readonly KnownSupplier[] = [
  { name: "Star Tech Ltd.", focus: "Desktops, Laptops, Servers, Networking & Corporate ICT" },
  { name: "Ryans Computers Ltd.", focus: "Laptops, Workstations, Printers & Enterprise IT" },
  { name: "Global Brand PLC", focus: "Authorized Distributor — Asus, Lenovo, Dell, Brother, Networking" },
  { name: "Smart Technologies (BD) Ltd.", focus: "Authorized Distributor — HP, Dell, Lenovo, Acer, Cisco" },
  { name: "Computer Source Ltd.", focus: "Enterprise Hardware, Printers, Projectors & UPS" },
  { name: "TechLand BD", focus: "Desktops, Laptops, Monitors, Storage & Peripherals" },
  { name: "UCC (Universal Computer Center)", focus: "Authorized Distributor — Monitors, Components & Peripherals" },
  { name: "Flora Limited", focus: "Corporate & Govt. ICT — HP, Cisco, Lenovo, Enterprise Solutions" },
  { name: "Flora Systems Ltd.", focus: "Enterprise Printers, Scanners & Banking/Office Hardware" },
  { name: "Daffodil Computers PLC", focus: "Corporate, Institutional & Education ICT Procurement" },
  { name: "Thakral Information Systems", focus: "Enterprise Servers, Storage & Networking (HPE, IBM, Cisco)" },
  { name: "Excel Technologies Ltd.", focus: "Authorized Distributor — TP-Link, Hikvision & Networking" },
  { name: "Executive Machines Ltd.", focus: "Apple Authorized Enterprise & Education Reseller" },
  { name: "Walton Digi-Tech Industries", focus: "Local Manufacturer & Corporate Supplier — PCs, UPS, Displays" },
  { name: "J.A.N Associates", focus: "Canon Authorized Distributor — Printers, Copiers & Scanners" },
  { name: "Binary Logic", focus: "Computers, Monitors, Networking & Office Accessories" },
  { name: "SkyLand BD", focus: "Desktops, Laptops, Monitors & Office IT Hardware" },
  { name: "Computer Village", focus: "Laptops, Desktops, Printers & Corporate IT Supplies" },
  { name: "Creatus Computer", focus: "Workstations, Laptops, Monitors & Peripherals" },
  { name: "Potaka IT", focus: "Desktops, Laptops & Office IT Equipment" },
  { name: "Tech Republic Ltd.", focus: "Authorized Distributor — Dell, Lenovo & Networking" },
  { name: "Data Edge Limited", focus: "Data Center, Enterprise Servers, Networking & Security" },
  { name: "Gadget & Gear", focus: "Apple Authorized Reseller, Laptops & Accessories" },
  { name: "Sumash Tech", focus: "Apple MacBook, Accessories & Office Devices" },
  { name: "BDCOM Online Ltd.", focus: "Networking, Managed Switches, Routers & Connectivity" },
  { name: "South Bangla Computers", focus: "Desktops, Printers & Office ICT Supplies" },
  { name: "Bangladesh ICT Supplies Ltd.", focus: "Institutional & Government ICT Procurement" },
  { name: "e-GP / Central Procurement", focus: "Government e-GP Tender & Central ICT Budget" },
];

export function mergeSupplierOptions(existingNames: (string | null | undefined)[] = []): KnownSupplier[] {
  const seen = new Map<string, KnownSupplier>();
  for (const item of WELL_KNOWN_BD_SUPPLIERS) {
    seen.set(item.name.toLowerCase(), item);
  }
  for (const raw of existingNames) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, { name: trimmed, focus: "Custom" });
    }
  }
  return Array.from(seen.values());
}

export const DEFAULT_SERVICE_CATEGORIES = [
  { name: "Computer / CPU Problem", code: "COMPUTER", priority: "NORMAL" },
  { name: "Printer Problem", code: "PRINTER", priority: "NORMAL" },
  { name: "Scanner Problem", code: "SCANNER", priority: "NORMAL" },
  { name: "Internet Connectivity", code: "INTERNET", priority: "HIGH" },
  { name: "Network Problem", code: "NETWORK", priority: "HIGH" },
  { name: "Software Installation", code: "SOFTWARE_INSTALL", priority: "NORMAL" },
  { name: "Software Troubleshooting", code: "SOFTWARE_SUPPORT", priority: "NORMAL" },
  { name: "Operating System Problem", code: "OS", priority: "HIGH" },
  { name: "Hardware Replacement", code: "HARDWARE", priority: "NORMAL" },
  { name: "Email Problem", code: "EMAIL", priority: "NORMAL" },
  { name: "Projector Problem", code: "PROJECTOR", priority: "LOW" },
  { name: "UPS Problem", code: "UPS", priority: "HIGH" },
  { name: "Account / Access Problem", code: "ACCESS", priority: "HIGH" },
  { name: "Other ICT Issues", code: "OTHER", priority: "LOW" },
];

export const WEEKDAY_LABELS = [
  { value: 0, en: "Sunday", bn: "রবিবার" },
  { value: 1, en: "Monday", bn: "সোমবার" },
  { value: 2, en: "Tuesday", bn: "মঙ্গলবার" },
  { value: 3, en: "Wednesday", bn: "বুধবার" },
  { value: 4, en: "Thursday", bn: "বৃহস্পতিবার" },
  { value: 5, en: "Friday", bn: "শুক্রবার" },
  { value: 6, en: "Saturday", bn: "শনিবার" },
];

export const PAGE_SIZES = [10, 20, 50, 100];
