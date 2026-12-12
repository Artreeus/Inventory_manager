import { assetScopeWhere, employeeScopeWhere, requireUserOrThrow, ticketScopeWhere } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { handleApiError, ok } from "@/lib/api";
import { assetImageUrl } from "@/lib/asset-image";

export const dynamic = "force-dynamic";

type Result = {
  id: string;
  label: string;
  sublabel?: string;
  meta?: string;
  badge?: string;
  badgeKind?: "asset" | "ticket" | "org";
  imageUrl?: string | null;
  categoryCode?: string;
  href: string;
};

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
            {
              OR: [
                { assetTag: like },
                { name: like },
                { serialNumber: like },
                { brand: like },
                { model: like },
                { manufacturer: like },
                { supplier: like },
              ],
            },
          ],
        },
        take: 6,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          assetTag: true,
          name: true,
          brand: true,
          model: true,
          manufacturer: true,
          status: true,
          updatedAt: true,
          category: { select: { code: true, name: true } },
          room: { select: { number: true } },
        },
      }),
      prisma.serviceTicket.findMany({
        where: {
          AND: [
            ticketScopeWhere(user),
            { OR: [{ ticketNumber: like }, { title: like }, { description: like }] },
          ],
        },
        take: 6,
        orderBy: { submittedAt: "desc" },
        select: {
          id: true,
          ticketNumber: true,
          title: true,
          status: true,
          priority: true,
          requester: { select: { name: true } },
          category: { select: { name: true } },
        },
      }),
      canReadEmployees
        ? prisma.employeeProfile.findMany({
            where: {
              AND: [
                employeeScopeWhere(user),
                {
                  OR: [
                    { employeeCode: like },
                    { jobTitle: like },
                    { user: { is: { name: like } } },
                    { user: { is: { email: like } } },
                    { department: { is: { name: like } } },
                  ],
                },
              ],
            },
            take: 6,
            orderBy: { employeeCode: "asc" },
            select: {
              id: true,
              employeeCode: true,
              jobTitle: true,
              user: { select: { name: true } },
              department: { select: { name: true } },
              wing: { select: { name: true } },
            },
          })
        : Promise.resolve([]),
      canReadOrg
        ? prisma.wing.findMany({
            where: { OR: [{ name: like }, { code: like }] },
            take: 4,
            orderBy: { sortOrder: "asc" },
            select: { id: true, name: true, code: true },
          })
        : Promise.resolve([]),
      canReadOrg
        ? prisma.department.findMany({
            where: { OR: [{ name: like }, { code: like }] },
            take: 4,
            orderBy: { name: "asc" },
            select: { id: true, name: true, code: true, wing: { select: { name: true } } },
          })
        : Promise.resolve([]),
      canReadOrg
        ? prisma.room.findMany({
            where: { OR: [{ name: like }, { number: like }, { building: like }] },
            take: 4,
            orderBy: { number: "asc" },
            select: { id: true, name: true, number: true, department: { select: { name: true } } },
          })
        : Promise.resolve([]),
    ]);

    const assetIds = assets.map((a) => a.id);
    const assetsWithImages = assetIds.length
      ? await prisma.asset.findMany({
          where: { id: { in: assetIds }, imageKey: { not: null } },
          select: { id: true },
        })
      : [];
    const imageIdSet = new Set(assetsWithImages.map((a) => a.id));

    const data: Record<string, Result[]> = {
      assets: assets.map((asset) => ({
        id: asset.id,
        label: asset.name,
        meta: asset.assetTag,
        sublabel: [
          asset.category.name,
          asset.manufacturer ?? asset.brand,
          asset.room?.number ? `Room ${asset.room.number}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        badge: asset.status,
        badgeKind: "asset",
        imageUrl: imageIdSet.has(asset.id) ? assetImageUrl(asset.id, asset.updatedAt) : null,
        categoryCode: asset.category.code,
        href: `/assets/${asset.id}`,
      })),
      tickets: tickets.map((ticket) => ({
        id: ticket.id,
        label: ticket.title,
        meta: ticket.ticketNumber,
        sublabel: [ticket.requester.name, ticket.category.name].filter(Boolean).join(" · "),
        badge: ticket.status,
        badgeKind: "ticket",
        href: `/tickets/${ticket.id}`,
      })),
      employees: employees.map((employee) => ({
        id: employee.id,
        label: employee.user.name,
        meta: employee.employeeCode,
        sublabel: [employee.jobTitle, employee.department?.name, employee.wing?.name]
          .filter(Boolean)
          .join(" · "),
        href: `/employees/${employee.id}`,
      })),
      organisation: [
        ...wings.map((wing) => ({
          id: `wing-${wing.id}`,
          label: wing.name,
          meta: wing.code,
          sublabel: "Wing",
          badge: "Wing",
          badgeKind: "org" as const,
          href: `/organisation/wings?highlight=${wing.id}`,
        })),
        ...departments.map((department) => ({
          id: `department-${department.id}`,
          label: department.name,
          meta: department.code,
          sublabel: department.wing.name,
          badge: "Department",
          badgeKind: "org" as const,
          href: `/organisation/departments?highlight=${department.id}`,
        })),
        ...rooms.map((room) => ({
          id: `room-${room.id}`,
          label: room.name,
          meta: `Room ${room.number}`,
          sublabel: room.department.name,
          badge: "Room",
          badgeKind: "org" as const,
          href: `/organisation/rooms?highlight=${room.id}`,
        })),
      ],
    };

    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
