import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  pageCount,
  basePath,
  query,
  className,
}: {
  page: number;
  pageCount: number;
  basePath: string;
  query?: Record<string, string | number | undefined>;
  className?: string;
}) {
  if (pageCount <= 1) return null;

  function href(target: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }
    params.set("page", String(target));
    return `${basePath}?${params.toString()}`;
  }

  const pages: number[] = [];
  const start = Math.max(1, Math.min(page - 2, pageCount - 4));
  const end = Math.min(pageCount, start + 4);
  for (let i = start; i <= end; i += 1) pages.push(i);

  return (
    <nav className={cn("flex items-center justify-between gap-3 border-t border-border px-4 py-3", className)} aria-label="Pagination">
      <p className="text-[11px] text-muted">
        Page {page} of {pageCount}
      </p>
      <div className="flex items-center gap-1">
        <Link
          href={href(Math.max(1, page - 1))}
          aria-disabled={page <= 1}
          className={cn(
            "inline-flex size-7 items-center justify-center rounded-md border border-border text-muted transition-colors hover:bg-surface-muted",
            page <= 1 && "pointer-events-none opacity-40",
          )}
        >
          <ChevronLeft className="size-3.5" />
        </Link>
        {pages.map((value) => (
          <Link
            key={value}
            href={href(value)}
            aria-current={value === page ? "page" : undefined}
            className={cn(
              "inline-flex size-7 items-center justify-center rounded-md border text-[11px] tabular",
              value === page
                ? "border-primary bg-primary text-white"
                : "border-border text-muted transition-colors hover:bg-surface-muted",
            )}
          >
            {value}
          </Link>
        ))}
        <Link
          href={href(Math.min(pageCount, page + 1))}
          aria-disabled={page >= pageCount}
          className={cn(
            "inline-flex size-7 items-center justify-center rounded-md border border-border text-muted transition-colors hover:bg-surface-muted",
            page >= pageCount && "pointer-events-none opacity-40",
          )}
        >
          <ChevronRight className="size-3.5" />
        </Link>
      </div>
    </nav>
  );
}
