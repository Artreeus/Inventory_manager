import { PrismaClient, type Priority, type RoleKey, type TicketStatus } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { DEFAULT_ASSET_CATEGORIES, DEFAULT_SERVICE_CATEGORIES } from "../src/lib/constants";
import { PERMISSION_GROUPS, ROLE_DEFINITIONS, ROLE_PERMISSIONS } from "../src/lib/permissions";
import { calculateSlaDeadlines, DEFAULT_SLA_MINUTES } from "../src/lib/sla";

const prisma = new PrismaClient();
const YEAR = new Date().getUTCFullYear();
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "DevPass!2026";

const now = new Date();
const daysAgo = (days: number, hour = 9) => {
  const d = new Date(now.getTime() - days * 86_400_000);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
};
const hoursAfter = (date: Date, hours: number) => new Date(date.getTime() + hours * 3_600_000);
const daysAfter = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000);

async function seedPermissionsAndRoles() {
  for (const group of PERMISSION_GROUPS) {
    for (const permission of group.permissions) {
      await prisma.permission.upsert({
        where: { key: permission.key },
        create: {
          key: permission.key,
          module: group.module,
          name: permission.name,
          description: permission.description,
        },
        update: { module: group.module, name: permission.name, description: permission.description },
      });
    }
  }

  for (const role of ROLE_DEFINITIONS) {
    const saved = await prisma.role.upsert({
      where: { key: role.key },
      create: { key: role.key, name: role.name, description: role.description, isSystem: true },
      update: { name: role.name, description: role.description },
    });
    const keys = ROLE_PERMISSIONS[role.key];
    const permissions = await prisma.permission.findMany({ where: { key: { in: keys } }, select: { id: true } });
    await prisma.rolePermission.deleteMany({ where: { roleId: saved.id } });
    await prisma.rolePermission.createMany({
      data: permissions.map((p) => ({ roleId: saved.id, permissionId: p.id })),
      skipDuplicates: true,
    });
  }
  console.log(`✓ permissions and roles (${ROLE_DEFINITIONS.length} roles)`);
}

type Person = {
  name: string;
  email: string;
  employeeCode: string;
  wing: number;
  deptCode: string;
  room?: string;
  jobTitle: string;
  roles: RoleKey[];
  phone: string;
};

async function seedOrganisation() {
  const organisation = await prisma.organisation.upsert({
    where: { code: "ORG" },
    create: {
      name: "National Administrative Complex",
      legalName: "National Administrative Complex — ICT Division",
      code: "ORG",
      email: "ict@example.org",
      phone: "+880 2 5555 0100",
      address: "Seven Wings Administrative Complex, Dhaka 1000, Bangladesh",
      timezone: "Asia/Dhaka",
      defaultLocale: "en",
    },
    update: {},
  });

  const wings: { id: string; name: string }[] = [];
  for (let i = 1; i <= 7; i++) {
    const wing = await prisma.wing.upsert({
      where: { organisationId_code: { organisationId: organisation.id, code: `W${String(i).padStart(2, "0")}` } },
      create: {
        organisationId: organisation.id,
        name: `Wing ${String(i).padStart(2, "0")}`,
        code: `W${String(i).padStart(2, "0")}`,
        description: `Administrative Wing ${String(i).padStart(2, "0")} — configurable organisational unit.`,
        sortOrder: i,
      },
      update: {},
    });
    wings.push({ id: wing.id, name: wing.name });
  }

  const deptDefs: Record<number, { name: string; code: string }[]> = {
    1: [{ name: "Administration", code: "ADMIN" }, { name: "Finance & Accounts", code: "FIN" }],
    2: [{ name: "Administration", code: "ADMIN" }, { name: "Operations", code: "OPS" }],
    3: [{ name: "Administration", code: "ADMIN" }, { name: "Planning & Development", code: "PLAN" }],
    4: [{ name: "Administration", code: "ADMIN" }, { name: "Human Resources", code: "HR" }],
    5: [{ name: "Administration", code: "ADMIN" }, { name: "Procurement", code: "PROC" }],
    6: [{ name: "Administration", code: "ADMIN" }, { name: "Monitoring & Evaluation", code: "MNE" }],
    7: [{ name: "Administration", code: "ADMIN" }, { name: "ICT Services", code: "ICT" }],
  };

  const departments = new Map<string, { id: string; wingId: string; name: string }>();
  const rooms = new Map<string, { id: string; departmentId: string; name: string; number: string }>();

  for (let i = 1; i <= 7; i++) {
    for (const dept of deptDefs[i]) {
      const saved = await prisma.department.upsert({
        where: { wingId_code: { wingId: wings[i - 1].id, code: dept.code } },
        create: {
          wingId: wings[i - 1].id,
          name: dept.name,
          code: dept.code,
          description: `${dept.name} department in ${wings[i - 1].name}.`,
        },
        update: {},
      });
      departments.set(`${i}:${dept.code}`, { id: saved.id, wingId: saved.wingId, name: saved.name });
      for (let r = 1; r <= 2; r++) {
        const room = await prisma.room.upsert({
          where: { departmentId_number: { departmentId: saved.id, number: `${i}${dept.code === "ADMIN" ? "01" : "02"}${r}` } },
          create: {
            departmentId: saved.id,
            name: `${dept.name} Room ${r}`,
            number: `${i}${dept.code === "ADMIN" ? "01" : "02"}${r}`,
            floor: `${i}`,
            building: `Wing ${String(i).padStart(2, "0")}`,
            capacity: 6 + r * 2,
          },
          update: {},
        });
        rooms.set(`${i}:${dept.code}:${r}`, { id: room.id, departmentId: room.departmentId, name: room.name, number: room.number });
      }
    }
  }

  const people: Person[] = [
    { name: "System Administrator", email: "super.admin@example.org", employeeCode: "EMP-0001", wing: 7, deptCode: "ICT", jobTitle: "Chief Information Officer", roles: ["SUPER_ADMIN"], phone: "+880 1700 000001" },
    { name: "Farhana Islam", email: "ict.admin@example.org", employeeCode: "EMP-0002", wing: 7, deptCode: "ICT", jobTitle: "ICT Operations Manager", roles: ["ICT_ADMIN"], phone: "+880 1700 000002" },
    { name: "Rahim Uddin", email: "tech.rahim@example.org", employeeCode: "EMP-0003", wing: 7, deptCode: "ICT", jobTitle: "Senior Support Engineer", roles: ["TECHNICIAN"], phone: "+880 1700 000003" },
    { name: "Nusrat Jahan", email: "tech.nusrat@example.org", employeeCode: "EMP-0004", wing: 7, deptCode: "ICT", jobTitle: "Support Engineer", roles: ["TECHNICIAN"], phone: "+880 1700 000004" },
    { name: "Karim Hossain", email: "tech.karim@example.org", employeeCode: "EMP-0005", wing: 7, deptCode: "ICT", jobTitle: "Network Engineer", roles: ["TECHNICIAN"], phone: "+880 1700 000005" },
    { name: "Auditor General Office", email: "auditor@example.org", employeeCode: "EMP-0006", wing: 1, deptCode: "ADMIN", jobTitle: "Management Auditor", roles: ["MANAGEMENT"], phone: "+880 1700 000006" },
  ];

  const wingAdminNames = [
    "Md. Anwar Hossain", "Shamima Akter", "Tariqul Alam", "Rokeya Begum",
    "Jahangir Kabir", "Mst. Salma Khatun", "Abdul Mannan",
  ];
  for (let i = 1; i <= 7; i++) {
    people.push({
      name: wingAdminNames[i - 1],
      email: `wing${i}.admin@example.org`,
      employeeCode: `EMP-1${String(i).padStart(3, "0")}`,
      wing: i,
      deptCode: "ADMIN",
      jobTitle: `${wings[i - 1].name} Coordinator`,
      roles: ["WING_ADMIN"],
      phone: `+880 1710 00${String(i).padStart(4, "0")}`,
    });
  }

  const firstNames = ["Ayesha", "Mizanur", "Tanvir", "Sadia", "Rafiq", "Mehjabin", "Sohel", "Farzana", "Imran", "Nasima", "Hasan", "Rubina", "Omar", "Shirin", "Fahim", "Laila", "Arif", "Mumina", "Sajid", "Taslima", "Zahid"];
  const lastNames = ["Rahman", "Ahmed", "Chowdhury", "Akter", "Islam", "Haque", "Karim", "Sultana", "Mahmud", "Begum", "Ali", "Yasmin", "Khan", "Parvin", "Uddin", "Khatun", "Hossain", "Nahar", "Mia", "Siddique", "Rashed"];
  let employeeIndex = 0;
  for (let i = 1; i <= 7; i++) {
    for (let e = 1; e <= 3; e++) {
      const deptCode = e === 1 ? "ADMIN" : deptDefs[i][1].code;
      people.push({
        name: `${firstNames[employeeIndex]} ${lastNames[employeeIndex]}`,
        email: `employee.w${i}.${e}@example.org`,
        employeeCode: `EMP-2${String(i).padStart(2, "0")}${e}`,
        wing: i,
        deptCode,
        room: `${i}:${deptCode}:${e === 3 ? 2 : 1}`,
        jobTitle: ["Administrative Officer", "Assistant Director", "Section Officer", "Accounts Officer", "IT Focal Person"][employeeIndex % 5],
        roles: ["EMPLOYEE"],
        phone: `+880 1720 ${String(i).padStart(2, "0")}${String(e).padStart(2, "0")}${String(employeeIndex).padStart(2, "0")}`,
      });
      employeeIndex++;
    }
  }

  const passwordHash = await hashPassword(PASSWORD);
  const personIds = new Map<string, { userId: string; employeeId: string; wingId: string; departmentId: string; roomId: string | null; name: string }>();
  const roleRecords = await prisma.role.findMany();
  const roleByKey = new Map(roleRecords.map((r) => [r.key, r]));

  for (const person of people) {
    const dept = departments.get(`${person.wing}:${person.deptCode}`)!;
    const roomKey = person.room ?? `${person.wing}:${person.deptCode}:1`;
    const room = rooms.get(roomKey) ?? rooms.get(`${person.wing}:${person.deptCode}:1`)!;
    const user = await prisma.user.upsert({
      where: { email: person.email },
      create: {
        email: person.email,
        name: person.name,
        passwordHash,
        phone: person.phone,
        locale: "en",
        status: "ACTIVE",
        emailVerifiedAt: daysAgo(120),
      },
      update: { name: person.name, phone: person.phone, status: "ACTIVE" },
    });

    const profile = await prisma.employeeProfile.upsert({
      where: { employeeCode: person.employeeCode },
      create: {
        userId: user.id,
        employeeCode: person.employeeCode,
        wingId: dept.wingId,
        departmentId: dept.id,
        roomId: room?.id,
        jobTitle: person.jobTitle,
        phone: person.phone,
        joinDate: daysAgo(700 + (person.employeeCode.charCodeAt(7) % 400)),
      },
      update: {
        userId: user.id,
        wingId: dept.wingId,
        departmentId: dept.id,
        roomId: room?.id,
        jobTitle: person.jobTitle,
        isActive: true,
      },
    });

    for (const roleKey of person.roles) {
      const role = roleByKey.get(roleKey);
      if (!role) continue;
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: role.id } },
        create: { userId: user.id, roleId: role.id },
        update: {},
      });
    }
    personIds.set(person.email, {
      userId: user.id,
      employeeId: profile.id,
      wingId: profile.wingId,
      departmentId: profile.departmentId,
      roomId: profile.roomId,
      name: person.name,
    });
  }

  console.log(`✓ organisation, 7 wings, ${departments.size} departments, ${rooms.size} rooms, ${people.length} users`);
  return { organisation, wings, departments, rooms, personIds };
}

