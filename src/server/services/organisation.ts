import { pageFrom } from "@/lib/pagination";
import { UserStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth/session";
import { employeeScopeWhere } from "@/lib/auth/guards";
import { OPEN_TICKET_STATUSES } from "@/lib/constants";

export async function listWings(q?: string) {
  const where: Prisma.WingWhereInput = q?.trim()
    ? {
        OR: [
          { name: { contains: q.trim(), mode: "insensitive" } },
          { code: { contains: q.trim(), mode: "insensitive" } },
          { description: { contains: q.trim(), mode: "insensitive" } },
        ],
      }
    : {};

  const wings = await prisma.wing.findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: {
          departments: true,
          employees: true,
          assets: true,
        },
      },
    },
  });

  const openTicketGroups = await prisma.serviceTicket.groupBy({
    by: ["wingId"],
    where: { wingId: { not: null }, status: { in: OPEN_TICKET_STATUSES } },
    _count: { _all: true },
  });
  const openMap = new Map(openTicketGroups.map((g) => [g.wingId, g._count._all]));

  return wings.map((wing) => ({
    ...wing,
    openTickets: openMap.get(wing.id) ?? 0,
  }));
}

export async function listDepartments(filters: { wingId?: string; q?: string }) {
  const where: Prisma.DepartmentWhereInput = {};
  if (filters.wingId) where.wingId = filters.wingId;
  if (filters.q?.trim()) {
    const q = filters.q.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { code: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ];
  }

  const [items, wings] = await Promise.all([
    prisma.department.findMany({
      where,
      orderBy: [{ wing: { sortOrder: "asc" } }, { name: "asc" }],
      include: {
        wing: { select: { id: true, name: true, code: true } },
        _count: {
          select: {
            rooms: true,
            employees: true,
            assets: true,
          },
        },
      },
    }),
    prisma.wing.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, code: true, isActive: true } }),
  ]);

  return { items, wings };
}

export async function listRooms(filters: { wingId?: string; departmentId?: string; q?: string }) {
  const where: Prisma.RoomWhereInput = {};
  if (filters.departmentId) where.departmentId = filters.departmentId;
  else if (filters.wingId) where.department = { wingId: filters.wingId };
  if (filters.q?.trim()) {
    const q = filters.q.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { number: { contains: q, mode: "insensitive" } },
      { building: { contains: q, mode: "insensitive" } },
      { floor: { contains: q, mode: "insensitive" } },
    ];
  }

  const [items, wings, departments] = await Promise.all([
    prisma.room.findMany({
      where,
      orderBy: [{ department: { wing: { sortOrder: "asc" } } }, { number: "asc" }],
      include: {
        department: {
          select: {
            id: true,
            name: true,
            code: true,
            wingId: true,
            wing: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: {
            employees: true,
            assets: true,
          },
        },
      },
    }),
    prisma.wing.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    prisma.department.findMany({
      orderBy: [{ wing: { sortOrder: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, wingId: true, wing: { select: { name: true } } },
    }),
  ]);

  return { items, wings, departments };
}

export async function listEmployees(
  user: SessionUser,
  params: { q?: string; wingId?: string; departmentId?: string; status?: string; page?: string },
) {
  const { page, pageSize } = pageFrom(params.page);
  const filters: Prisma.EmployeeProfileWhereInput[] = [employeeScopeWhere(user)];

  if (params.wingId) filters.push({ wingId: params.wingId });
  if (params.departmentId) filters.push({ departmentId: params.departmentId });
  if (params.status && Object.values(UserStatus).includes(params.status as UserStatus)) filters.push({ user: { is: { status: params.status as UserStatus } } });
  if (params.q?.trim()) {
    const q = params.q.trim();
    filters.push({
      OR: [
        { employeeCode: { contains: q, mode: "insensitive" } },
        { jobTitle: { contains: q, mode: "insensitive" } },
        { user: { is: { name: { contains: q, mode: "insensitive" } } } },
        { user: { is: { email: { contains: q, mode: "insensitive" } } } },
      ],
    });
  }

  const where: Prisma.EmployeeProfileWhereInput = { AND: filters };

  const [items, total, wings, departments, rooms] = await Promise.all([
    prisma.employeeProfile.findMany({
      where,
      orderBy: [{ wing: { sortOrder: "asc" } }, { employeeCode: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
            roles: { include: { role: { select: { key: true, name: true } } } },
          },
        },
        wing: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
        room: { select: { id: true, name: true, number: true } },
        _count: { select: { currentAssets: true } },
      },
    }),
    prisma.employeeProfile.count({ where }),
    prisma.wing.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.department.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, wingId: true } }),
    prisma.room.findMany({ where: { isActive: true }, orderBy: { number: "asc" }, select: { id: true, name: true, number: true, departmentId: true } }),
  ]);

  const userIds = items.map((e) => e.userId);
  const openTickets = userIds.length
    ? await prisma.serviceTicket.groupBy({
        by: ["requesterId"],
        where: { requesterId: { in: userIds }, status: { in: OPEN_TICKET_STATUSES } },
        _count: { _all: true },
      })
    : [];
  const ticketMap = new Map(openTickets.map((t) => [t.requesterId, t._count._all]));

  return {
    items: items.map((item) => ({
      ...item,
      openTickets: ticketMap.get(item.userId) ?? 0,
    })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    lookups: { wings, departments, rooms },
  };
}

