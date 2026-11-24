import { Lock } from "lucide-react";
import type { ReactNode } from "react";

/** A macOS-style browser window around a screenshot. */
export default function BrowserFrame({
  address,
  children,
  className = "",
}: {
  address: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl shadow-violet-500/10 dark:border-zinc-800 dark:bg-zinc-900 ${className}`}>
      <div className="flex h-10 items-center gap-3 border-b border-zinc-200 bg-zinc-50 px-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex gap-1.5">
          <span className="size-3 rounded-full bg-red-400" />
          <span className="size-3 rounded-full bg-amber-400" />
          <span className="size-3 rounded-full bg-emerald-400" />
        </div>
        <div className="mx-auto flex min-w-0 max-w-md flex-1 items-center justify-center gap-1.5 rounded-md bg-white px-3 py-1 text-xs text-zinc-500 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700">
          <Lock className="size-3 shrink-0" />
          <span className="truncate">{address.replace(/^https?:\/\//, "")}</span>
        </div>
        <div className="w-12" />
      </div>
      {children}
    </div>
  );
}