async function seedSettings(organisationId: string, superAdminId: string) {
  const settings: { key: string; value: object; description: string }[] = [
    { key: "working_hours", value: { start: "09:00", end: "17:00", workingDays: [0, 1, 2, 3, 4] }, description: "Working hours used by the SLA engine" },
    { key: "asset_prefix", value: { prefix: "ICT" }, description: "Prefix for generated asset tags" },
    { key: "ticket_prefix", value: { prefix: "ICT-REQ" }, description: "Prefix for generated ticket numbers" },
    { key: "auto_close_days", value: { days: 7 }, description: "Days after resolution before automatic closure" },
    { key: "upload_limits", value: { maxUploadMb: 10 }, description: "Maximum attachment size in megabytes" },
    { key: "smtp_enabled", value: { enabled: false }, description: "Whether email delivery is enabled" },
  ];
  for (const setting of settings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      create: { key: setting.key, value: setting.value, description: setting.description, organisationId, updatedById: superAdminId },
      update: { description: setting.description },
    });
  }

  for (const priority of ["CRITICAL", "HIGH", "NORMAL", "LOW"] as Priority[]) {
    await prisma.sLAConfiguration.upsert({
      where: { priority },
      create: {
        priority,
        responseMinutes: DEFAULT_SLA_MINUTES[priority].response,
        resolutionMinutes: DEFAULT_SLA_MINUTES[priority].resolution,
        workingHoursOnly: true,
      },
      update: {},
    });
  }

  const holidayDefs = [
    { name: "International Mother Language Day", month: 1, day: 21 },
    { name: "Independence Day", month: 2, day: 26 },
    { name: "Pohela Boishakh", month: 3, day: 14 },
    { name: "Victory Day", month: 11, day: 16 },
  ];
  for (const holiday of holidayDefs) {
    const date = new Date(Date.UTC(YEAR, holiday.month, holiday.day));
    const existing = await prisma.holiday.findFirst({ where: { organisationId, name: holiday.name, date } });
    if (!existing) {
      await prisma.holiday.create({ data: { organisationId, name: holiday.name, date, recurring: true } });
    }
  }
  console.log("✓ settings, SLA policies and holidays");
}

async function seedCategories() {
  const assetCategories = new Map<string, { id: string; prefix: string }>();
  for (let i = 0; i < DEFAULT_ASSET_CATEGORIES.length; i++) {
    const category = DEFAULT_ASSET_CATEGORIES[i];
    const saved = await prisma.assetCategory.upsert({
      where: { code: category.code },
      create: { ...category, sortOrder: i + 1 },
      update: { name: category.name, prefix: category.prefix, sortOrder: i + 1 },
    });
    assetCategories.set(category.code, { id: saved.id, prefix: saved.prefix });
  }

  const serviceCategories: { id: string; code: string }[] = [];
  for (let i = 0; i < DEFAULT_SERVICE_CATEGORIES.length; i++) {
    const category = DEFAULT_SERVICE_CATEGORIES[i];
    const saved = await prisma.serviceCategory.upsert({
      where: { code: category.code },
      create: { name: category.name, code: category.code, defaultPriority: category.priority as Priority, sortOrder: i + 1 },
      update: { name: category.name, defaultPriority: category.priority as Priority, sortOrder: i + 1 },
    });
    serviceCategories.push({ id: saved.id, code: saved.code });
  }
  console.log(`✓ ${assetCategories.size} asset categories, ${serviceCategories.length} service categories`);
  return { assetCategories, serviceCategories };
}

type SeedAsset = {
  categoryCode: string;
  name: string;
  brand: string;
  model: string;
  serial: string;
  wing: number;
  deptCode: string;
  roomNo: 1 | 2;
  status: "AVAILABLE" | "ASSIGNED" | "IN_USE" | "UNDER_MAINTENANCE" | "FAULTY" | "INACTIVE" | "RETIRED" | "DISPOSED";
  condition: "EXCELLENT" | "GOOD" | "FAIR" | "POOR" | "DAMAGED";
  purchasedYearsAgo: number;
  price: number;
  assigneeEmail?: string;
  warrantyYears?: number;
  ip?: string;
  specs?: string;
};

