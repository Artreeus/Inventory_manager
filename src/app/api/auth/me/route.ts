import { requireUserOrThrow } from "@/lib/auth/guards";
import { handleApiError, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUserOrThrow();
    return ok(user);
  } catch (error) {
    return handleApiError(error);
  }
}
