import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  disabled,
  asChild = false,
  children,
  ...props
}) {
  const Comp = asChild ? Slot : "button";
  const variants = {
    primary:
      "bg-[var(--color-brand)] text-white shadow-sm hover:bg-[var(--color-brand-dark)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] disabled:opacity-50",
    secondary:
      "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400 disabled:opacity-50",
    ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
  };
  const sizes = {
    sm: "h-9 rounded-lg px-3 text-sm",
    md: "h-11 rounded-xl px-4 text-sm font-medium",
    lg: "h-12 rounded-xl px-5 text-base font-medium",
  };
  return (
    <Comp
      type={asChild ? undefined : type}
      disabled={asChild ? undefined : disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-colors",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}