async function seedAssets(
  seed: Awaited<ReturnType<typeof seedOrganisation>>,
  assetCategories: Map<string, { id: string; prefix: string }>,
  superAdminId: string,
) {
  const definitions: SeedAsset[] = [
    { categoryCode: "DESKTOP", name: "Dell OptiPlex Desktop", brand: "Dell", model: "OptiPlex 7010", serial: "DL-OPT-24001", wing: 1, deptCode: "ADMIN", roomNo: 1, status: "IN_USE", condition: "GOOD", purchasedYearsAgo: 3, price: 78000, assigneeEmail: "employee.w1.1@example.org", warrantyYears: 3, ip: "10.10.1.21", specs: "Intel Core i5-13500, 16GB RAM, 512GB NVMe, Windows 11 Pro" },
    { categoryCode: "DESKTOP", name: "HP EliteDesk Desktop", brand: "HP", model: "EliteDesk 800 G9", serial: "HP-ED-24002", wing: 1, deptCode: "FIN", roomNo: 1, status: "ASSIGNED", condition: "EXCELLENT", purchasedYearsAgo: 2, price: 92000, assigneeEmail: "employee.w1.2@example.org", warrantyYears: 3, ip: "10.10.1.32", specs: "Intel Core i7-12700, 32GB RAM, 1TB SSD" },
    { categoryCode: "DESKTOP", name: "Lenovo ThinkCentre", brand: "Lenovo", model: "ThinkCentre M70q", serial: "LN-M70-24003", wing: 2, deptCode: "OPS", roomNo: 1, status: "IN_USE", condition: "GOOD", purchasedYearsAgo: 2, price: 71000, assigneeEmail: "employee.w2.1@example.org", warrantyYears: 3, ip: "10.10.2.14", specs: "Intel Core i5-12400T, 16GB RAM, 512GB SSD" },
    { categoryCode: "LAPTOP", name: "Dell Latitude 5440", brand: "Dell", model: "Latitude 5440", serial: "DL-LAT-24004", wing: 7, deptCode: "ICT", roomNo: 1, status: "IN_USE", condition: "EXCELLENT", purchasedYearsAgo: 1, price: 145000, assigneeEmail: "ict.admin@example.org", warrantyYears: 3, ip: "10.10.7.11", specs: "Intel Core i7-1355U, 16GB RAM, 512GB SSD, 14\" FHD" },
    { categoryCode: "LAPTOP", name: "HP ProBook 450", brand: "HP", model: "ProBook 450 G10", serial: "HP-PB-24005", wing: 3, deptCode: "PLAN", roomNo: 2, status: "ASSIGNED", condition: "GOOD", purchasedYearsAgo: 2, price: 118000, assigneeEmail: "employee.w3.2@example.org", warrantyYears: 3, specs: "Intel Core i5-1335U, 16GB RAM, 512GB SSD" },
    { categoryCode: "LAPTOP", name: "Lenovo ThinkPad E14", brand: "Lenovo", model: "ThinkPad E14 Gen 5", serial: "LN-E14-24006", wing: 4, deptCode: "HR", roomNo: 1, status: "AVAILABLE", condition: "EXCELLENT", purchasedYearsAgo: 1, price: 132000, warrantyYears: 3, specs: "AMD Ryzen 7 7730U, 16GB RAM, 512GB SSD" },
    { categoryCode: "PRINTER", name: "HP LaserJet Pro M404dn", brand: "HP", model: "LaserJet Pro M404dn", serial: "HP-LJ-24007", wing: 1, deptCode: "ADMIN", roomNo: 1, status: "IN_USE", condition: "FAIR", purchasedYearsAgo: 4, price: 42000, warrantyYears: 2, ip: "10.10.1.50", specs: "Duplex monochrome laser, 38 ppm, Ethernet" },
    { categoryCode: "PRINTER", name: "Canon imageRUNNER 2630", brand: "Canon", model: "imageRUNNER 2630i", serial: "CN-IR-24008", wing: 2, deptCode: "ADMIN", roomNo: 2, status: "UNDER_MAINTENANCE", condition: "FAIR", purchasedYearsAgo: 4, price: 210000, warrantyYears: 2, ip: "10.10.2.51", specs: "A3 multifunction copier, duplex, network scan" },
    { categoryCode: "PRINTER", name: "Epson EcoTank L3250", brand: "Epson", model: "EcoTank L3250", serial: "EP-L3250-24009", wing: 5, deptCode: "PROC", roomNo: 1, status: "IN_USE", condition: "GOOD", purchasedYearsAgo: 2, price: 28500, warrantyYears: 1, ip: "10.10.5.52" },
    { categoryCode: "SCANNER", name: "Fujitsu ScanSnap iX1600", brand: "Fujitsu", model: "ScanSnap iX1600", serial: "FJ-IX-24010", wing: 4, deptCode: "HR", roomNo: 1, status: "ASSIGNED", condition: "GOOD", purchasedYearsAgo: 2, price: 62000, assigneeEmail: "employee.w4.1@example.org", warrantyYears: 2 },
    { categoryCode: "MONITOR", name: "Dell UltraSharp 24 Monitor", brand: "Dell", model: "U2422H", serial: "DL-U24-24011", wing: 1, deptCode: "ADMIN", roomNo: 1, status: "ASSIGNED", condition: "GOOD", purchasedYearsAgo: 3, price: 27000, assigneeEmail: "employee.w1.1@example.org", warrantyYears: 3 },
    { categoryCode: "MONITOR", name: "LG 27\" IPS Monitor", brand: "LG", model: "27UP550", serial: "LG-27-24012", wing: 3, deptCode: "ADMIN", roomNo: 1, status: "AVAILABLE", condition: "EXCELLENT", purchasedYearsAgo: 1, price: 35000, warrantyYears: 3 },
    { categoryCode: "UPS", name: "APC Smart-UPS 1500VA", brand: "APC", model: "SMT1500I", serial: "APC-1500-24013", wing: 7, deptCode: "ICT", roomNo: 2, status: "IN_USE", condition: "GOOD", purchasedYearsAgo: 3, price: 68000, warrantyYears: 2 },
    { categoryCode: "UPS", name: "Walton UPS 1200VA", brand: "Walton", model: "WUPS1200", serial: "WL-UPS-24014", wing: 2, deptCode: "ADMIN", roomNo: 1, status: "FAULTY", condition: "DAMAGED", purchasedYearsAgo: 4, price: 18500, warrantyYears: 1 },
    { categoryCode: "ROUTER", name: "Cisco ISR 4331 Router", brand: "Cisco", model: "ISR4331/K9", serial: "CS-4331-24015", wing: 7, deptCode: "ICT", roomNo: 2, status: "IN_USE", condition: "EXCELLENT", purchasedYearsAgo: 2, price: 380000, warrantyYears: 3, ip: "10.10.0.1", specs: "Cisco ISR 4331, 3 GE ports, 1GB DRAM" },
    { categoryCode: "SWITCH", name: "Cisco Catalyst 9200 Switch", brand: "Cisco", model: "C9200-24T", serial: "CS-9200-24016", wing: 7, deptCode: "ICT", roomNo: 2, status: "IN_USE", condition: "EXCELLENT", purchasedYearsAgo: 2, price: 420000, warrantyYears: 3, ip: "10.10.0.2" },
    { categoryCode: "SWITCH", name: "TP-Link 24-Port Switch", brand: "TP-Link", model: "TL-SG1024", serial: "TP-SG-24017", wing: 5, deptCode: "ADMIN", roomNo: 2, status: "AVAILABLE", condition: "GOOD", purchasedYearsAgo: 3, price: 22000, warrantyYears: 2 },
    { categoryCode: "NETWORK", name: "Ubiquiti UniFi Access Point", brand: "Ubiquiti", model: "U6-LR", serial: "UB-U6-24018", wing: 6, deptCode: "ADMIN", roomNo: 1, status: "IN_USE", condition: "EXCELLENT", purchasedYearsAgo: 1, price: 24500, warrantyYears: 1, ip: "10.10.6.20" },
    { categoryCode: "SERVER", name: "Dell PowerEdge R750 Server", brand: "Dell", model: "PowerEdge R750", serial: "DL-R750-24019", wing: 7, deptCode: "ICT", roomNo: 2, status: "IN_USE", condition: "EXCELLENT", purchasedYearsAgo: 2, price: 1850000, warrantyYears: 5, ip: "10.10.0.10", specs: "2× Xeon Gold 6338, 128GB RAM, 4× 1.92TB SSD, RAID 10" },
    { categoryCode: "SERVER", name: "HPE ProLiant DL380 Server", brand: "HPE", model: "ProLiant DL380 Gen10", serial: "HP-DL380-24020", wing: 7, deptCode: "ICT", roomNo: 2, status: "UNDER_MAINTENANCE", condition: "FAIR", purchasedYearsAgo: 5, price: 1250000, warrantyYears: 3, ip: "10.10.0.11" },
    { categoryCode: "PROJECTOR", name: "Epson EB-X51 Projector", brand: "Epson", model: "EB-X51", serial: "EP-X51-24021", wing: 2, deptCode: "OPS", roomNo: 2, status: "ASSIGNED", condition: "GOOD", purchasedYearsAgo: 3, price: 58000, assigneeEmail: "employee.w2.2@example.org", warrantyYears: 2 },
    { categoryCode: "PROJECTOR", name: "BenQ MH550 Projector", brand: "BenQ", model: "MH550", serial: "BQ-MH550-24022", wing: 3, deptCode: "PLAN", roomNo: 1, status: "AVAILABLE", condition: "GOOD", purchasedYearsAgo: 2, price: 52000, warrantyYears: 1 },
    { categoryCode: "PHOTOCOPIER", name: "Ricoh IM C3000 Copier", brand: "Ricoh", model: "IM C3000", serial: "RC-C3000-24023", wing: 1, deptCode: "FIN", roomNo: 2, status: "IN_USE", condition: "GOOD", purchasedYearsAgo: 3, price: 340000, warrantyYears: 3, ip: "10.10.1.60" },
    { categoryCode: "KEYBOARD", name: "Logitech K380 Keyboard", brand: "Logitech", model: "K380", serial: "LG-K380-24024", wing: 1, deptCode: "ADMIN", roomNo: 1, status: "ASSIGNED", condition: "GOOD", purchasedYearsAgo: 2, price: 4500, assigneeEmail: "employee.w1.1@example.org", warrantyYears: 1 },
    { categoryCode: "MOUSE", name: "Logitech M720 Mouse", brand: "Logitech", model: "M720 Triathlon", serial: "LG-M720-24025", wing: 1, deptCode: "ADMIN", roomNo: 1, status: "ASSIGNED", condition: "GOOD", purchasedYearsAgo: 2, price: 5200, assigneeEmail: "employee.w1.1@example.org", warrantyYears: 1 },
    { categoryCode: "STORAGE", name: "Synology DS920+ NAS", brand: "Synology", model: "DS920+", serial: "SY-920-24026", wing: 7, deptCode: "ICT", roomNo: 2, status: "IN_USE", condition: "GOOD", purchasedYearsAgo: 3, price: 205000, warrantyYears: 3, ip: "10.10.0.30", specs: "4-bay NAS, 32TB RAID 5, backup target" },
    { categoryCode: "STORAGE", name: "Seagate 2TB External Drive", brand: "Seagate", model: "Expansion STKM2000400", serial: "SG-2TB-24027", wing: 6, deptCode: "MNE", roomNo: 1, status: "AVAILABLE", condition: "GOOD", purchasedYearsAgo: 1, price: 9500, warrantyYears: 1 },
    { categoryCode: "DESKTOP", name: "Asus ExpertCenter Desktop", brand: "Asus", model: "ExpertCenter D500", serial: "AS-D500-24028", wing: 6, deptCode: "ADMIN", roomNo: 1, status: "ASSIGNED", condition: "GOOD", purchasedYearsAgo: 2, price: 68000, assigneeEmail: "employee.w6.1@example.org", warrantyYears: 2 },
    { categoryCode: "LAPTOP", name: "Apple MacBook Air M2", brand: "Apple", model: "MacBook Air M2", serial: "AP-MBA-24029", wing: 7, deptCode: "ICT", roomNo: 1, status: "ASSIGNED", condition: "EXCELLENT", purchasedYearsAgo: 1, price: 185000, assigneeEmail: "tech.nusrat@example.org", warrantyYears: 1 },
    { categoryCode: "PRINTER", name: "Brother HL-L2320D Printer", brand: "Brother", model: "HL-L2320D", serial: "BR-L2320-24030", wing: 3, deptCode: "ADMIN", roomNo: 1, status: "FAULTY", condition: "POOR", purchasedYearsAgo: 5, price: 19500, warrantyYears: 1 },
    { categoryCode: "MONITOR", name: "Samsung 22\" LED Monitor", brand: "Samsung", model: "LS22A330", serial: "SM-22-24031", wing: 5, deptCode: "ADMIN", roomNo: 1, status: "IN_USE", condition: "FAIR", purchasedYearsAgo: 4, price: 16500, warrantyYears: 2 },
    { categoryCode: "OTHER", name: "Network Rack 12U", brand: "Rittal", model: "DK 5501", serial: "RT-12U-24032", wing: 7, deptCode: "ICT", roomNo: 2, status: "IN_USE", condition: "GOOD", purchasedYearsAgo: 4, price: 48000, warrantyYears: 5 },
    { categoryCode: "DESKTOP", name: "Dell OptiPlex (Retired)", brand: "Dell", model: "OptiPlex 3050", serial: "DL-OPT-24033", wing: 2, deptCode: "OPS", roomNo: 1, status: "RETIRED", condition: "POOR", purchasedYearsAgo: 8, price: 55000, warrantyYears: 2 },
    { categoryCode: "PRINTER", name: "HP LaserJet 1020 (Disposed)", brand: "HP", model: "LaserJet 1020", serial: "HP-1020-24034", wing: 5, deptCode: "PROC", roomNo: 2, status: "DISPOSED", condition: "DAMAGED", purchasedYearsAgo: 10, price: 15000, warrantyYears: 1 },
    { categoryCode: "UPS", name: "APC Back-UPS 650VA", brand: "APC", model: "BX650CI", serial: "APC-650-24035", wing: 4, deptCode: "HR", roomNo: 2, status: "AVAILABLE", condition: "GOOD", purchasedYearsAgo: 3, price: 11200, warrantyYears: 2 },
    { categoryCode: "SWITCH", name: "D-Link 8-Port Gigabit Switch", brand: "D-Link", model: "DGS-108", serial: "DLK-108-24036", wing: 3, deptCode: "PLAN", roomNo: 2, status: "AVAILABLE", condition: "GOOD", purchasedYearsAgo: 2, price: 7800, warrantyYears: 2 },
  ];

  const counters = new Map<string, number>();
  const assetsBySerial = new Map<string, string>();
  const assetRows = [];

  for (const def of definitions) {
    const category = assetCategories.get(def.categoryCode);
    if (!category) continue;
    const index = (counters.get(def.categoryCode) ?? 0) + 1;
    counters.set(def.categoryCode, index);
    const assetTag = `ICT-${category.prefix}-${YEAR}-${String(index).padStart(4, "0")}`;
    const dept = seed.departments.get(`${def.wing}:${def.deptCode}`);
    if (!dept) continue;
    const room = seed.rooms.get(`${def.wing}:${def.deptCode}:${def.roomNo}`);
    const assignee = def.assigneeEmail ? seed.personIds.get(def.assigneeEmail) : undefined;
    const purchaseDate = new Date(Date.UTC(YEAR - def.purchasedYearsAgo, 5, 15));
    const warrantyStart = purchaseDate;
    const warrantyEnd = new Date(Date.UTC(YEAR - def.purchasedYearsAgo + (def.warrantyYears ?? 2), 5, 14));
    const asset = await prisma.asset.upsert({
      where: { assetTag },
      create: {
        assetTag,
        name: def.name,
        categoryId: category.id,
        brand: def.brand,
        model: def.model,
        serialNumber: def.serial,
        manufacturer: def.brand,
        purchaseDate,
        purchasePrice: def.price,
        warrantyStart,
        warrantyEnd,
        supplier: "Bangladesh ICT Supplies Ltd.",
        invoiceNumber: `INV-${YEAR}-${def.serial.slice(-4)}`,
        condition: def.condition,
        status: def.status,
        wingId: dept.wingId,
        departmentId: dept.id,
        roomId: room?.id,
        currentAssigneeId: assignee?.employeeId,
        ipAddress: def.ip,
        specifications: def.specs ? { summary: def.specs } : undefined,
        description: `${def.name} managed by ${dept.name} in Wing ${String(def.wing).padStart(2, "0")}.`,
        customFields: { procurement: "Central ICT budget" },
        createdById: superAdminId,
        disposedAt: def.status === "DISPOSED" ? daysAgo(30) : undefined,
        disposalReason: def.status === "DISPOSED" ? "End of useful life; components beyond economical repair." : undefined,
        imageKey: null,
      },
      update: {},
    });
    assetRows.push(asset);
    assetsBySerial.set(def.serial, asset.id);

    if (def.wing === 7 && def.deptCode === "ICT" && def.serial === "DL-R750-24019") {
      await prisma.assetWarranty.upsert({
        where: { id: `warranty-${asset.id}` },
        create: {
          id: `warranty-${asset.id}`,
          assetId: asset.id,
          provider: "Dell Technologies Bangladesh",
          startDate: warrantyStart,
          endDate: warrantyEnd,
          coverage: "On-site NBD hardware support, parts and labour",
          terms: "Enterprise support with 4-hour response for critical components.",
        },
        update: {},
      });
    }

    if (assignee && ["ASSIGNED", "IN_USE"].includes(def.status)) {
      const existing = await prisma.assetAssignment.findFirst({ where: { assetId: asset.id, isCurrent: true } });
      if (!existing) {
        await prisma.assetAssignment.create({
          data: {
            assetId: asset.id,
            employeeId: assignee.employeeId,
            roomId: room?.id,
            departmentId: dept.id,
            wingId: dept.wingId,
            assignedById: seed.personIds.get("ict.admin@example.org")!.userId,
            assignedAt: daysAgo(30 + index * 2),
            handoverNotes: "Handed over in working condition. User briefed on acceptable use policy.",
            conditionAtHandover: def.condition,
            acknowledgementStatus: index % 3 === 0 ? "PENDING" : "ACKNOWLEDGED",
            acknowledgedAt: index % 3 === 0 ? null : daysAgo(28 + index),
            acknowledgementNote: index % 3 === 0 ? null : "Received and verified.",
          },
        });
      }
    }
  }

  // Atomic sequences must continue after the seeded records.
  for (const [code, count] of counters) {
    const category = assetCategories.get(code);
    if (!category) continue;
    await prisma.sequence.upsert({
      where: { key: `asset:${category.prefix}:${YEAR}` },
      create: { key: `asset:${category.prefix}:${YEAR}`, value: count },
      update: { value: count },
    });
  }

  // Seed projectors and a couple of maintenance records.
  const printerId = assetsBySerial.get("CN-IR-24008");
  const serverId = assetsBySerial.get("HP-DL380-24020");
  const ictAdmin = seed.personIds.get("ict.admin@example.org")!;
  const techRahim = seed.personIds.get("tech.rahim@example.org")!;
  const maintenanceDefs = [
    {
      assetId: printerId,
      type: "CORRECTIVE" as const,
      problem: "Recurring paper jam in tray 2 and faded print output.",
      provider: "Canon Authorised Service Centre",
      cost: 12500,
      parts: "Pickup roller kit, fuser cleaning",
      work: "Replaced pickup rollers, cleaned fuser assembly, recalibrated print density.",
      downtime: 6,
      daysAgo: 9,
    },
    {
      assetId: serverId,
      type: "PREVENTIVE" as const,
      problem: "Scheduled quarterly preventive maintenance and firmware review.",
      provider: "HPE Enterprise Support",
      cost: 42000,
      parts: "2× chassis fan modules",
      work: "Firmware updated to current SPP baseline, failed fan modules replaced, RAID consistency check completed.",
      downtime: 2.5,
      daysAgo: 50,
    },
    {
      assetId: assetsBySerial.get("DL-OPT-24001"),
      type: "UPGRADE" as const,
      problem: "Memory upgrade requested for multitasking performance.",
      provider: "In-house ICT",
      cost: 8500,
      parts: "16GB DDR4 SODIMM",
      work: "Upgraded RAM from 8GB to 16GB and verified with diagnostics.",
      downtime: 1,
      daysAgo: 75,
    },
  ];
  for (const item of maintenanceDefs) {
    if (!item.assetId) continue;
    const existing = await prisma.assetMaintenance.findFirst({ where: { assetId: item.assetId, problemDescription: item.problem } });
    if (!existing) {
      await prisma.assetMaintenance.create({
        data: {
          assetId: item.assetId,
          type: item.type,
          problemDescription: item.problem,
          maintenanceDate: daysAgo(item.daysAgo),
          technicianId: techRahim.userId,
          serviceProvider: item.provider,
          cost: item.cost,
          partsReplaced: item.parts,
          workPerformed: item.work,
          downtimeHours: item.downtime,
          resolution: "Maintenance completed; asset returned to service.",
          status: "COMPLETED",
          createdById: ictAdmin.userId,
          nextMaintenanceDate: daysAfter(daysAgo(item.daysAgo), 90),
        },
      });
    }
  }

  // Historical transfer between two employees (preserves assignment history).
  const transferAsset = assetsBySerial.get("HP-ED-24002");
  const fromEmployee = seed.personIds.get("employee.w1.3@example.org")!;
  const toEmployee = seed.personIds.get("employee.w1.2@example.org")!;
  if (transferAsset) {
    const existing = await prisma.assetTransfer.findFirst({ where: { assetId: transferAsset } });
    if (!existing) {
      await prisma.assetTransfer.create({
        data: {
          assetId: transferAsset,
          fromEmployeeId: fromEmployee.employeeId,
          toEmployeeId: toEmployee.employeeId,
          fromDepartmentId: fromEmployee.departmentId,
          toDepartmentId: toEmployee.departmentId,
          fromWingId: fromEmployee.wingId,
          toWingId: toEmployee.wingId,
          reason: "Desk relocation following internal reorganisation.",
          status: "COMPLETED",
          requestedById: ictAdmin.userId,
          approvedById: ictAdmin.userId,
          requestedAt: daysAgo(40),
          approvedAt: daysAgo(39),
          completedAt: daysAgo(39),
          notes: "Old assignment closed; new assignment acknowledged by receiving officer.",
        },
      });
    }
  }

  const pendingTransferAsset = assetsBySerial.get("LN-M70-24003");
  if (pendingTransferAsset) {
    const existing = await prisma.assetTransfer.findFirst({ where: { assetId: pendingTransferAsset, status: "PENDING" } });
    if (!existing) {
      await prisma.assetTransfer.create({
        data: {
          assetId: pendingTransferAsset,
          fromEmployeeId: seed.personIds.get("employee.w2.1@example.org")!.employeeId,
          toEmployeeId: seed.personIds.get("employee.w2.2@example.org")!.employeeId,
          fromDepartmentId: seed.personIds.get("employee.w2.1@example.org")!.departmentId,
          toDepartmentId: seed.personIds.get("employee.w2.2@example.org")!.departmentId,
          fromWingId: seed.personIds.get("employee.w2.1@example.org")!.wingId,
          toWingId: seed.personIds.get("employee.w2.2@example.org")!.wingId,
          reason: "Replacement officer requires the workstation for operational reporting.",
          status: "PENDING",
          requestedById: seed.personIds.get("wing2.admin@example.org")!.userId,
          requestedAt: daysAgo(1, 11),
        },
      });
    }
  }

  console.log(`✓ ${assetRows.length} assets with assignments, maintenance and transfers`);
  return { assetsBySerial, assetRows };
}

