import { cn } from "@/lib/utils";

export function Label({ className, htmlFor, children, ...props }) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "mb-1.5 block text-sm font-medium text-zinc-700",
        className,
      )}
      {...props}
    >
      {children}
    </label>
  );
}
