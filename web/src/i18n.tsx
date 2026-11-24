// Translations: every text shown on the site, in English and French.
// To change a wording, edit it here. Both languages must have the same keys
// (TypeScript checks this: `fr` has to match the shape of `en`).
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";

export type Lang = "en" | "fr";

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const en = {
  locale: "en-GB",
  pageTitle: "Slop Arena 🫠 Rank the internet's most AI-looking websites",
  common: {
    beta: "Beta",
    leaderboard: "Leaderboard",
    play: "Play",
    about: "About",
    searchPlaceholder: "Search sites, vibes, gradients...",
    searchLabel: "Search sites",
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
    otherLang: "FR",
    otherLangLabel: "Version française",
    footerBuilt: "Built with 💜, Inter, Lucide icons and an unreasonable number of gradients.",
    footerYes: "Yes, we know.",
    footerDesign: "We judge design only, never the businesses.",
    footerRemove: "Remove my site",
    pts: "pts",
    backToLeaderboard: "Back to the leaderboard",
  },
  home: {
    badgeNew: "New",
    badgeText: "Powered by 100% organic human judgment",
    title: ["Find the internet's most ", "AI-looking", " website"],
    subtitle: ["Two screenshots. One question: which one screams ", "\"generated in 5 minutes\"", "? Vote, and watch the slop rise to the top. Seamlessly. ✨"],
    start: "Start judging",
    viewLeaderboard: "View leaderboard",
    statContenders: "contenders",
    statVotes: "votes cast",
    statCookies: "cookies 🍪",
    loadError: "Something went wrong loading the leaderboard.",
    noVotesTitle: "No votes yet. Be the first human in the loop!",
    noVotesText: (n: number) => `All ${n} sites are tied at 1500 points. Judge a few pairs and the leaderboard comes alive.`,
    castFirst: "Cast the first vote",
    contendersTitle: "The contenders",
    contendersSub: (n: number) => `${n} sites, hand-picked`,
    hallTitle: "Hall of Slop",
    hallSub: "The most AI-looking websites, as voted by humans",
    trendingTitle: "Trending slop",
    trendingSub: "Updated live, every vote counts",
    peakSlop: "👑 Peak slop",
    picks: (n: number) => `${n} ${plural(n, "pick", "picks")}`,
    slopRate: (p: number) => `${p}% slop rate`,
    results: (n: number) => `${n} ${plural(n, "result", "results")} for`,
    clearSearch: "Clear search",
    noResults: "No site matches. Even our AI couldn't hallucinate one.",
  },
  play: {
    round: (n: number) => `Round ${n}`,
    question: ["Which one looks ", "more AI-made", "?"],
    sub: "Trust your gut. Purple gradients are a strong signal.",
    skip: "Can't decide",
    tryAnother: "Try another pair",
    hintPick: "to pick",
    hintSkip: "to skip",
    hintJudge: "Judge the design only: layout, colours, wording, that unmistakable glow ✨",
    hover: "🫠 This one is slop",
    peak: "✨ Peak slop",
    thisOne: "This one",
    fullPage: "Full page",
    pickAria: (l: string) => `Pick option ${l} as more AI-looking`,
    shotAlt: (l: string) => `Screenshot of website ${l}`,
    errSlowDown: "Whoa, slow down a little! Take a breath and try again.",
    errExpired: "This pair expired. Load a new one.",
    errAlready: "You already voted on this pair.",
    errGeneric: "Something went wrong. Try another pair.",
    complete: "complete!",
    judged: (pairs: number, votes: number, skips: number) =>
      `You judged ${pairs} pairs: ${votes} ${plural(votes, "vote", "votes")}${skips ? `, ${skips} skipped` : ""}.`,
    session: (n: number) => ` That's ${n} votes this session. Absolute legend.`,
    picksTitle: "🫠 Your slop picks this round",
    boostPre: "🏆 Biggest boost:",
    boostPost: (pts: string) => `gained ${pts} pts from your vote.`,
    another: "Play another round",
    seeLeaderboard: "See the leaderboard",
    enterPre: "Press",
    enterPost: "for another round",
    modalTitle: "Full page preview",
    close: "Close",
    escPost: "to close",
    nameHidden: "Site name revealed after you vote",
  },
  site: {
    notFoundTitle: "This site is not in the arena",
    notFoundText: "Maybe it was removed, or it was never slop enough.",
    rankPill: (r: number, total: number) => `Rank #${r} of ${total}`,
    top10: "🔥 Top 10 slop",
    detector: (s: number) => `🤖 Detector score ${s}`,
    visit: "Visit site",
    captured: (d: string | null) => (d ? `📸 Captured on ${d}` : "📸 Captured at an unknown date"),
    capturedRest: " · desktop 1440px · cookie banners refused. The site may have changed since.",
    screenshotAlt: (h: string) => `Full-page screenshot of ${h}`,
    rating: "Rating",
    rank: "Rank",
    picked: "Picked",
    spared: "Spared",
    meter: "Slop meter",
    noVotes: "no votes yet",
    meterHelp: "How often voters picked it as the more AI-looking one.",
    beat: "Judged sloppier than",
    lost: "Judged less sloppy than",
    nobody: "Nobody yet. 🦗",
    reportOpen: "Report this site",
    reportSentTitle: "✅ Report received",
    reportSentText: "Thanks! We'll look at it shortly.",
    reasons: {
      owner: "🙋 This is my site, please remove it",
      broken: "🖼️ The screenshot is broken or outdated",
      offensive: "🚫 Offensive or inappropriate content",
      other: "💬 Something else",
    },
    notePlaceholder: "Details (optional). If you want an answer, leave a way to reach you.",
    send: "Send report",
    sending: "Sending…",
    cancel: "Cancel",
    reportError: "Could not send the report. Please try again.",
  },
  about: {
    badge: "🫠 About Slop Arena",
    title: ["Revolutionizing how the world ", "ranks AI-looking websites"],
    sub: "A game about a very 2020s look: the purple gradient, the glowing button, the \"unlock your potential in a few clicks\" headline. Yes, this page looks like that on purpose.",
    features: [
      { emoji: "🧠", title: "Human-powered", text: "No model decides what slop is. You do." },
      { emoji: "⚡", title: "Blazing fast", text: "Votes count instantly. The leaderboard updates live." },
      { emoji: "🔒", title: "Privacy-first", text: "No account, no cookies, no tracking. Really." },
    ],
    // **bold** and [link text](/path) are supported in these texts
    blocks: [
      {
        emoji: "🔍",
        title: "Where do the websites come from?",
        text: "We start from Google's public list of websites that Chrome users in France visit (the Chrome UX Report), skip the famous ones, and keep sites that are known but not big. A script checks each homepage for traces of AI site builders and their default styling, a human picks the most striking ones, and we screenshot the homepage. Cookie banners are always refused, never accepted.",
      },
      {
        emoji: "📊",
        title: "How does the ranking work?",
        text: "Every site starts at 1500 points. When you pick one site over another, the one you picked gains points and the other loses the same amount. Beating a site that is already high in the ranking is worth more than beating one at the bottom. This is the Elo system used for chess players. Pairs are chosen so that sites with similar scores meet often, because those votes tell us the most.",
      },
      {
        emoji: "⚖️",
        title: "What are we judging?",
        text: "The **visual design** of one homepage at one moment, nothing else. Not the quality of the product, the service or the people behind it. Plenty of good businesses have a generated-looking homepage, and that is fine. It's a joke about a design trend.",
      },
      {
        emoji: "🙋",
        title: "Your site is here?",
        text: "Open its page from the [leaderboard](/), click **Report this site** and choose \"This is my site, please remove it\". We remove sites on request, no questions asked.",
      },
      {
        emoji: "🔒",
        title: "Privacy",
        text: "No account, no cookies, no ads, no analytics. Your browser keeps a random anonymous id so we can stop the same person from voting thousands of times per minute. It is not linked to you, and we store nothing else about you: just which site was picked over which.",
      },
    ],
    cta: "Ready to separate the slop from the... other slop?",
  },
  notFound: {
    title: "This page was hallucinated 🫠",
    text: "It doesn't exist. Not even a gradient lives here.",
  },
};

