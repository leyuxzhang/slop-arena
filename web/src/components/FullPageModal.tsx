import { EyeOff, X } from "lucide-react";
import { useEffect } from "react";
import { host, shot } from "../api";
import { useI18n } from "../i18n";

/** Overlay showing a full-page screenshot you can scroll through. */
export default function FullPageModal({ slug, origin, onClose }: { slug: string; origin: string; onClose: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-zinc-950/60 p-3 backdrop-blur-sm sm:p-8"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${t.play.modalTitle}: ${host(origin)}`}
    >
      <div
        className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
          <span className="truncate text-sm font-medium">{t.play.modalTitle}</span>
          <button
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
            onClick={onClose}
            autoFocus
            aria-label={t.play.close}
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto">
          <img src={shot(slug, "full")} alt={t.play.modalTitle} className="block w-full" />
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 px-4 py-2 text-xs text-zinc-500 dark:border-zinc-800">
          <span>
            {t.play.enterPre} <span className="kbd">Esc</span> {t.play.escPost}
          </span>
          <span className="inline-flex items-center gap-1 text-right">
            <EyeOff className="size-3 shrink-0" /> {t.play.nameHidden}
          </span>
        </div>
      </div>
    </div>
  );
}
