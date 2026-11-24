import { Info, Languages, Moon, Search, Sun, Swords, Trophy } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from "react-router";
import { useI18n } from "../i18n";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
    isActive
      ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white"
      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-white"
  }`;

const iconBtn =
  "rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white";

export function Logo() {
  const { t } = useI18n();
  return (
    <Link to="/" className="group flex items-center gap-2 shrink-0">
      <span className="text-2xl transition-transform group-hover:rotate-12 group-hover:scale-110">🫠</span>
      <span className="text-lg font-bold tracking-tight">Slop Arena</span>
      <span className="hidden sm:inline rounded-md bg-linear-to-r from-violet-600 to-fuchsia-500 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
        {t.common.beta}
      </span>
    </Link>
  );
}

function ThemeToggle() {
  const { t } = useI18n();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {}
    setDark(next);
  };
  return (
    <button onClick={toggle} className={iconBtn} aria-label={dark ? t.common.toLight : t.common.toDark} title={dark ? t.common.toLight : t.common.toDark}>
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

function LangToggle() {
  const { lang, t, setLang } = useI18n();
  return (
    <button
      onClick={() => setLang(lang === "en" ? "fr" : "en")}
      className={`${iconBtn} inline-flex items-center gap-1 text-xs font-semibold`}
      aria-label={t.common.otherLangLabel}
      title={t.common.otherLangLabel}
    >
      <Languages className="size-4" />
      {t.common.otherLang}
    </button>
  );
}

function SearchBox({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  useEffect(() => setQ(params.get("q") ?? ""), [params]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/");
  };
  return (
    <form onSubmit={submit} className={`relative ${className}`} role="search">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t.common.searchPlaceholder}
        aria-label={t.common.searchLabel}
        className="w-full rounded-xl border border-zinc-200 bg-zinc-50/80 py-1.5 pl-9 pr-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-500/10 dark:border-zinc-800 dark:bg-zinc-900/80 dark:focus:border-violet-500 dark:focus:bg-zinc-900"
      />
    </form>
  );
}

export default function Layout() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/70 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-zinc-950/70">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
          <Logo />
          <SearchBox className="hidden md:block w-72 lg:w-96" />
          <nav className="ml-auto flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              <Trophy className="size-4" />
              <span className="hidden sm:inline">{t.common.leaderboard}</span>
            </NavLink>
            <NavLink to="/play" className={navClass}>
              <Swords className="size-4" />
              <span className="hidden sm:inline">{t.common.play}</span>
            </NavLink>
            <NavLink to="/about" className={navClass}>
              <Info className="size-4" />
              <span className="hidden sm:inline">{t.common.about}</span>
            </NavLink>
            <LangToggle />
            <ThemeToggle />
          </nav>
        </div>
        <div className="px-4 pb-3 md:hidden">
          <SearchBox />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-zinc-500 sm:flex-row sm:items-center sm:justify-between dark:text-zinc-400">
          <p>
            {t.common.footerBuilt} <span className="text-zinc-400 dark:text-zinc-500">{t.common.footerYes}</span>
          </p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <span>{t.common.footerDesign}</span>
            <Link to="/about" className="font-medium text-violet-600 hover:underline dark:text-violet-400">
              {t.common.footerRemove}
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