type Dict = typeof en;

const fr: Dict = {
  locale: "fr-FR",
  pageTitle: "Slop Arena 🫠 Le classement des sites les plus « faits par IA » du web",
  common: {
    beta: "Bêta",
    leaderboard: "Classement",
    play: "Jouer",
    about: "À propos",
    searchPlaceholder: "Rechercher des sites, des vibes, des dégradés...",
    searchLabel: "Rechercher un site",
    toDark: "Passer en mode sombre",
    toLight: "Passer en mode clair",
    otherLang: "EN",
    otherLangLabel: "English version",
    footerBuilt: "Fait avec 💜, Inter, les icônes Lucide et un nombre déraisonnable de dégradés.",
    footerYes: "Oui, on sait.",
    footerDesign: "On juge le design, jamais les entreprises.",
    footerRemove: "Retirer mon site",
    pts: "pts",
    backToLeaderboard: "Retour au classement",
  },
  home: {
    badgeNew: "Nouveau",
    badgeText: "Propulsé par du jugement humain 100 % bio",
    title: ["Trouvez le site le plus ", "généré par IA", " d'Internet"],
    subtitle: ["Deux captures d'écran. Une seule question : lequel crie le plus ", "« généré en 5 minutes »", " ? Votez, et regardez le slop grimper au sommet. En toute fluidité. ✨"],
    start: "Commencer à juger",
    viewLeaderboard: "Voir le classement",
    statContenders: "concurrents",
    statVotes: "votes",
    statCookies: "cookies 🍪",
    loadError: "Impossible de charger le classement.",
    noVotesTitle: "Aucun vote pour l'instant. Soyez le premier humain dans la boucle !",
    noVotesText: (n: number) => `Les ${n} sites sont à égalité à 1500 points. Jugez quelques paires et le classement prend vie.`,
    castFirst: "Voter en premier",
    contendersTitle: "Les concurrents",
    contendersSub: (n: number) => `${n} sites, triés sur le volet`,
    hallTitle: "Le Panthéon du Slop",
    hallSub: "Les sites les plus « faits par IA », selon les humains",
    trendingTitle: "Slop en tendance",
    trendingSub: "Mis à jour en direct, chaque vote compte",
    peakSlop: "👑 Slop absolu",
    picks: (n: number) => `choisi ${n} fois`,
    slopRate: (p: number) => `${p} % de slop`,
    results: (n: number) => `${n} ${plural(n, "résultat", "résultats")} pour`,
    clearSearch: "Effacer",
    noResults: "Aucun site ne correspond. Même notre IA n'a pas réussi à en halluciner un.",
  },
  play: {
    round: (n: number) => `Manche ${n}`,
    question: ["Lequel a l'air le plus ", "fait par IA", " ?"],
    sub: "Écoutez votre instinct. Les dégradés violets sont un signal fort.",
    skip: "Je ne sais pas",
    tryAnother: "Essayer une autre paire",
    hintPick: "pour choisir",
    hintSkip: "pour passer",
    hintJudge: "Jugez uniquement le design : mise en page, couleurs, textes, ce halo inimitable ✨",
    hover: "🫠 Celui-ci, c'est du slop",
    peak: "✨ Slop absolu",
    thisOne: "Celui-ci",
    fullPage: "Page entière",
    pickAria: (l: string) => `Choisir le site ${l} comme le plus « fait par IA »`,
    shotAlt: (l: string) => `Capture d'écran du site ${l}`,
    errSlowDown: "Doucement ! Respirez un coup et réessayez.",
    errExpired: "Cette paire a expiré. Chargez-en une nouvelle.",
    errAlready: "Vous avez déjà voté pour cette paire.",
    errGeneric: "Un problème est survenu. Essayez une autre paire.",
    complete: "terminée !",
    judged: (pairs: number, votes: number, skips: number) =>
      `Vous avez jugé ${pairs} paires : ${votes} ${plural(votes, "vote", "votes")}${
        skips ? `, ${skips} ${plural(skips, "passée", "passées")}` : ""
      }.`,
    session: (n: number) => ` Soit ${n} votes depuis le début. Une légende.`,
    picksTitle: "🫠 Vos choix de slop pour cette manche",
    boostPre: "🏆 Plus gros gain :",
    boostPost: (pts: string) => `a gagné ${pts} pts grâce à vous.`,
    another: "Jouer une autre manche",
    seeLeaderboard: "Voir le classement",
    enterPre: "Appuyez sur",
    enterPost: "pour une nouvelle manche",
    modalTitle: "Aperçu de la page entière",
    close: "Fermer",
    escPost: "pour fermer",
    nameHidden: "Nom du site révélé après votre vote",
  },
  site: {
    notFoundTitle: "Ce site n'est pas dans l'arène",
    notFoundText: "Il a peut-être été retiré, ou il n'a jamais été assez slop.",
    rankPill: (r: number, total: number) => `Rang n° ${r} sur ${total}`,
    top10: "🔥 Top 10 du slop",
    detector: (s: number) => `🤖 Score du détecteur : ${String(s).replace(".", ",")}`,
    visit: "Visiter le site",
    captured: (d: string | null) => (d ? `📸 Capturé le ${d}` : "📸 Date de capture inconnue"),
    capturedRest: " · ordinateur 1440 px · cookies refusés. Le site a pu changer depuis.",
    screenshotAlt: (h: string) => `Capture de la page entière de ${h}`,
    rating: "Score",
    rank: "Rang",
    picked: "Choisi",
    spared: "Épargné",
    meter: "Slop-mètre",
    noVotes: "pas encore de vote",
    meterHelp: "La part des duels où il a été jugé le plus « fait par IA ».",
    beat: "Jugé plus slop que",
    lost: "Jugé moins slop que",
    nobody: "Personne pour l'instant. 🦗",
    reportOpen: "Signaler ce site",
    reportSentTitle: "✅ Signalement reçu",
    reportSentText: "Merci ! Nous allons regarder ça rapidement.",
    reasons: {
      owner: "🙋 C'est mon site, merci de le retirer",
      broken: "🖼️ La capture est cassée ou obsolète",
      offensive: "🚫 Contenu choquant ou inapproprié",
      other: "💬 Autre chose",
    },
    notePlaceholder: "Détails (facultatif). Si vous voulez une réponse, laissez un moyen de vous contacter.",
    send: "Envoyer",
    sending: "Envoi…",
    cancel: "Annuler",
    reportError: "Impossible d'envoyer le signalement. Réessayez.",
  },
  about: {
    badge: "🫠 À propos de Slop Arena",
    title: ["Révolutionner la façon dont le monde ", "classe les sites qui font IA"],
    sub: "Un jeu autour d'un look très années 2020 : le dégradé violet, le bouton qui brille, le titre « libérez votre potentiel en quelques clics ». Oui, cette page ressemble à ça exprès.",
    features: [
      { emoji: "🧠", title: "Propulsé par des humains", text: "Aucun modèle ne décide de ce qu'est le slop. C'est vous." },
      { emoji: "⚡", title: "Ultra rapide", text: "Les votes comptent tout de suite. Le classement se met à jour en direct." },
      { emoji: "🔒", title: "Respect de la vie privée", text: "Pas de compte, pas de cookies, pas de pistage. Vraiment." },
    ],
    blocks: [
      {
        emoji: "🔍",
        title: "D'où viennent les sites ?",
        text: "On part de la liste publique de Google des sites visités par les utilisateurs de Chrome en France (le Chrome UX Report), on écarte les plus célèbres et on garde des sites connus sans être gros. Un script repère sur chaque page d'accueil les traces des générateurs de sites par IA et de leur style par défaut, un humain choisit les plus frappants, puis on fait une capture de la page d'accueil. Les bandeaux cookies sont toujours refusés, jamais acceptés.",
      },
      {
        emoji: "📊",
        title: "Comment marche le classement ?",
        text: "Chaque site démarre à 1500 points. Quand vous choisissez un site plutôt qu'un autre, celui que vous choisissez gagne des points et l'autre en perd autant. Battre un site déjà haut dans le classement rapporte plus que battre un site du bas. C'est le système Elo, celui qui classe les joueurs d'échecs. Les paires sont choisies pour que les sites au score proche se rencontrent souvent : ce sont ces votes qui nous apprennent le plus.",
      },
      {
        emoji: "⚖️",
        title: "Qu'est-ce qu'on juge ?",
        text: "Le **design visuel** d'une page d'accueil à un instant donné, rien d'autre. Pas la qualité du produit, du service ou des personnes derrière. Plein de bonnes entreprises ont une page d'accueil qui a l'air générée, et c'est très bien comme ça. C'est une blague sur une tendance de design.",
      },
      {
        emoji: "🙋",
        title: "Votre site est ici ?",
        text: "Ouvrez sa page depuis le [classement](/), cliquez sur **Signaler ce site** et choisissez « C'est mon site, merci de le retirer ». Nous retirons les sites sur simple demande, sans poser de questions.",
      },
      {
        emoji: "🔒",
        title: "Vie privée",
        text: "Pas de compte, pas de cookies, pas de publicité, pas de mesure d'audience. Votre navigateur garde un identifiant anonyme aléatoire pour empêcher une même personne de voter des milliers de fois par minute. Il n'est pas lié à vous, et nous ne stockons rien d'autre sur vous : seulement quel site a été choisi face à quel autre.",
      },
    ],
    cta: "Prêt à séparer le slop du… reste du slop ?",
  },
  notFound: {
    title: "Cette page a été hallucinée 🫠",
    text: "Elle n'existe pas. Même pas un dégradé ici.",
  },
};

const DICTS: Record<Lang, Dict> = { en, fr };
const STORAGE_KEY = "lang";

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "fr") return saved;
  } catch {}
  return navigator.language?.toLowerCase().startsWith("fr") ? "fr" : "en";
}

const I18nContext = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void } | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const t = DICTS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.pageTitle;
  }, [lang, t]);

  const setLang = (l: Lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
    setLangState(l);
  };
  return <I18nContext.Provider value={{ lang, t, setLang }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

/** Number formatting for the current language (1,234 in English, 1 234 in French). */
export function fmt(n: number, t: Dict) {
  return n.toLocaleString(t.locale);
}

/** Render "**bold**" and "[text](/path)" inside a translated string. */
export function rich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
    const bold = part.match(/^\*\*(.+)\*\*$/);
    if (bold) return <b key={i}>{bold[1]}</b>;
    const link = part.match(/^\[(.+)\]\((.+)\)$/);
    if (link)
      return (
        <Link key={i} to={link[2]} className="font-medium text-violet-600 hover:underline dark:text-violet-400">
          {link[1]}
        </Link>
      );
    return part;
  });
}
