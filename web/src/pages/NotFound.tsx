import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { useI18n } from "../i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center">
      <p className="text-gradient text-8xl font-black">404</p>
      <p className="text-xl font-bold">{t.notFound.title}</p>
      <p className="text-zinc-500 dark:text-zinc-400">{t.notFound.text}</p>
      <Link to="/" className="btn-primary">
        <ArrowLeft className="size-4" /> {t.common.backToLeaderboard}
      </Link>
    </div>
  );
}
