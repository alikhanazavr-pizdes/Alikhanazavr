import type { ComponentProps } from "react";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 py-2 text-center font-medium transition-colors";
const KIND = {
  primary: "bg-accent text-on-accent hover:bg-ink",
  plain: "border border-line hover:border-ink",
} as const;

export const buttonClass = (kind: keyof typeof KIND) => `${BASE} ${KIND[kind]}`;

export function Button({ kind = "plain", className = "", ...props }: ComponentProps<"button"> & { kind?: keyof typeof KIND }) {
  return <button type="button" className={`${buttonClass(kind)} ${className}`} {...props} />;
}
