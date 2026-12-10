"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, List } from "lucide-react";
import { cn } from "@/lib/utils";

type ContentsGroup = {
  label: string;
  entries: { id: string; label: string }[];
};

export function DocsContents({ title, groups }: { title: string; groups: ContentsGroup[] }) {
  const [active, setActive] = useState(groups[0]?.entries[0]?.id);
  const disclosure = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const sections = groups.flatMap(({ entries }) => entries.flatMap(({ id }) => {
      const section = document.getElementById(id);
      return section ? [section] : [];
    }));
    const first = sections[0];
    if (!first) return;
    let frame = 0;

    function update() {
      frame = 0;
      if (!first) return;
      const threshold = parseFloat(getComputedStyle(first).scrollMarginTop) + 18;
      let current = first;
      for (const section of sections) {
        if (section.getBoundingClientRect().top > threshold) break;
        current = section;
      }
      setActive(current.id);
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("hashchange", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, [groups]);

  const current = groups.flatMap(({ entries }) => entries).find(({ id }) => id === active);
  const navigation = (
    <nav aria-label={title} className="space-y-3">
      {groups.map(({ label, entries }) => (
        <div key={label}>
          <p className="px-2.5 pt-1 pb-1.5 text-xs font-semibold text-muted">{label}</p>
          <ul className="space-y-0.5">
            {entries.map(({ id, label: entryLabel }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={active === id ? "location" : undefined}
                  onClick={() => {
                    setActive(id);
                    if (disclosure.current) disclosure.current.open = false;
                  }}
                  className={cn(
                    "block rounded-lg border-s-2 px-2.5 py-1.5 text-sm leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    active === id
                      ? "border-primary bg-accent font-semibold text-primary"
                      : "border-transparent text-muted hover:bg-surface-muted hover:text-foreground",
                  )}
                >
                  {entryLabel}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <aside className="sticky top-[3.625rem] z-20 min-w-0 lg:top-20 lg:z-auto lg:self-start">
      <details ref={disclosure} className="group overflow-hidden rounded-xl border border-border bg-surface shadow-sm lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          <List className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="shrink-0 text-sm font-semibold">{title}</span>
          <span className="min-w-0 flex-1 truncate text-right text-xs text-muted">{current?.label}</span>
          <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="max-h-[min(52dvh,24rem)] overflow-y-auto border-t border-border p-2">
          {navigation}
        </div>
      </details>

      <div className="hidden max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-3 shadow-sm lg:block">
        <p className="mb-2 flex items-center gap-2 border-b border-border px-2.5 pt-1 pb-3 text-sm font-semibold">
          <List className="size-4 text-primary" aria-hidden="true" />
          {title}
        </p>
        {navigation}
      </div>
    </aside>
  );
}
