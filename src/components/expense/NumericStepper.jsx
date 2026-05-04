import { cn } from "@/lib/utils";

function parseNum(raw) {
  const n = Number.parseFloat(String(raw ?? "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : 0;
}

/**
 * Google Pay–style − / + around a compact value field.
 */
export function NumericStepper({
  value,
  onChange,
  step,
  min = 0,
  max = null,
  decimals,
  suffix,
  disabled,
  error,
  "aria-label": ariaLabel,
}) {
  const dec = decimals ?? 2;
  const n = parseNum(value);
  const bump = (sign) => {
    const raw = Math.round((n + sign * step) * 10 ** dec) / 10 ** dec;
    let next = Math.max(min, raw);
    if (max != null) next = Math.min(max, next);
    onChange(next.toFixed(dec));
  };

  return (
    <div className="flex flex-col gap-1">
      <div
        className={cn(
          "flex items-center rounded-full border bg-white p-0.5 shadow-sm",
          error ? "border-red-300" : "border-zinc-200",
        )}
      >
        <button
          type="button"
          disabled={disabled || n - step < min - 1e-9}
          onClick={() => bump(-1)}
          aria-label={ariaLabel ? `${ariaLabel} decrease` : "Decrease"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-medium text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-30"
        >
          −
        </button>
        <input
          type="text"
          inputMode="decimal"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-invalid={error ? "true" : "false"}
          className="min-w-[3.5rem] max-w-[5.5rem] flex-1 border-0 bg-transparent px-1 text-center text-sm font-semibold text-zinc-900 outline-none focus:ring-0 disabled:opacity-50"
        />
        <button
          type="button"
          disabled={disabled || (max != null && n + step > max + 1e-9)}
          onClick={() => bump(1)}
          aria-label={ariaLabel ? `${ariaLabel} increase` : "Increase"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-medium text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-30"
        >
          +
        </button>
        {suffix ? (
          <span className="pr-2.5 pl-0.5 text-xs font-medium text-zinc-500">{suffix}</span>
        ) : null}
      </div>
      {error ? (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