type SeedTicket = {
  key: string;
  title: string;
  description: string;
  category: string;
  requester: string;
  priority: Priority;
  status: TicketStatus;
  technician?: string;
  days: number;
  resolution?: string;
  rating?: number;
  feedback?: string;
  categoryLabel?: string;
  breached?: boolean;
};

async function seedTickets(
  seed: Awaited<ReturnType<typeof seedOrganisation>>,
  serviceCategories: { id: string; code: string }[],
  assetsBySerial: Map<string, string>,
) {
  const categoryByCode = new Map(serviceCategories.map((c) => [c.code, c.id]));
  const tickets: SeedTicket[] = [
    { key: "printer-finance", title: "Finance printer jams on every duplex job", description: "The Canon copier in Finance Room 2 jams each time a duplex print job is sent. Single-sided printing works. The department prints payroll reports daily and this is blocking work.", category: "PRINTER", requester: "employee.w1.2@example.org", priority: "HIGH", status: "IN_PROGRESS", technician: "tech.rahim@example.org", days: 1 },
    { key: "internet-wing2", title: "Intermittent internet in Wing 02 operations room", description: "Connectivity drops for 2–3 minutes several times an hour. The switch link light flickers. Multiple staff affected.", category: "INTERNET", requester: "employee.w2.1@example.org", priority: "CRITICAL", status: "ASSIGNED", technician: "tech.karim@example.org", days: 0 },
    { key: "os-wing3", title: "Windows will not boot after update", description: "Desktop displays a recovery screen after the latest Windows update. User cannot access files.", category: "OS", requester: "employee.w3.1@example.org", priority: "HIGH", status: "UNDER_REVIEW", days: 0 },
    { key: "email-wing4", title: "Unable to send email to external recipients", description: "Outlook returns a relay error when sending to external domains. Internal mail works.", category: "EMAIL", requester: "employee.w4.2@example.org", priority: "NORMAL", status: "SUBMITTED", days: 0 },
    { key: "software-install", title: "Install statistical analysis software", description: "Requesting SPSS installation for planning unit research work. License will be provided by the department.", category: "SOFTWARE_INSTALL", requester: "employee.w3.2@example.org", priority: "LOW", status: "EMPLOYEE_CONFIRMATION", technician: "tech.nusrat@example.org", days: 3, resolution: "SPSS 29 installed and licensed. User completed a test dataset import successfully." },
    { key: "access-vpn", title: "VPN access for remote reporting", description: "Temporary remote access required for monthly reporting. Manager approval attached.", category: "ACCESS", requester: "employee.w5.1@example.org", priority: "NORMAL", status: "CLOSED", technician: "tech.nusrat@example.org", days: 18, resolution: "Temporary VPN account created with 30-day expiry. Credentials delivered securely to the requester.", rating: 5, feedback: "Quick and professional service." },
    { key: "ups-wing2", title: "UPS beeping continuously and not charging", description: "The APC UPS in the Wing 02 server corner beeps continuously. Battery indicator shows empty even after overnight charging.", category: "UPS", requester: "employee.w2.3@example.org", priority: "CRITICAL", status: "ON_HOLD", technician: "tech.rahim@example.org", days: 2, breached: true },
    { key: "projector-wing6", title: "Projector image flickers during presentations", description: "The projector in the Wing 06 conference room flickers after 10 minutes of use. HDMI cable was replaced with no improvement.", category: "PROJECTOR", requester: "employee.w6.2@example.org", priority: "NORMAL", status: "CLOSED", technician: "tech.rahim@example.org", days: 34, resolution: "Lamp module was failing. Replacement lamp installed and tested for 90 minutes.", rating: 4, feedback: "Resolved before the next scheduled briefing." },
    { key: "network-wing5", title: "New network point required for procurement desk", description: "A new workstation is being installed at the procurement desk and requires a live network point.", category: "NETWORK", requester: "employee.w5.2@example.org", priority: "LOW", status: "CLOSED", technician: "tech.karim@example.org", days: 52, resolution: "Cat6 cable run completed, faceplate installed and port patched to switch. Connectivity verified at 1Gbps.", rating: 5 },
    { key: "scanner-wing4", title: "Scanner not detected by HR workstation", description: "The Fujitsu ScanSnap is powered on but not detected. USB cable and port already tested.", category: "SCANNER", requester: "employee.w4.1@example.org", priority: "NORMAL", status: "IN_PROGRESS", technician: "tech.nusrat@example.org", days: 2 },
    { key: "computer-wing7", title: "Laptop overheating and shutting down", description: "The MacBook Air shuts down during video calls. Case becomes very hot. Fan noise is constant.", category: "COMPUTER", requester: "tech.nusrat@example.org", priority: "HIGH", status: "ACCEPTED", technician: "tech.rahim@example.org", days: 1 },
    { key: "printer-wing6", title: "Printer toner replacement request", description: "Wing 06 administration printer displays low toner and output is fading.", category: "PRINTER", requester: "employee.w6.1@example.org", priority: "LOW", status: "CLOSED", technician: "tech.rahim@example.org", days: 65, resolution: "Toner cartridge replaced from central stock. Print quality verified.", rating: 5 },
    { key: "internet-wing1", title: "No internet in Finance after power outage", description: "After a short power outage, wired internet is unavailable across the Finance section. Switch and router lights appear normal.", category: "INTERNET", requester: "employee.w1.3@example.org", priority: "HIGH", status: "REOPENED", technician: "tech.karim@example.org", days: 7, resolution: "Switch port reset and connectivity restored.", breached: true },
    { key: "hardware-wing2", title: "Replace failed keyboard and mouse", description: "Keyboard keys are unresponsive and the mouse scroll wheel is broken. Replacement requested from stock.", category: "HARDWARE", requester: "employee.w2.2@example.org", priority: "LOW", status: "CLOSED", technician: "tech.rahim@example.org", days: 80, resolution: "Keyboard and mouse replaced from available stock. Old units returned to ICT store.", rating: 4 },
    { key: "software-wing1", title: "Accounting software crashes on report export", description: "The accounting application closes unexpectedly when exporting the monthly ledger to Excel. Error log attached.", category: "SOFTWARE_SUPPORT", requester: "employee.w1.2@example.org", priority: "HIGH", status: "CLOSED", technician: "tech.nusrat@example.org", days: 95, resolution: "Corrupted report template repaired and application patched to version 12.4.2. Export tested successfully.", rating: 5 },
    { key: "access-wing3", title: "Shared drive permission for new officer", description: "Newly joined officer requires read/write access to the Planning shared drive.", category: "ACCESS", requester: "employee.w3.3@example.org", priority: "NORMAL", status: "CLOSED", technician: "tech.karim@example.org", days: 120, resolution: "Added to PLANNING-STAFF security group after approval. Access verified.", rating: 5 },
    { key: "computer-wing4", title: "Blue screen when connecting projector", description: "HR laptop blue-screens when an external projector is connected via HDMI. Issue started after a driver update.", category: "COMPUTER", requester: "employee.w4.2@example.org", priority: "HIGH", status: "CLOSED", technician: "tech.rahim@example.org", days: 140, resolution: "Display driver rolled back to vendor-certified version. Projector output tested at 1080p.", rating: 4 },
    { key: "network-wing6", title: "Wi-Fi weak signal in monitoring unit", description: "Wi-Fi signal is weak in the Monitoring & Evaluation corner. Access point is mounted in the corridor.", category: "NETWORK", requester: "employee.w6.3@example.org", priority: "NORMAL", status: "UNDER_REVIEW", days: 0 },
    { key: "printer-wing4", title: "Printer shows offline after network change", description: "After the recent network maintenance, the HR printer shows offline for all users.", category: "PRINTER", requester: "employee.w4.1@example.org", priority: "NORMAL", status: "RESOLVED", technician: "tech.karim@example.org", days: 1, resolution: "Printer IP updated on the new VLAN and port re-created on all workstations. Test page printed." },
    { key: "email-wing5", title: "Mailbox storage almost full", description: "Mailbox quota warning appears every day. User requires archiving guidance or additional quota.", category: "EMAIL", requester: "employee.w5.3@example.org", priority: "LOW", status: "CLOSED", technician: "tech.nusrat@example.org", days: 170, resolution: "Mailbox archived and quota increased to 50GB with approval.", rating: 4 },
    { key: "computer-wing5", title: "Monitor flickering at 60Hz", description: "The Samsung monitor flickers intermittently. Tested with a different cable.", category: "COMPUTER", requester: "employee.w5.1@example.org", priority: "NORMAL", status: "CANCELLED", days: 22 },
    { key: "other-wing7", title: "Request for spare network rack shelf", description: "A spare shelf is required for the core network rack to mount a new switch.", category: "OTHER", requester: "tech.rahim@example.org", priority: "LOW", status: "REJECTED", days: 28 },
    { key: "internet-wing7", title: "Core switch redundancy test", description: "Scheduled redundancy failover test for the core switch stack. Requires coordination with service providers.", category: "NETWORK", requester: "tech.karim@example.org", priority: "NORMAL", status: "CLOSED", technician: "tech.karim@example.org", days: 60, resolution: "Failover test completed during maintenance window. Both members passed." },
    { key: "software-wing2", title: "Install PDF editing suite", description: "Operations unit requires a PDF editing tool for official document preparation.", category: "SOFTWARE_INSTALL", requester: "employee.w2.2@example.org", priority: "NORMAL", status: "CLOSED", technician: "tech.nusrat@example.org", days: 200, resolution: "Approved PDF editor installed and activated.", rating: 5 },
    { key: "os-wing6", title: "Computer extremely slow after login", description: "Machine takes over 15 minutes to become usable after login. Disk usage stays at 100%.", category: "OS", requester: "employee.w6.1@example.org", priority: "HIGH", status: "CLOSED", technician: "tech.rahim@example.org", days: 230, resolution: "Failing HDD replaced with SSD, Windows reinstalled and user data restored from backup.", rating: 5 },
    { key: "internet-wing4", title: "Cannot reach internal HR portal", description: "HR portal times out only from the desktop in Room 2. Other sites work.", category: "INTERNET", requester: "employee.w4.3@example.org", priority: "NORMAL", status: "CLOSED", technician: "tech.karim@example.org", days: 250, resolution: "Stale DNS entry cleared on workstation and browser cache flushed. Portal reachable.", rating: 4 },
    { key: "printer-wing5", title: "Procurement printer prints blank pages", description: "Printer feeds paper but output is blank. Toner was recently replaced.", category: "PRINTER", requester: "employee.w5.1@example.org", priority: "NORMAL", status: "CLOSED", technician: "tech.rahim@example.org", days: 280, resolution: "Protective tape was left on the replacement toner cartridge. Removed and tested.", rating: 4 },
    { key: "access-wing7", title: "Add technician to server admin group", description: "New technician requires delegated server administration rights for the ICT operations group.", category: "ACCESS", requester: "ict.admin@example.org", priority: "HIGH", status: "CLOSED", technician: "tech.karim@example.org", days: 310, resolution: "Access granted per approved change request CHG-1042 and recorded in the access register.", rating: 5 },
  ];

  const slaConfigs = await prisma.sLAConfiguration.findMany();
  const slaByPriority = new Map(slaConfigs.map((c) => [c.priority, c]));
  const holidays = await prisma.holiday.findMany();
  const holidayKeys = new Set(holidays.map((h) => h.date.toISOString().slice(0, 10)));
  let counter = 0;

  for (const def of tickets) {
    counter++;
    const requester = seed.personIds.get(def.requester);
    if (!requester) continue;
    const tech = def.technician ? seed.personIds.get(def.technician) : undefined;
    const categoryId = categoryByCode.get(def.category);
    if (!categoryId) continue;
    const ticketNumber = `ICT-REQ-${YEAR}-${String(counter).padStart(5, "0")}`;
    const existing = await prisma.serviceTicket.findUnique({ where: { ticketNumber } });
    if (existing) continue;

    const submittedAt = daysAgo(def.days, 9 + (counter % 7));
    const sla = slaByPriority.get(def.priority);
    const deadlines = calculateSlaDeadlines({
      start: submittedAt,
      priority: def.priority,
      responseMinutes: sla?.responseMinutes,
      resolutionMinutes: sla?.resolutionMinutes,
      holidays: holidayKeys,
    });
    const isFinished = ["CLOSED", "RESOLVED", "EMPLOYEE_CONFIRMATION", "REOPENED"].includes(def.status);
    const resolvedAt = isFinished ? hoursAfter(submittedAt, def.status === "CLOSED" ? 31 : 20) : null;
    const closedAt = def.status === "CLOSED" ? hoursAfter(resolvedAt!, 5) : null;
    const resolutionBreached = Boolean(def.breached) || (resolvedAt ? resolvedAt > deadlines.resolutionDueAt : false);
    const firstResponseAt = ["SUBMITTED"].includes(def.status) ? null : hoursAfter(submittedAt, 0.5);
    const assignedAt = tech ? hoursAfter(submittedAt, 0.75) : null;
    const flow: { to: TicketStatus; at: Date }[] = [{ to: "SUBMITTED", at: submittedAt }];
    if (["UNDER_REVIEW", "ASSIGNED", "ACCEPTED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED", "REJECTED", "CANCELLED"].includes(def.status)) {
      flow.push({ to: def.status === "REJECTED" ? "UNDER_REVIEW" : "UNDER_REVIEW", at: hoursAfter(submittedAt, 0.5) });
    }
    if (def.status === "REJECTED") flow.push({ to: "REJECTED", at: hoursAfter(submittedAt, 2) });
    if (def.status === "CANCELLED") flow.push({ to: "CANCELLED", at: hoursAfter(submittedAt, 3) });
    if (["ASSIGNED", "ACCEPTED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED"].includes(def.status) && tech) {
      flow.push({ to: "ASSIGNED", at: assignedAt! });
    }
    if (["ACCEPTED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED"].includes(def.status) && tech) {
      flow.push({ to: "ACCEPTED", at: hoursAfter(assignedAt!, 0.5) });
    }
    if (["IN_PROGRESS", "ON_HOLD", "RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED"].includes(def.status) && tech) {
      flow.push({ to: "IN_PROGRESS", at: hoursAfter(assignedAt!, 1) });
    }
    if (def.status === "ON_HOLD") flow.push({ to: "ON_HOLD", at: hoursAfter(assignedAt!, 2) });
    if (["RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED"].includes(def.status)) {
      flow.push({ to: "RESOLVED", at: resolvedAt! });
    }
    if (["EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED"].includes(def.status)) {
      flow.push({ to: "EMPLOYEE_CONFIRMATION", at: hoursAfter(resolvedAt!, 0.1) });
    }
    if (def.status === "CLOSED") flow.push({ to: "CLOSED", at: closedAt! });
    if (def.status === "REOPENED") {
      flow.push({ to: "REOPENED", at: hoursAfter(resolvedAt!, 20) });
    }

    const ticket = await prisma.serviceTicket.create({
      data: {
        ticketNumber,
        title: def.title,
        description: def.description,
        categoryId,
        assetId: def.key.includes("printer") ? assetsBySerial.get("CN-IR-24008") ?? null : null,
        requesterId: requester.userId,
        createdById: requester.userId,
        wingId: requester.wingId,
        departmentId: requester.departmentId,
        roomId: requester.roomId,
        contactPhone: `+880 1700 ${String(100000 + counter).slice(-6)}`,
        contactEmail: def.requester,
        priority: def.priority,
        status: def.status,
        submittedAt,
        firstResponseAt,
        assignedToId: tech?.userId ?? null,
        assignedAt: assignedAt,
        resolvedAt,
        closedAt,
        cancelledAt: def.status === "CANCELLED" ? hoursAfter(submittedAt, 3) : null,
        onHoldAt: def.status === "ON_HOLD" ? hoursAfter(assignedAt!, 2) : null,
        slaResponseDueAt: deadlines.responseDueAt,
        slaResolutionDueAt: deadlines.resolutionDueAt,
        responseBreached: firstResponseAt ? firstResponseAt > deadlines.responseDueAt : submittedAt > deadlines.responseDueAt,
        resolutionBreached,
        dueAt: deadlines.resolutionDueAt,
        resolutionNotes: def.resolution,
        resolutionCategory: isFinished ? "RESOLVED" : null,
        reopenedCount: def.status === "REOPENED" ? 1 : 0,
        satisfactionRating: def.rating ?? null,
        feedbackComment: def.feedback ?? null,
        lastStatusChangedAt: flow[flow.length - 1].at,
        isEscalated: Boolean(def.breached),
        escalationLevel: def.breached ? 1 : 0,
      },
    });

    let previous: TicketStatus | null = null;
    for (const step of flow) {
      await prisma.ticketStatusHistory.create({
        data: {
          ticketId: ticket.id,
          fromStatus: previous,
          toStatus: step.to,
          changedById: step.to === "SUBMITTED" ? requester.userId : tech?.userId ?? seed.personIds.get("ict.admin@example.org")!.userId,
          note:
            step.to === "SUBMITTED" ? "Request submitted via employee portal."
              : step.to === "REOPENED" ? "Requester reported the issue persists. Ticket reopened for further investigation."
              : step.to === "ON_HOLD" ? "Waiting for replacement UPS battery from the supplier."
              : null,
          createdAt: step.at,
        },
      });
      previous = step.to;
    }

    await prisma.ticketPriorityHistory.create({
      data: {
        ticketId: ticket.id,
        fromPriority: null,
        toPriority: def.priority,
        changedById: requester.userId,
        reason: "Initial priority selected at submission.",
        createdAt: submittedAt,
      },
    });

    if (tech) {
      await prisma.ticketAssignment.create({
        data: {
          ticketId: ticket.id,
          technicianId: tech.userId,
          assignedById: seed.personIds.get("ict.admin@example.org")!.userId,
          assignedAt: assignedAt!,
          acceptedAt: ["ACCEPTED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED"].includes(def.status) ? hoursAfter(assignedAt!, 0.5) : null,
          endedAt: ["CLOSED", "RESOLVED"].includes(def.status) ? resolvedAt : null,
          isActive: !["CLOSED", "RESOLVED"].includes(def.status),
          notes: "Assigned based on wing workload and technical specialisation.",
        },
      });

      if (["IN_PROGRESS", "ON_HOLD", "RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REOPENED"].includes(def.status)) {
        await prisma.ticketComment.create({
          data: {
            ticketId: ticket.id,
            authorId: tech.userId,
            body: "I have started work on this request and will update once diagnostics are complete.",
            visibility: "PUBLIC",
            createdAt: hoursAfter(assignedAt!, 1.2),
          },
        });
        await prisma.ticketComment.create({
          data: {
            ticketId: ticket.id,
            authorId: tech.userId,
            body: "Internal check: verified asset record and warranty status before commencing work.",
            visibility: "INTERNAL",
            createdAt: hoursAfter(assignedAt!, 1.5),
          },
        });
      }
    }

    if (def.feedback) {
      await prisma.ticketComment.create({
        data: {
          ticketId: ticket.id,
          authorId: requester.userId,
          body: def.feedback,
          visibility: "PUBLIC",
          createdAt: closedAt ?? daysAgo(1),
        },
      });
    }
  }

  await prisma.sequence.upsert({
    where: { key: `ticket:${YEAR}` },
    create: { key: `ticket:${YEAR}`, value: counter },
    update: { value: counter },
  });

  console.log(`✓ ${counter} service tickets with timelines, comments and assignments`);
}

