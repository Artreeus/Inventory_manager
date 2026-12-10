import { assetScopeWhere, employeeScopeWhere, requireUserOrThrow, ticketScopeWhere } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { handleApiError, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

type Result = { id: string; label: string; sublabel?: string; href: string };

export async function GET(request: Request) {
  try {
    const user = await requireUserOrThrow();
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
    if (q.length < 2) {
      return ok({ assets: [], tickets: [], employees: [], organisation: [] });
    }

    const like = { contains: q, mode: "insensitive" as const };
    const canReadEmployees = hasPermission(user.permissions, [
      PERMISSIONS.EMPLOYEE_READ_ALL,
      PERMISSIONS.EMPLOYEE_READ_WING,
      PERMISSIONS.EMPLOYEE_READ_SELF,
    ]);
    const canReadOrg = hasPermission(user.permissions, PERMISSIONS.ORG_READ);

    const [assets, tickets, employees, wings, departments, rooms] = await Promise.all([
      prisma.asset.findMany({
        where: {
          AND: [
            assetScopeWhere(user),
            { OR: [{ assetTag: like }, { name: like }, { serialNumber: like }, { brand: like }, { model: like }] },
          ],
        },
        take: 5,
        orderBy: { updatedAt: "desc" },
        select: { id: true, assetTag: true, name: true, status: true, room: { select: { number: true } } },
      }),
      prisma.serviceTicket.findMany({
        where: {
          AND: [
            ticketScopeWhere(user),
            { OR: [{ ticketNumber: like }, { title: like }, { description: like }] },
          ],
        },
        take: 5,
        orderBy: { submittedAt: "desc" },
        select: { id: true, ticketNumber: true, title: true, status: true, requester: { select: { name: true } } },
      }),
      canReadEmployees
        ? prisma.employeeProfile.findMany({
            where: {
              AND: [
                employeeScopeWhere(user),
                { OR: [{ employeeCode: like }, { user: { is: { name: like } } }, { user: { is: { email: like } } }] },
              ],
            },
            take: 5,
            orderBy: { employeeCode: "asc" },
            select: { id: true, employeeCode: true, jobTitle: true, user: { select: { name: true } }, department: { select: { name: true } } },
          })
        : Promise.resolve([]),
      canReadOrg
        ? prisma.wing.findMany({ where: { OR: [{ name: like }, { code: like }] }, take: 3, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, code: true } })
        : Promise.resolve([]),
      canReadOrg
        ? prisma.department.findMany({
            where: { OR: [{ name: like }, { code: like }] },
            take: 3,
            orderBy: { name: "asc" },
            select: { id: true, name: true, wing: { select: { name: true } } },
          })
        : Promise.resolve([]),
      canReadOrg
        ? prisma.room.findMany({
            where: { OR: [{ name: like }, { number: like }, { building: like }] },
            take: 3,
            orderBy: { number: "asc" },
            select: { id: true, name: true, number: true, department: { select: { name: true } } },
          })
        : Promise.resolve([]),
    ]);

    const data: Record<string, Result[]> = {
      assets: assets.map((asset) => ({
        id: asset.id,
        label: `${asset.assetTag} — ${asset.name}`,
        sublabel: asset.room?.number ? `Room ${asset.room.number}` : asset.status,
        href: `/assets/${asset.id}`,
      })),
      tickets: tickets.map((ticket) => ({
        id: ticket.id,
        label: `${ticket.ticketNumber} — ${ticket.title}`,
        sublabel: `${ticket.requester.name} · ${ticket.status}`,
        href: `/tickets/${ticket.id}`,
      })),
      employees: employees.map((employee) => ({
        id: employee.id,
        label: employee.user.name,
        sublabel: `${employee.employeeCode}${employee.jobTitle ? ` · ${employee.jobTitle}` : ""}${employee.department?.name ? ` · ${employee.department.name}` : ""}`,
        href: `/employees/${employee.id}`,
      })),
      organisation: [
        ...wings.map((wing) => ({ id: `wing-${wing.id}`, label: wing.name, sublabel: `Wing · ${wing.code}`, href: `/organisation/wings?highlight=${wing.id}` })),
        ...departments.map((department) => ({
          id: `department-${department.id}`,
          label: department.name,
          sublabel: `Department · ${department.wing.name}`,
          href: `/organisation/departments?highlight=${department.id}`,
        })),
        ...rooms.map((room) => ({
          id: `room-${room.id}`,
          label: `${room.number} — ${room.name}`,
          sublabel: `Room · ${room.department.name}`,
          href: `/organisation/rooms?highlight=${room.id}`,
        })),
      ],
    };

    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
