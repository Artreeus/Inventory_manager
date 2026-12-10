import { revokeCurrentSession } from "@/lib/auth/session";
import { requireUserOrThrow } from "@/lib/auth/guards";
import { assertSameOrigin, handleApiError, ok } from "@/lib/api";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUserOrThrow({ allowTemporaryPassword: true }).catch(() => null);
    await revokeCurrentSession();
    if (user) {
      await writeAudit({
        actorId: user.id,
        actorName: user.name,
        action: "LOGOUT",
        entityType: "Auth",
        entityId: user.id,
        summary: "Signed out via API",
      });
    }
    return ok({ loggedOut: true });
  } catch (error) {
    return handleApiError(error);
  }
}