async function seedNotificationsAndAudit(seed: Awaited<ReturnType<typeof seedOrganisation>>) {
  const recipients = [
    { email: "super.admin@example.org", type: "SYSTEM", title: "Welcome to ICT-AMS", body: "Your administrator workspace is ready. Review system settings and role assignments.", href: "/settings" },
    { email: "ict.admin@example.org", type: "TICKET_ASSIGNED", title: "Critical ticket awaiting triage", body: "A critical internet connectivity ticket was submitted in Wing 02 and requires attention.", href: "/tickets" },
    { email: "tech.rahim@example.org", type: "TICKET_ASSIGNED", title: "New assignment: printer maintenance", body: "Ticket ICT-REQ has been assigned to you. Please accept and begin diagnostics.", href: "/workspace" },
    { email: "wing1.admin@example.org", type: "WARRANTY_EXPIRING", title: "Warranty expiring within 60 days", body: "One or more assets in your wing have warranties expiring soon. Review the warranty report.", href: "/reports/assets?type=warranty" },
    { email: "employee.w1.1@example.org", type: "TICKET_STATUS", title: "Your request is in progress", body: "The ICT team has started working on your service request.", href: "/tickets" },
    { email: "auditor@example.org", type: "SYSTEM", title: "Monthly operational report available", body: "Service performance and inventory analytics are available in the reports workspace.", href: "/reports" },
  ];

  for (const item of recipients) {
    const person = seed.personIds.get(item.email);
    if (!person) continue;
    const existing = await prisma.notification.count({ where: { userId: person.userId } });
    if (existing === 0) {
      await prisma.notification.create({
        data: {
          userId: person.userId,
          type: item.type,
          title: item.title,
          body: item.body,
          href: item.href,
          category: item.type.startsWith("TICKET") ? "SERVICE" : "SYSTEM",
          createdAt: daysAgo(1),
        },
      });
    }
  }

  const auditCount = await prisma.auditLog.count();
  if (auditCount === 0) {
    const actor = seed.personIds.get("super.admin@example.org")!;
    await prisma.auditLog.createMany({
      data: [
        { actorId: actor.userId, actorName: "System Administrator", action: "SEED_COMPLETED", entityType: "System", summary: "Development demonstration dataset loaded.", createdAt: daysAgo(2) },
        { actorId: seed.personIds.get("ict.admin@example.org")!.userId, actorName: "Farhana Islam", action: "ASSET_ASSIGNED", entityType: "Asset", entityId: "ICT-CPU-2026-0001", summary: "Assigned desktop to Administrative Officer, Wing 01.", createdAt: daysAgo(5) },
        { actorId: seed.personIds.get("ict.admin@example.org")!.userId, actorName: "Farhana Islam", action: "TICKET_ASSIGNED", entityType: "ServiceTicket", summary: "Assigned critical network ticket to Network Engineer.", createdAt: daysAgo(1) },
      ],
    });
  }
  console.log("✓ notifications and audit trail");
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo data contains shared credentials. Use npm run db:bootstrap for production.");
  }
  console.log("\nICT-AMS development seed\n-------------------------");
  await seedPermissionsAndRoles();
  const seed = await seedOrganisation();
  const superAdmin = seed.personIds.get("super.admin@example.org")!;
  await seedSettings(seed.organisation.id, superAdmin.userId);
  const { assetCategories, serviceCategories } = await seedCategories();
  const { assetsBySerial } = await seedAssets(seed, assetCategories, superAdmin.userId);
  await seedTickets(seed, serviceCategories, assetsBySerial);
  await seedNotificationsAndAudit(seed);
  console.log(`\nSeed complete. Demo password: ${PASSWORD}`);
  console.log("Accounts:");
  console.log("  super.admin@example.org   (Super Administrator)");
  console.log("  ict.admin@example.org     (ICT Administrator)");
  console.log("  tech.rahim@example.org    (Technician)");
  console.log("  wing1.admin@example.org   (Wing Administrator)");
  console.log("  employee.w1.1@example.org (Employee)");
  console.log("  auditor@example.org       (Management / Auditor)\n");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
