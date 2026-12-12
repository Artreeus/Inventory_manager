"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Check, ChevronsUpDown, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ComboboxOption = { value: string; label: string; hint?: string };

export function Combobox({
  name,
  options,
  defaultValue = "",
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "Nothing found.",
  disabled,
  required,
  id,
  allowCustom = false,
  customLabel,
  clearable = false,
  onChange,
}: {
  name: string;
  options: ComboboxOption[];
  defaultValue?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  allowCustom?: boolean;
  customLabel?: (query: string) => string;
  clearable?: boolean;
  onChange?: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState(defaultValue);
  const [prevDefault, setPrevDefault] = React.useState(defaultValue);
  const [query, setQuery] = React.useState("");

  if (prevDefault !== defaultValue) {
    setPrevDefault(defaultValue);
    setValue(defaultValue);
  }

  const selected = options.find((option) => option.value.toLowerCase() === value.toLowerCase());
  const displayLabel = selected?.label ?? (allowCustom && value ? value : undefined);
  const trimmedQuery = query.trim();

  const filtered = React.useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return options;
    return options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q));
  }, [options, trimmedQuery]);

  const hasExactMatch = React.useMemo(() => {
    if (!trimmedQuery) return true;
    const q = trimmedQuery.toLowerCase();
    return options.some((o) => o.value.toLowerCase() === q || o.label.toLowerCase() === q);
  }, [options, trimmedQuery]);

  function choose(next: string) {
    setValue(next);
    onChange?.(next);
    setOpen(false);
    setQuery("");
  }

  return (
    <div className="relative">
      <input type="hidden" name={name} value={value} required={required} />
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            className={cn(
              "flex h-9 w-full items-center justify-between gap-2 rounded-md border border-border-strong bg-surface px-3 text-left text-[13px] shadow-xs transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70",
              !displayLabel && "text-[#98a2b3]",
            )}
          >
            <span className="truncate">{displayLabel ?? placeholder}</span>
            <span className="flex shrink-0 items-center gap-1">
              {clearable && value && !disabled ? (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear selection"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    choose("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      event.stopPropagation();
                      choose("");
                    }
                  }}
                  className="inline-flex size-4 items-center justify-center rounded text-muted hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="size-3" />
                </span>
              ) : null}
              <ChevronsUpDown className="size-3.5 text-muted" />
            </span>
          </button>
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={4}
            className="z-[70] w-[var(--radix-popover-trigger-width)] min-w-[240px] overflow-hidden rounded-lg border border-border bg-surface shadow-xl"
          >
            <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
              <Search className="size-3.5 text-muted" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && allowCustom && trimmedQuery && !hasExactMatch && filtered.length === 0) {
                    event.preventDefault();
                    choose(trimmedQuery);
                  }
                }}
                placeholder={searchPlaceholder}
                className="h-6 w-full bg-transparent text-[13px] outline-none placeholder:text-[#98a2b3]"
              />
            </div>
            <div className="max-h-64 overflow-y-auto p-1">
              {allowCustom && trimmedQuery && !hasExactMatch ? (
                <button
                  type="button"
                  onClick={() => choose(trimmedQuery)}
                  className="mb-1 flex w-full items-center gap-2 rounded-md border border-primary/25 bg-primary/5 px-2 py-1.5 text-left text-[12.5px] font-medium text-primary transition-colors hover:bg-primary/10"
                >
                  <Plus className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {customLabel ? customLabel(trimmedQuery) : `Use "${trimmedQuery}"`}
                  </span>
                </button>
              ) : null}
              {filtered.length === 0 ? (
                allowCustom && trimmedQuery ? null : (
                  <p className="px-2.5 py-3 text-xs text-muted">{emptyText}</p>
                )
              ) : (
                filtered.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => choose(option.value)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-surface-muted"
                  >
                    <span className="flex size-4 items-center justify-center">
                      {value.toLowerCase() === option.value.toLowerCase() ? (
                        <Check className="size-3.5 text-primary" />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.hint ? <span className="block truncate text-[11px] text-muted">{option.hint}</span> : null}
                    </span>
                  </button>
                ))
              )}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  );
}
