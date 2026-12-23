import type { ReactNode } from "react";

/** Errors are announced at once, hints politely. */
export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-md border bg-panel px-4 py-3 ${tone === "error" ? "border-accent" : "border-line"}`}
    >
      {children}
    </div>
  );
}
