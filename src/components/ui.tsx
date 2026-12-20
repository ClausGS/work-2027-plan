"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

export function Button({
  children,
  variant = "secondary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}) {
  return (
    <button
      {...props}
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 rounded-[2px] border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" ? "h-7 px-2 text-[12px]" : "h-9 px-3.5 text-[13px]",
        variant === "primary" &&
          "border-ink bg-ink text-sheet hover:border-ink/85 hover:bg-ink/85",
        variant === "secondary" &&
          "border-rule bg-sheet text-ink hover:border-ink/30 hover:bg-paper",
        variant === "ghost" && "border-transparent text-ink hover:bg-ink/6",
        variant === "danger" &&
          "border-accent/35 bg-accent-soft/60 text-accent hover:bg-accent-soft",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      {...props}
      aria-label={label}
      title={label}
      className={clsx(
        "inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-transparent text-muted transition-colors hover:border-rule hover:bg-sheet hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function StatusDot({ color }: { color: string }) {
  return (
    <span
      className="inline-block size-[7px] rounded-full"
      style={{ backgroundColor: color }}
    />
  );
}

export function Progress({
  value,
  color = "var(--color-ink)",
  className,
}: {
  value: number;
  color?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={clsx("h-[4px] w-full overflow-hidden rounded-full bg-ink/8", className)}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-[width] duration-300"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function AutoTextarea({
  className,
  minRows = 1,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { minRows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [props.value]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      className={clsx("resize-none overflow-hidden", className)}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx("block", className)}>
      <span className="mb-1.5 block text-[11px] font-medium tracking-[0.02em] text-muted">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-[11px] leading-snug text-muted/80">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputClass =
  "w-full rounded-[2px] border border-rule bg-sheet px-2.5 py-1.5 text-[13px] text-ink placeholder:text-muted/60 focus:border-ink/40 focus:outline-none focus:ring-0";

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex rounded-[2px] border border-rule bg-paper/60 p-[2px]"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={clsx(
            "rounded-[1px] px-2.5 py-1 text-[12px] transition-colors",
            value === option.value
              ? "bg-sheet text-ink shadow-[0_1px_0_rgba(21,24,26,0.04)]"
              : "text-muted hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  width = "440px",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/25 p-4 pt-[10vh] backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full rounded-[3px] border border-rule bg-sheet shadow-[0_18px_60px_rgba(21,24,26,0.18)]"
        style={{ maxWidth: width }}
      >
        <div className="flex items-start justify-between border-b border-rule px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
            {description ? (
              <p className="mt-1 max-w-[42ch] text-[12px] leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X size={15} />
          </IconButton>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function DangerButton({
  onConfirm,
  children,
  className,
  label,
}: {
  onConfirm: () => void;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 3200);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      aria-label={label}
      className={clsx(
        "inline-flex h-8 items-center gap-1.5 rounded-[2px] border px-2 text-[12px] transition-colors",
        armed
          ? "border-accent/40 bg-accent-soft text-accent"
          : "border-transparent text-muted hover:border-accent/30 hover:bg-accent-soft/50 hover:text-accent",
        className,
      )}
      onClick={() => {
        if (armed) onConfirm();
        else setArmed(true);
      }}
    >
      {armed ? "Delete this?" : children}
    </button>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[46ch] px-6 py-16 text-center">
      <div className="mx-auto mb-4 h-px w-10 bg-rule" />
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
