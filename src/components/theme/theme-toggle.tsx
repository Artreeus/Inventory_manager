"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme, type ThemeMode } from "./theme-provider";
import { cn } from "@/lib/utils";

const MODES: { value: ThemeMode; icon: typeof Sun; key: "themeLight" | "themeDark" | "themeSystem" }[] = [
  { value: "light", icon: Sun, key: "themeLight" },
  { value: "dark", icon: Moon, key: "themeDark" },
  { value: "system", icon: Monitor, key: "themeSystem" },
];

export function ThemeToggle({
  inverse = false,
  className,
}: {
  inverse?: boolean;
  className?: string;
}) {
  const tc = useTranslations("common");
  const { theme, resolvedTheme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={tc("theme")}
          title={tc("theme")}
          className={cn(
            "relative inline-flex size-8 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
            inverse
              ? "border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              : "border-border bg-surface text-muted hover:bg-surface-muted hover:text-foreground",
            className,
          )}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={resolvedTheme}
              initial={{ opacity: 0, rotate: -35, scale: 0.78 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 35, scale: 0.78 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center justify-center"
            >
              {resolvedTheme === "dark" ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
            </motion.span>
          </AnimatePresence>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel>{tc("theme")}</DropdownMenuLabel>
        {MODES.map((item) => {
          const Icon = item.icon;
          const active = theme === item.value;
          return (
            <DropdownMenuItem
              key={item.value}
              onSelect={() => setTheme(item.value)}
              className={cn(active && "bg-surface-muted font-medium text-foreground")}
            >
              <Icon className={cn("size-3.5", active && "text-primary")} />
              <span className="flex-1">{tc(item.key)}</span>
              {active ? <Check className="size-3.5 text-primary" /> : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
