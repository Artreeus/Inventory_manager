"use client";

import { useEffect, useId, useState } from "react";
import { Check, Code2, Copy, Maximize2, Minimize2, RotateCcw, Workflow, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme/theme-provider";
import { cn } from "@/lib/utils";
import styles from "./mermaid-viewer.module.css";

export function MermaidViewer({
  chart,
  title,
  height = 420,
}: {
  chart: string;
  title?: string;
  height?: number;
}) {
  const reactId = useId().replace(/:/g, "");
  const { resolvedTheme } = useTheme();
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showSource, setShowSource] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function renderDiagram() {
      try {
        const mermaid = (await import("mermaid")).default;
        const dark = resolvedTheme === "dark";
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          themeVariables: dark
            ? {
                darkMode: true,
                background: "#0d1424",
                primaryColor: "#172238",
                primaryTextColor: "#eef2f6",
                primaryBorderColor: "#6382ff",
                lineColor: "#94a3b8",
                secondaryColor: "#111827",
                tertiaryColor: "#0d1424",
                mainBkg: "#172238",
                secondBkg: "#111827",
                clusterBkg: "#111827",
                clusterBorder: "#32415c",
                edgeLabelBackground: "#111827",
                textColor: "#eef2f6",
                nodeTextColor: "#eef2f6",
                titleColor: "#eef2f6",
                fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
                fontSize: "12px",
              }
            : {
                darkMode: false,
                primaryColor: "#eef1fd",
                primaryTextColor: "#171a21",
                primaryBorderColor: "#3450d3",
                lineColor: "#667085",
                secondaryColor: "#f6f7f9",
                tertiaryColor: "#ffffff",
                fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
                fontSize: "12px",
              },
        });
        const { svg: rendered } = await mermaid.render(`mmd_${reactId}_${Date.now()}`, chart);
        if (active) {
          setSvg(rendered);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not render diagram.");
        }
      }
    }
    void renderDiagram();
    return () => {
      active = false;
    };
  }, [chart, reactId, resolvedTheme]);

  useEffect(() => {
    if (!expanded) return;
    function exit(event: KeyboardEvent) {
      if (event.key === "Escape") setExpanded(false);
    }
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [expanded]);

  async function copySource() {
    try {
      await navigator.clipboard.writeText(chart);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div
      className={
        expanded
          ? "fixed inset-2 z-50 flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_0_0_100vmax_#050914cc] sm:inset-6"
          : "overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
      }
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#8ba4ea26] bg-[#111b30] px-3.5 py-2.5 text-white">
        <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#e6ecff]">
          <Workflow className="size-4 shrink-0 text-[#a7e3da]" aria-hidden="true" />
          {title ?? "Diagram"}
        </span>
        <div role="group" aria-label="Diagram controls" className="flex flex-wrap items-center gap-0.5 rounded-lg border border-white/12 bg-white/5 px-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-white/65 hover:bg-white/10 hover:text-white"
            onClick={() => setZoom((z) => Math.max(0.4, Math.round((z - 0.15) * 100) / 100))}
            aria-label="Zoom out"
          >
            <ZoomOut className="size-3.5" />
          </Button>
          <span className="min-w-[42px] text-center font-mono text-[10.5px] text-white/55 tabular">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-white/65 hover:bg-white/10 hover:text-white"
            onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.15) * 100) / 100))}
            aria-label="Zoom in"
          >
            <ZoomIn className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-white/65 hover:bg-white/10 hover:text-white"
            onClick={() => setZoom(1)}
            aria-label="Reset zoom"
          >
            <RotateCcw className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-white/65 hover:bg-white/10 hover:text-white"
            onClick={copySource}
            aria-label="Copy Mermaid source"
          >
            {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-white/65 hover:bg-white/10 hover:text-white"
            onClick={() => setShowSource((v) => !v)}
            aria-label="Toggle source"
            aria-pressed={showSource}
          >
            <Code2 className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-white/65 hover:bg-white/10 hover:text-white"
            onClick={() => setExpanded((v) => !v)}
            aria-label="Toggle fullscreen"
            aria-pressed={expanded}
          >
            {expanded ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </Button>
        </div>
      </div>

      {showSource ? (
        <pre className="max-h-[480px] overflow-auto bg-[#080c14] p-4 font-mono text-[11px] leading-5 text-[#e4e7ec]">
          {chart}
        </pre>
      ) : error ? (
        <div className="space-y-2 p-4">
          <p className="text-xs text-critical">{error}</p>
          <pre className="overflow-auto rounded bg-surface-muted p-3 font-mono text-[11px]">{chart}</pre>
        </div>
      ) : !svg ? (
        <div role="status" style={{ height }} className="diagram-canvas flex items-center justify-center gap-2 text-xs text-muted">
          <span className="size-2 rounded-full bg-primary motion-safe:animate-pulse" aria-hidden="true" />
          Rendering diagram…
        </div>
      ) : (
        <div
          style={{ height: expanded ? undefined : height }}
          className={cn("diagram-canvas min-h-0 overflow-auto p-4 sm:p-5", expanded && "flex-1", styles.reveal)}
        >
          <div
            style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }}
            className="inline-block min-w-full [&_svg]:h-auto [&_svg]:max-w-none"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      )}
    </div>
  );
}