export async function getEmployee(user: SessionUser, id: string) {
  const employee = await prisma.employeeProfile.findFirst({
    where: { AND: [{ id }, employeeScopeWhere(user)] },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
          roles: { include: { role: { select: { key: true, name: true } } } },
          requestedTickets: {
            orderBy: { submittedAt: "desc" },
            take: 15,
            include: { category: { select: { name: true } } },
          },
        },
      },
      wing: { select: { id: true, name: true, code: true } },
      department: { select: { id: true, name: true, code: true } },
      room: { select: { id: true, name: true, number: true, floor: true, building: true } },
      currentAssets: {
        orderBy: { assetTag: "asc" },
        include: {
          category: { select: { name: true } },
          room: { select: { number: true } },
        },
      },
      employeeTransfers: {
        orderBy: { requestedAt: "desc" },
      },
    },
  });
  if (!employee) return null;

  const unitIds = {
    wings: new Set<string>(),
    departments: new Set<string>(),
    rooms: new Set<string>(),
  };
  for (const t of employee.employeeTransfers) {
    if (t.fromWingId) unitIds.wings.add(t.fromWingId);
    if (t.toWingId) unitIds.wings.add(t.toWingId);
    if (t.fromDepartmentId) unitIds.departments.add(t.fromDepartmentId);
    if (t.toDepartmentId) unitIds.departments.add(t.toDepartmentId);
    if (t.fromRoomId) unitIds.rooms.add(t.fromRoomId);
    if (t.toRoomId) unitIds.rooms.add(t.toRoomId);
  }

  const [wingRows, deptRows, roomRows] = await Promise.all([
    unitIds.wings.size ? prisma.wing.findMany({ where: { id: { in: [...unitIds.wings] } }, select: { id: true, name: true } }) : [],
    unitIds.departments.size
      ? prisma.department.findMany({ where: { id: { in: [...unitIds.departments] } }, select: { id: true, name: true } })
      : [],
    unitIds.rooms.size
      ? prisma.room.findMany({ where: { id: { in: [...unitIds.rooms] } }, select: { id: true, number: true, name: true } })
      : [],
  ]);

  const wingMap = new Map(wingRows.map((w) => [w.id, w.name]));
  const deptMap = new Map(deptRows.map((d) => [d.id, d.name]));
  const roomMap = new Map(roomRows.map((r) => [r.id, `${r.number} — ${r.name}`]));

  return {
    ...employee,
    transferHistory: employee.employeeTransfers.map((t) => ({
      ...t,
      fromWingName: t.fromWingId ? wingMap.get(t.fromWingId) ?? "—" : "—",
      toWingName: t.toWingId ? wingMap.get(t.toWingId) ?? "—" : "—",
      fromDepartmentName: t.fromDepartmentId ? deptMap.get(t.fromDepartmentId) ?? "—" : "—",
      toDepartmentName: t.toDepartmentId ? deptMap.get(t.toDepartmentId) ?? "—" : "—",
      fromRoomName: t.fromRoomId ? roomMap.get(t.fromRoomId) ?? "—" : "—",
      toRoomName: t.toRoomId ? roomMap.get(t.toRoomId) ?? "—" : "—",
    })),
  };
}
