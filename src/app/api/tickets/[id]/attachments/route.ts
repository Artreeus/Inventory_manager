import { prisma } from "@/lib/prisma";
import { assertPermission, canAccessTicket, requireUserOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, created, handleApiError, ok, parseMultipart } from "@/lib/api";
import { deleteStoredFile, maxUploadBytes, saveUpload, UploadError } from "@/lib/storage";
import { UPLOAD_FORM_OVERHEAD } from "@/lib/upload-limits";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUserOrThrow();
    const { id } = await params;
    if (!(await canAccessTicket(user, id))) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found or outside your access scope.");
    }
    const items = await prisma.ticketAttachment.findMany({
      where: { ticketId: id },
      orderBy: { createdAt: "desc" },
      include: { uploadedBy: { select: { id: true, name: true } } },
    });
    return ok(items);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireUserOrThrow();
    assertPermission(user, [PERMISSIONS.TICKET_COMMENT_PUBLIC, PERMISSIONS.TICKET_UPDATE, PERMISSIONS.TICKET_CREATE]);
    const { id } = await params;
    if (!(await canAccessTicket(user, id))) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found or outside your access scope.");
    }

    const maxBytes = await maxUploadBytes();
    const formData = await parseMultipart(request, maxBytes + UPLOAD_FORM_OVERHEAD);
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ApiError(400, "MISSING_FILE", "Attach a valid file.");
    }

    let stored;
    try {
      stored = await saveUpload(file, maxBytes);
    } catch (err) {
      if (err instanceof UploadError) throw new ApiError(422, "INVALID_FILE", err.message);
      throw err;
    }

    const attachment = await prisma.$transaction(async (tx) => {
      const record = await tx.ticketAttachment.create({
        data: {
          ticketId: id,
          name: stored.name,
          storageKey: stored.storageKey,
          mimeType: stored.mimeType,
          size: stored.size,
          uploadedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "TICKET_ATTACHMENT_UPLOADED",
          entityType: "ServiceTicket",
          entityId: id,
          summary: `Uploaded attachment ${stored.name} (${stored.size} bytes).`,
        },
      });
      return record;
    }).catch(async (error) => {
      await deleteStoredFile(stored.storageKey);
      throw error;
    });

    return created(attachment);
  } catch (error) {
    return handleApiError(error);
  }
}
