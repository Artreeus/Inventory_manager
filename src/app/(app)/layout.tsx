import { requireUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(undefined, { allowTemporaryPassword: true });
  const unreadCount = await prisma.notification.count({
    where: { userId: user.id, readAt: null, channel: { not: "EMAIL" } },
  });

  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        roles: user.roles,
        permissions: user.permissions,
        employee: user.employee
          ? {
              employeeCode: user.employee.employeeCode,
              jobTitle: user.employee.jobTitle,
              wing: { name: user.employee.wing.name },
            }
          : null,
      }}
      unreadCount={unreadCount}
    >
      {children}
    </AppShell>
  );
}
