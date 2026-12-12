import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cn } from "@/lib/utils";

export const Label = React.forwardRef<
  React.ComponentRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & { required?: boolean }
>(({ className, required, children, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn("text-[12px] font-medium leading-none text-[#344054] dark:text-slate-300", className)}
    {...props}
  >
    {children}
    {required ? (
      <span aria-hidden="true" title="Required" className="ml-0.5 font-semibold text-critical">
        *
      </span>
    ) : null}
  </LabelPrimitive.Root>
));
Label.displayName = "Label";

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
  className,
}: {
  label?: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string | string[];
  children: React.ReactNode;
  className?: string;
}) {
  const errorText = Array.isArray(error) ? error[0] : error;
  return (
    <div className={cn("space-y-1.5", className)}>
      {label ? (
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor={htmlFor} required={required}>
            {label}
          </Label>
          {hint ? <span className="text-[11px] text-muted">{hint}</span> : null}
        </div>
      ) : null}
      {children}
      {errorText ? (
        <p className="text-[11px] font-medium text-critical" role="alert">
          {errorText}
        </p>
      ) : null}
    </div>
  );
}
