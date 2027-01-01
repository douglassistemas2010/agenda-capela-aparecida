import ResponsiveForm from "./ResponsiveForm";
import React, { useState, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  Church,
  CalendarDays,
  House,
  Users,
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  Heart,
  BookOpen,
  Share2,
  Clock,
  MapPin,
  X,
  Check,
  LogOut,
  Wifi,
  WifiOff,
  ShieldCheck,
  Sun,
  Sparkles,
  Contact,
  Eye,
  Smartphone,
  LayoutDashboard,
  Wallet,
  Megaphone,
  UserCog,
  PiggyBank,
  CircleCheck,
  CircleAlert,
  TriangleAlert,
  Info,
  Ellipsis,
} from "lucide-react";
import { avisoTom, avisoTempo, avisoTexto, erroDeRede } from "./aviso";
import { dateKey, parseDay, fee, period, conflicts, shareText } from "./domain";
import "./style.css";
import "./identity.css";
import "./experience.css";
import "./responsive.css";
import { watchNewVersion } from "./new-version";
import { isNoticeLive } from "./notice-period";
import { PrivacyConsent, PrivacySheet } from "./Privacidade";
import GoalReminder from "./GoalReminder";
import AssinaturaDouglas from "./marca/AssinaturaDouglas.jsx";
import Opening from "./Opening";
import ErrorBoundary from "./ErrorBoundary";
import { loadMyProfile } from "./my-profile";
import { useFormGuard } from "./form-guard";
import { goalMonth } from "./tithe-goal";
watchNewVersion();
const Community = React.lazy(() => import("./community"));
import { rolesOf, rolesLabel, canOrganize, canCash } from "./roles";
const OfferingsCash = React.lazy(() => import("./OfferingsCash"));
import { owner, loginEmail } from "./owner";
import { isStaffEmail } from "../supabase/functions/_shared/staff-login.js";
const StaffUsers = React.lazy(() => import("./StaffUsers"));
import DizimistaHome from "./DizimistaHome";
const MeusDados = React.lazy(() => import("./MeusDados"));
import StaffPassword from "./StaffPassword";
import StaffEntrada from "./StaffEntrada";
const FielEntrada = React.lazy(() => import("./FielEntrada"));
import { CheckBox, DateInput, Select as CustomSelect, TimeInput, UiHost } from "./ui";
import { pushState, enablePush } from "./push";
import { subscribeLive } from "./live";
import { entryRole, cleanEntryParams } from "./profile-entry";
import { linkUser, linkPass, linkPin } from "./link-access";
import { fetchAll } from "./fetch-all";
import { qualityDb } from "./quality-access";
import { registerAppUse } from "./app-adoption";
import { authKey, isQuality, isSample as quality, isTeamPortal, portalUrl } from "./environment";
import { recurringDates } from "./recurrence";
const StaffDashboard = React.lazy(() => import("./StaffDashboard"));
import { CELEBRATION_TYPES } from "./Celebrations";
import "./dizimista.css";
import "./bento.css";
import "./portal.css";
import "./mobile.css";
// "quality" = exemplo fictício (npm run ficticio), só para teste de tela neste computador.
const localPreview =
  quality ||
  window.location.protocol === "file:" ||
  window.location.pathname.toUpperCase().endsWith("/PREVIA-APP.HTML");
// Prévia local: ?visao= escolhe o perfil fictício. App real: um link só (07/12/2026).
const demoRole = localPreview ? entryRole(window.location.search) : null;
if (!localPreview) {
  const cleaned = cleanEntryParams(window.location.href);
  if (cleaned) window.history.replaceState(null, "", cleaned);
}
const configured =
  !localPreview &&
  !!(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  );
const db = configured
  ? createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
      // Logins separados: Qualidade x Produção e portal da equipe x app. Dá para usar um perfil em cada um.
      authKey(isQuality, isTeamPortal) ? { auth: { storageKey: authKey(isQuality, isTeamPortal) } } : undefined,
    )
  : null;
if (isTeamPortal) {
  document.title = document.title.replace("Portal do Dizimista", "Portal da Equipe");
  document.querySelector('link[rel="icon"]')?.setAttribute("href", "./icon-equipe.svg");
}
const appAddress = portalUrl;
const now = new Date();
const fmt = (d, opts) => d.toLocaleDateString("pt-BR", opts);
// "Segunda-feira" (só a primeira letra maiúscula).
const weekdayName = (d) => {
  const w = fmt(d, { weekday: "long" });
  return w[0].toUpperCase() + w.slice(1);
};
const money = (n) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const types = [
  "Casamento",
  "Palestra",
  "Retiro",
  "Celebração",
  "Missa",
  "Culto da Palavra",
  "Promoção",
  "Evento",
  "Encontro",
];
const reflections = [
  [
    "Salmo 23,1",
    "Deus cuida de cada passo.",
    "Entregue suas preocupações ao Senhor e siga com confiança. Hoje, seja presença de cuidado na vida de alguém.",
  ],
  [
    "Mateus 5,9",
    "A paz começa em nós.",
    "Escolha palavras que acolhem e gestos que aproximam. Cada pequeno ato de paz transforma a nossa comunidade.",
  ],
  [
    "1 Coríntios 13,13",
    "O amor dá sentido ao caminho.",
    "Faça do amor a intenção por trás de cada tarefa. Servir com alegria também é uma forma de oração.",
  ],
  [
    "Filipenses 4,13",
    "Renove sua força na fé.",
    "Você não precisa carregar tudo sozinho. Busque em Deus a coragem para dar o próximo passo.",
  ],
  [
    "João 15,12",
    "Amar é fazer-se próximo.",
    "Reserve um momento para escutar alguém. Acolher com atenção é uma maneira simples de viver o Evangelho.",
  ],
  [
    "Romanos 12,12",
    "Cultive a esperança.",
    "Mesmo nos dias difíceis, persevere na oração. A esperança floresce quando caminhamos juntos.",
  ],
  [
    "Salmo 118,24",
    "Receba este dia com gratidão.",
    "Reconheça o bem nas pequenas coisas e compartilhe sua alegria. Este dia é uma nova oportunidade de amar.",
  ],
];
const demoNotices = [
  {
    id: "n1",
    title: "Uma comunidade que caminha unida",
    body: "Este é o espaço dos avisos da capela. Conteúdo ilustrativo.",
    category: "Comunicado",
    created_at: new Date().toISOString(),
  },
  {
    id: "n2",
    title: "Festa da Padroeira",
    body: "Venha celebrar conosco. Conteúdo ilustrativo.",
    category: "Promoção",
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: "n3",
    title: "Mutirão de limpeza da capela neste sábado",
    body: "Precisamos de voluntários para a limpeza e a preparação da capela para o Natal.\nTraga luvas e produtos de limpeza, se puder.\nComeçamos às 8h e terminamos antes do almoço, com um café da manhã partilhado.\nQuem não puder ajudar no sábado pode deixar doações de material na secretaria durante a semana. Conteúdo ilustrativo.",
    category: "Aviso",
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
  },
];
const demoEvents = [
  {
    title: "Mariana & Gabriel",
    type: "Casamento",
    offset: 0,
    start_time: "16:00",
    end_time: "17:30",
    contributor: true,
  },
  {
    title: "Encontro de famílias",
    type: "Palestra",
    offset: 2,
    start_time: "19:00",
    end_time: "21:00",
  },
  {
    title: "Um dia de fé e renovação",
    type: "Retiro",
    offset: 5,
    start_time: "08:00",
    end_time: "17:00",
  },
  {
    title: "Ana & Lucas",
    type: "Casamento",
    offset: 7,
    start_time: "18:00",
    end_time: "19:30",
  },
  {
    title: "Celebração da comunidade",
    type: "Celebração",
    offset: 0,
    start_time: "09:00",
    end_time: "10:00",
  },
  // Exemplo do fim de semana: missa no sábado e Celebração da Palavra no domingo.
  { title: "Missa", type: "Missa", offset: (6 - now.getDay() + 7) % 7, start_time: "19:00", end_time: "20:00" },
  { title: "Culto da Palavra", type: "Culto da Palavra", offset: now.getDay() === 0 ? 0 : 7 - now.getDay(), start_time: "09:00", end_time: "10:00" },
  { title: "Missa", type: "Missa", offset: ((6 - now.getDay() + 7) % 7) + 7, start_time: "19:00", end_time: "20:00" },
].map((e, i) => {
  let d = new Date(now);
  d.setDate(d.getDate() + e.offset);
  return {
    ...e,
    id: `demo-${i}`,
    date: dateKey(d),
    status: "Confirmado",
    creator_name: "Conselho Administrativo · exemplo",
    created_at: now.toISOString(),
    amount: fee(e.type, e.contributor),
  };
});
function App() {
  const [now, setNow] = useState(() => new Date());
  const [session, setSession] = useState(null),
    [profile, setProfile] = useState(null),
    [events, setEvents] = useState(configured ? [] : demoEvents),
    [tab, setTab] = useState("Início"),
    [view, setView] = useState("Mês"),
    [dayPick, setDayPick] = useState(null),
    [date, setDate] = useState(now),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("Todos"),
    [modal, setModal] = useState(null),
    [toast, setToast] = useState(""),
    [online, setOnline] = useState(navigator.onLine),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(configured),
    // Abertura (19/12/2026): só pede senha ou diz "Falta só um passo" quando o banco confirmou.
    [authReady, setAuthReady] = useState(!configured),
    [openFail, setOpenFail] = useState(false), // internet caiu antes de saber quem é
    [noProfile, setNoProfile] = useState(false), // conta sem perfil, confirmado pelo banco
    [openTry, setOpenTry] = useState(0),
    [entering, setEntering] = useState(null); // dizimista que acabou de digitar a senha
  const [formBox, guardForm] = useFormGuard(modal?.kind === "event" ? "event" : null);
  // Um link só: o cargo sempre vem da conta real. Só a demonstração usa um perfil fictício.
  const previewRole = demoRole || "admin";
  // Filtro/mês escolhido no painel ao abrir Dizimistas ou Financeiro.
  const [entryFilter, setEntryFilter] = useState(null);
  const [communityEntry, setCommunityEntry] = useState("Contribuir");
  // Celebrações do fiel: vêm filtradas do banco (sem contato/observações).
  const [celebrations, setCelebrations] = useState([]);
  const [celebrationsLoading, setCelebrationsLoading] = useState(false);
  // Mural do fiel na página inicial: somente leitura (RLS announcements_read).
  const [notices, setNotices] = useState([]);
  // Dízimo do mês do fiel: pago | conferencia | aberto (my_tithe_status, migração 012).
  const [titheStatus, setTitheStatus] = useState(null);
  const [capelaWa, setCapelaWa] = useState(null);
  const [linked, setLinked] = useState(true);
  // Nº do dizimista (envelope) ao lado do nome; só o do próprio fiel (migração 022).
  const [envelope, setEnvelope] = useState(null);
  // "Meus dados" do fiel: abre sozinho no 1º acesso enquanto faltar o CPF (migração 024).
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(null); // null | "first" | "edit"
  const ownerAdmin = profile?.role === "admin" && profile?.approved;
  const effectiveRole = !configured ? previewRole : profile?.role;
  // Todos os perfis da pessoa (migração 045). A lista só muda quando os perfis mudam.
  const rolesKey = (!configured ? [previewRole] : rolesOf(profile)).join();
  const myRoles = useMemo(() => rolesKey.split(",").filter(Boolean), [rolesKey]);
  const previewing = false;
  useEffect(() => {
    try { localStorage.removeItem("capela-ver"); } catch {}
    const refreshDay = () => setNow(new Date());
    const timer = setInterval(refreshDay, 60000);
    window.addEventListener("focus", refreshDay);
    return () => { clearInterval(timer); window.removeEventListener("focus", refreshDay); };
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [tab, communityEntry, effectiveRole]);
  // Perfis x telas: Dizimista = Início + Meu dízimo (app). Pastoral = gestão.
  // Administrador = gestão + Agenda + Usuários (acessos).
  // Tesouraria de ofertas = só o Caixa das ofertas (o Início dela é o caixa).
  const allowedTabs =
    effectiveRole === "dizimista"
      ? ["Início", "Comunidade"]
      : effectiveRole === "tesouraria"
        ? ["Início"]
      : effectiveRole === "admin"
        ? ["Início", "Financeiro", "Caixa", "Dizimistas", "Comunicação", "Agenda", "Pessoas"]
        : ["Início", "Financeiro", ...(canCash(myRoles) ? ["Caixa"] : []), "Dizimistas", "Comunicação", "Agenda"];
  useEffect(() => {
    if (effectiveRole && !allowedTabs.includes(tab)) setTab("Início");
  }, [rolesKey, tab]);
  const tabLabels = {
    Início: effectiveRole === "dizimista" ? "Início" : effectiveRole === "tesouraria" ? "Caixa" : "Painel",
    Financeiro: "Lançamento de dízimos",
    Caixa: "Caixa de ofertas",
    Comunidade: "Meu dízimo",
    Pessoas: "Usuários",
  };
  // 18/12/2026 (revisão de UX): no celular a equipe vê o nome embaixo de TODOS os ícones
  // (antes só a aba aberta tinha nome); nomes curtos para caber 6 botões na barra.
  const shortLabels = { Pessoas: "Usuários", Financeiro: "Dízimos", Caixa: "Caixa", Comunicação: "Avisos" };
  // Fiel (público de idade mais alta): letras maiores em todo o app.
  useEffect(() => {
    document.documentElement.classList.toggle(
      "large-text",
      effectiveRole === "dizimista",
    );
  }, [effectiveRole]);
  const [bigText, setBigText] = useState(() => {
    try {
      return localStorage.getItem("capela-letra-grande") === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.classList.toggle(
      "xlarge-text",
      effectiveRole === "dizimista" && bigText,
    );
    try {
      localStorage.setItem("capela-letra-grande", bigText ? "1" : "0");
    } catch {}
  }, [effectiveRole, bigText]);
  // Tipo escolhido no Início (Dízimo, Oferta, Contribuição) abre já marcado.
  const [entryKind, setEntryKind] = useState("Dízimo");
  // Push do fiel: recebe sempre; só precisa autorizar o aparelho uma vez.
  const [push, setPush] = useState("checking");
  // Fiel recebe SEMPRE os avisos (decisão do Douglas): sem cartão de escolha.
  // - Permissão já dada: reinscreve sozinho a cada abertura (mantém ativo).
  // - Ainda não perguntado: no 1º toque em qualquer lugar, o próprio celular
  //   pede a permissão (o sistema exige um toque; o app não oferece opção).
  useEffect(() => {
    if (effectiveRole !== "dizimista" || demo || previewing || !session) return;
    let alive = true;
    let armed = null;
    pushState().then(async (st) => {
      if (!alive) return;
      setPush(st);
      if (st === "unsupported" || st === "denied") return;
      if (Notification.permission === "granted") {
        const r = await enablePush(db, session);
        if (alive && r.ok) setPush("on");
        return;
      }
      armed = async () => {
        document.removeEventListener("pointerdown", armed, true);
        document.removeEventListener("keydown", armed, true);
        const r = await enablePush(db, session);
        if (!alive) return;
        if (r.ok) {
          setPush("on");
          notify("Avisos da capela ativados neste celular.");
        } else setPush(await pushState());
      };
      document.addEventListener("pointerdown", armed, true);
      document.addEventListener("keydown", armed, true);
    });
    return () => {
      alive = false;
      if (armed) {
        document.removeEventListener("pointerdown", armed, true);
        document.removeEventListener("keydown", armed, true);
      }
    };
  }, [effectiveRole, session?.user?.id, previewing]);
  const effectiveProfile = !configured
    ? { role: previewRole, roles: myRoles, approved: true }
    : profile && { ...profile, role: effectiveRole, roles: myRoles };
  const demo = !configured,
    canWrite =
      !demo && !previewing && canOrganize(profile?.role) && profile?.approved,
    admin = ownerAdmin && !previewing;
  // Adesão ao app (migração 043): o dizimista que abre o app deixa a data da última vez, no máximo a cada 30 min.
  const fielId = !demo && profile?.approved && profile.role === "dizimista" ? session?.user?.id : null;
  useEffect(() => {
    if (!fielId) return;
    const ping = () => document.visibilityState === "visible" && registerAppUse(db, {
      ua: navigator.userAgent, touch: navigator.maxTouchPoints,
      installed: window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true,
    });
    ping();
    document.addEventListener("visibilitychange", ping);
    return () => document.removeEventListener("visibilitychange", ping);
  }, [fielId]);
  // Equipe com senha provisória: precisa criar a própria antes de usar o portal (migração 032).
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const mustChangePassword =
    !demo && !!session && !!profile?.approved && !!profile?.must_change_password && profile.role !== "dizimista";
  const notify = (m, tom) => {
    const texto = avisoTexto(m);
    setToast(texto ? { texto, tom: avisoTom(texto, tom) } : "");
  };
  async function load(role = profile?.role) {
    if (!db) return;
    if (!canOrganize(role)) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await fetchAll(db, "events");
      if (error) throw error;
      setEvents((data || []).sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time)));
    } catch (e) {
      // Sem internet: a faixa do topo já avisa e a agenda que estava na tela continua.
      if (!erroDeRede(e)) notify("Não foi possível atualizar a agenda. " + e.message, "erro");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let alive = true;
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    if (db) {
      db.auth
        .getSession()
        .then(async ({ data, error }) => {
          if (!alive) return;
          // Acesso vencido e sem internet para renovar: a pessoa continua com o acesso, não pedir senha.
          if (!data.session && erroDeRede(error)) return setOpenFail(true);
          setOpenFail(false);
          // Links de perfil (Meus projetos): se o navegador já está logado com OUTRA pessoa,
          // sai dela primeiro (só neste navegador) para o link abrir o perfil pedido (08/12/2026).
          const current = String(data.session?.user?.email || "").toLowerCase();
          const otherStaff = !!linkUser && loginEmail(linkUser) !== current;
          const fielLink = !!linkPin; // ?numero=...#senha=...: sempre entra de novo como esse dizimista
          if (data.session && (otherStaff || fielLink)) {
            await db.auth.signOut({ scope: "local" });
            if (!alive) return;
            setSession(null);
          } else setSession(data.session);
          if (otherStaff) setModal({ kind: "auth", mode: "login", user: linkUser, pass: linkPass });
          setAuthReady(true);
        });
      // Renovação do token, foco da janela e a moldura "App" (outra cópia logada)
      // disparam eventos o tempo todo. Só limpa o perfil se a PESSOA mudar;
      // senão a tela piscava entre "entrar/aguardando" e o app.
      const { data } = db.auth.onAuthStateChange((event, s) => {
        setSession((old) => {
          if (old?.user?.id !== s?.user?.id) {
            setProfile(null);
            setEvents([]);
          }
          return s;
        });
        if (event === "PASSWORD_RECOVERY") setModal({ kind: "password" });
      });
      return () => {
        alive = false;
        data.subscription.unsubscribe();
        window.removeEventListener("online", on);
        window.removeEventListener("offline", on);
      };
    }
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, [openTry]);
  useEffect(() => {
    if (!session || !db || profile?.id === session.user.id) return;
    let active = true;
    setNoProfile(false);
    db.from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .single()
      .then(({ data, error }) => {
        if (!active) return;
        // PGRST116 = o banco respondeu que não existe perfil; qualquer outro erro é conexão.
        if (error && error.code !== "PGRST116") return setOpenFail(true);
        setOpenFail(false);
        setNoProfile(!data);
        setProfile(data);
        if (data?.approved) load(data.role);
        else setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.user?.id, openTry]);
  const opening = configured && (!authReady || openFail || (!!session && !profile && !noProfile));
  // Portal da equipe: sem ninguém logado, a tela é sempre a entrada da equipe.
  const teamEntry = isTeamPortal && !opening && !demo && !session;
  const authModal = modal?.kind === "auth" ? modal : teamEntry && !modal ? { kind: "auth", mode: "login" } : null;
  useEffect(() => { if (profile || noProfile) setEntering(null); }, [profile, noProfile]);
  const retryOpen = () => { setOpenFail(false); setOpenTry((n) => n + 1); };
  // A internet voltou enquanto a pessoa esperava: tenta de novo sozinho.
  useEffect(() => {
    if (online && openFail) retryOpen();
  }, [online]);
  useEffect(() => {
    if (!db || !profile?.approved || !canOrganize(profile.role)) return;
    return subscribeLive(db, ["events"], () => load(profile.role));
  }, [profile?.role, profile?.approved, session?.user?.id]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), avisoTempo(toast.texto, toast.tom));
    return () => clearTimeout(t);
  }, [toast]);
  // Meta do dízimo do mês (migração 040): sem cadastro, avisa Adm/Pastoral a cada abertura do app.
  const [goalMissing, setGoalMissing] = useState(null); // competência sem meta, ex.: "2026-12"
  const [goalAsk, setGoalAsk] = useState(false);
  const goalStaff = canOrganize(effectiveRole) && (demo || (!!session && !!profile?.approved && !mustChangePassword));
  const todayMonth = dateKey(now).slice(0, 7);
  useEffect(() => {
    setGoalMissing(null);
    setGoalAsk(false);
    if (!goalStaff) return;
    if (demo) { setGoalMissing(todayMonth); setGoalAsk(true); return; }
    let alive = true;
    // Sem internet ou com erro não avisa: só quando o banco confirma que falta a meta.
    db.rpc("tithe_progress").then(({ data, error }) => {
      if (!alive || error || !data?.competence || Number(data.goal) > 0) return;
      setGoalMissing(data.competence);
      setGoalAsk(true);
    });
    return () => { alive = false; };
  }, [goalStaff, session?.user?.id, todayMonth]);
  const goalSaved = (comp, g) => { if (comp === goalMissing && g > 0) { setGoalMissing(null); setGoalAsk(false); } };
  async function saveMissingGoal(g) {
    if (!demo) {
      const { error } = await db.rpc("set_tithe_goal", { p_goal: g, p_competence: goalMissing });
      if (error) { notify("Não foi possível salvar a meta. Tente de novo."); return false; }
    }
    notify(demo ? "Exemplo: a meta não é gravada." : `Meta de ${goalMonth(goalMissing)} salva. Já aparece no app do dizimista.`);
    goalSaved(goalMissing, g);
    return true;
  }
  // Selo no menu: pedidos "Quero ser dizimista" esperando a equipe (Adm/Pastoral).
  const [newRequests, setNewRequests] = useState(0);
  const staffView = !!session && !!profile?.approved && canOrganize(effectiveRole);
  useEffect(() => {
    if (!db || !staffView) return setNewRequests(0);
    const count = () =>
      db.from("membership_requests").select("id", { count: "exact", head: true }).eq("status", "novo")
        .then(({ count: n, error }) => !error && setNewRequests(n || 0));
    count();
    return subscribeLive(db, ["membership_requests"], count);
  }, [staffView, session?.user?.id]);
  const [from, to] = period(date, view);
  const filtered = events.filter(
    (e) =>
      e.date >= from &&
      e.date <= to &&
      (filter === "Todos" || e.type === filter) &&
      `${e.title} ${e.type}`.toLowerCase().includes(query.toLowerCase()),
  );
  const upcoming = events
    .filter((e) => e.date >= dateKey(now) && e.status !== "Cancelado")
    .slice()
    .sort((a, b) =>
      (a.date + a.start_time).localeCompare(b.date + b.start_time),
    );
  const name = demo
    ? owner.name.split(" ")[0]
    : (
        profile?.name ||
        session?.user?.user_metadata?.full_name ||
        "bem-vindo"
      ).split(" ")[0];
  const whoName = demo ? owner.name : profile?.name || session?.user?.user_metadata?.full_name || "Visitante";
  const whoRole = rolesLabel(myRoles);
  const reflection =
    reflections[
      Math.floor(
        Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
      ) % reflections.length
    ];
  useEffect(() => {
    if (effectiveRole !== "dizimista") return;
    const from = dateKey(now),
      to = dateKey(new Date(Date.now() + 60 * 86400000));
    if (demo) {
      setCelebrations(
        demoEvents
          .filter(
            (e) =>
              CELEBRATION_TYPES.includes(e.type) &&
              e.status !== "Cancelado" &&
              e.date >= from,
          )
          .map(({ id, title, date, start_time, end_time, type }) => ({
            id, title, date, start_time, end_time, type,
          })),
      );
      setNotices(demoNotices);
      setTitheStatus("aberto");
      setCapelaWa("5544900000000");
      return;
    }
    if (!db || !profile?.approved) return;
    let alive = true;
    setCelebrationsLoading(true);
    db.from("announcements")
      .select("id,title,body,category,created_at,starts_on,ends_on,pinned")
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(40)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) notify("Não foi possível carregar os avisos.");
        // O banco já filtra o período para o dizimista; aqui vale também para a equipe na tela inicial.
        else setNotices((data || []).filter((n) => isNoticeLive(n)));
      });
    db.rpc("my_tithe_status").then(({ data }) => alive && setTitheStatus(data));
    if (!previewing) {
      db.rpc("my_link_status").then(({ data, error }) => alive && !error && setLinked(!!data));
      db.rpc("my_envelope").then(({ data, error }) => alive && !error && setEnvelope(data || null));
      if (effectiveRole === "dizimista")
        loadMyProfile(db).then((data) => alive && data && !data.cpf && setProfileOpen((o) => o || "first"));
    }
    db.from("community_settings")
      .select("whatsapp")
      .maybeSingle()
      .then(({ data }) => alive && setCapelaWa(data?.whatsapp || null));
    db.rpc("community_celebrations", { p_from: from, p_to: to }).then(
      ({ data, error }) => {
        if (!alive) return;
        if (error) notify("Não foi possível carregar as celebrações.");
        else setCelebrations(data || []);
        setCelebrationsLoading(false);
      },
    );
    return () => {
      alive = false;
    };
  }, [effectiveRole, profile?.approved, session?.user?.id, dateKey(now)]);
  function move(n) {
    let d = new Date(date);
    if (view === "Mês") d = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
    else d.setDate(d.getDate() + n * (view === "Semana" ? 7 : 1));
    setDate(d);
  }
  function share(list, label) {
    if (!online) return notify("Conecte-se à internet para compartilhar.");
    window.open(
      "https://wa.me/?text=" + encodeURIComponent(shareText(list, label)),
      "_blank",
      "noopener,noreferrer",
    );
  }
  function newEvent(day) {
    if (!demo && !canWrite)
      return notify("Seu perfil permite apenas consultar a agenda.");
    setDayPick(null);
    setModal({
      kind: "event",
      event: {
        date: dateKey(day instanceof Date ? day : date),
        start_time: "09:00",
        end_time: "10:00",
        type: "Casamento",
        status: "Confirmado",
        contributor: false,
        title: "",
        contact: "",
        notes: "",
      },
    });
  }
  async function save(e) {
    e.preventDefault();
    if (demo)
      return notify(
        "Prévia do formulário: nenhum dado foi salvo. Ative o banco para registrar reservas reais.",
      );
    if (!canWrite || !online)
      return notify("É necessário estar online e autorizado.");
    const form = new FormData(e.currentTarget);
    const value = {
      ...modal.event,
      ...Object.fromEntries(form),
      contributor: form.get("contributor") === "on",
    };
    value.amount = fee(value.type, value.contributor);
    if (value.end_time <= value.start_time)
      return notify("O horário final deve ser posterior ao início.");
    if (conflicts(events, value) && value.status !== "Cancelado")
      return notify(
        "Já existe uma reserva neste horário. Escolha outro intervalo.",
      );
    const payload = {
      title: value.title,
      date: value.date,
      start_time: value.start_time,
      end_time: value.end_time,
      type: value.type,
      status: value.status,
      contributor: value.contributor,
      contact: value.contact,
      notes: value.notes,
    };
    // Repetição (só ao criar): toda semana ou todo mês até a data escolhida (máx. 60).
    let batch = [payload];
    let skipped = 0;
    if (!value.id && modal.event.repeat && value.repeat_until) {
      try {
        batch = recurringDates(value.date, value.repeat_until, modal.event.repeat)
          .filter((day) => {
            const free = !conflicts(events, { ...value, date: day });
            if (!free) skipped++;
            return free;
          }).map((day) => ({ ...payload, date: day }));
      } catch (error) { return notify(error.message, "erro"); }
    }
    if (!batch.length) return notify("Nenhuma data livre nesse período.");
    setBusy(true);
    const result = value.id
      ? await db.from("events").update(payload).eq("id", value.id)
      : await db.from("events").insert(batch);
    setBusy(false);
    if (result.error)
      return notify(
        result.error.code === "23P01"
          ? "Este horário acabou de ser reservado por outra pessoa."
          : result.error.message,
        "erro",
      );
    setModal(null);
    notify(
      batch.length > 1
        ? `${batch.length} datas criadas na agenda.${skipped ? ` ${skipped} pulada(s) por conflito de horário.` : ""}`
        : "Reserva salva na agenda da comunidade.",
    );
    load();
  }
  async function auth(e) {
    e.preventDefault();
    if (!db)
      return notify(
        "O login estará disponível após configurar o banco online.",
      );
    if (!online) return notify("Conecte-se à internet para entrar.");
    // Equipe (07/12/2026): usuário nome.sobrenome (ou e-mail) + senha. Quem cria é o Administrador.
    const f = new FormData(e.currentTarget);
    const email = loginEmail(f.get("email"));
    if (!email) return notify("Digite o seu usuário.");
    if (authModal.mode === "reset" && isStaffEmail(email))
      return notify("Peça uma nova senha ao Administrador.");
    setBusy(true);
    const result =
      authModal.mode === "reset"
        ? await db.auth.resetPasswordForEmail(email, { redirectTo: appAddress() })
        : await db.auth.signInWithPassword({ email, password: f.get("password") });
    setBusy(false);
    if (result.error)
      return notify(
        authModal.mode === "reset"
          ? "Não foi possível enviar agora. Tente de novo mais tarde."
          : "Usuário ou senha não conferem.",
      );
    setModal(null);
    // 08/12/2026 (Douglas): sem aviso "Bem-vindo!" ao entrar; quem cumprimenta é o Painel.
    if (authModal.mode === "reset") notify("Confira seu e-mail para recuperar o acesso.");
  }
  const Nav = ({ web = false }) => {
    const items = (effectiveRole === "dizimista"
        ? [
            ["Início", House],
            ["Comunidade", Heart],
          ]
        : effectiveRole === "tesouraria"
        ? [["Início", PiggyBank]]
        : [
            ["Início", LayoutDashboard],
            ["Financeiro", Wallet],
            ...(canCash(myRoles) ? [["Caixa", PiggyBank]] : []),
            ["Dizimistas", Contact],
            ["Comunicação", Megaphone],
            ["Agenda", CalendarDays],
            ...(effectiveRole === "admin" ? [["Pessoas", UserCog]] : []),
          ]
      );
    // Celular: cabem 5 botões com nome legível; o que passar disso fica em "Mais" (31/12/2026).
    const main = ["Início", "Financeiro", "Dizimistas", "Comunicação"];
    const extra = !web && items.length > 5 ? items.filter(([t]) => !main.includes(t)) : [];
    const button = ([t, I]) => (
        <button
          key={t}
          className={tab === t ? "active" : ""}
          aria-current={tab === t ? "page" : undefined}
          aria-label={tabLabels[t] || t}
          onClick={() => {
            setMoreOpen(false);
            setEntryFilter(null);
            setTab(t);
            if (t === "Comunidade") {
              setCommunityEntry("Contribuir");
              setEntryKind("Dízimo");
            }
          }}
        >
          <I size={21} />
          <span>{(!web && shortLabels[t]) || tabLabels[t] || t}</span>
          {newRequests > 0 && effectiveRole !== "dizimista" && t === "Dizimistas" && (
            <em className="nav-badge" aria-label={`${newRequests} novo(s) dizimista(s)`}>{newRequests}</em>
          )}
        </button>
    );
    return (
      <>
        {items.filter((i) => !extra.includes(i)).map(button)}
        {extra.length > 0 && (
          <>
            {moreOpen && <div className="nav-more">{extra.map(button)}</div>}
            <button className={extra.some(([t]) => t === tab) ? "active" : ""} aria-expanded={moreOpen} aria-label="Mais opções" onClick={() => setMoreOpen((v) => !v)}>
              <Ellipsis size={21} />
              <span>Mais</span>
            </button>
          </>
        )}
      </>
    );
  };
  const EventCard = ({ event: e }) => (
    <button
      className={"event-card " + e.type.toLowerCase()}
      onClick={() => setModal({ kind: "detail", event: e })}
    >
      <div className="event-date">
        <b>{parseDay(e.date).getDate()}</b>
        <span>
          {fmt(parseDay(e.date), { month: "short" }).replace(".", "")}
        </span>
      </div>
      <div className="event-body">
        <span className="tag">{e.type}</span>
        <h3>{e.title}</h3>
        <p>
          <Clock size={14} />
          {e.start_time.slice(0, 5)} – {e.end_time.slice(0, 5)}
          <span
            className={"status " + (e.status === "Cancelado" ? "cancel" : "")}
          >
            {e.status}
          </span>
        </p>
      </div>
      <ChevronRight size={18} />
    </button>
  );
  return (
    <div
      className={
        "app " +
        (effectiveRole === "dizimista" ? "dizimista-app" : "staff-portal")
      }
    >
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setTab("Início");
          }}
        >
          <span className="brand-icon">
            <Church size={27} />
          </span>
          <span>
            Nossa Senhora
            <br />
            <b>Aparecida</b>
            <small>CAPELA · BAIRRO UNIÃO</small>
          </span>
        </a>
        <div className="side-label">
          {effectiveRole === "dizimista" ? "NOSSA COMUNIDADE" : "GESTÃO DA CAPELA"}
        </div>
        {(demo || (session && profile?.approved)) && (
          <nav>
            <Nav web />
          </nav>
        )}
        <div className="sidebar-bottom">
          <Heart size={23} />
          <p>
            Uma comunidade.
            <br />
            <b>Muitos encontros com Deus.</b>
          </p>
          <span>Fé que acolhe. Amor que une.</span>
        </div>
      </aside>
      <div className="shell">
        <header>
          <div className="header-title">
            <span className="header-emblem">
              <Church size={23} strokeWidth={1.6} />
            </span>
            <div>
              <b>Nossa Senhora Aparecida</b>
              <small>BAIRRO UNIÃO · PALOTINA</small>
            </div>
            <span className="header-section">{tabLabels[tab] || tab}</span>
          </div>
          <div className="header-actions">
            {effectiveRole === "dizimista" && (
              <button
                className={"text-size" + (bigText ? " on" : "")}
                onClick={() => setBigText((v) => !v)}
                aria-pressed={bigText}
                aria-label={bigText ? "Diminuir a letra" : "Aumentar a letra"}
                data-tip={bigText ? "Letra normal" : "Letra maior"}
              >
                A{bigText ? "−" : "+"}
              </button>
            )}
            {/* Quem está usando (12/12/2026): nome, perfil e conexão num cartão só. */}
            <button
              className={"profile who" + (online ? "" : " offline")}
              aria-label={`${whoName}${whoRole ? ", " + whoRole : ""}. ${online ? "Online" : "Sem internet"}. Abrir minha conta`}
              onClick={() =>
                session
                  ? effectiveRole === "dizimista" && !demo
                    ? setProfileOpen(previewing ? "preview" : "edit")
                    : setModal({ kind: "account" })
                  : setModal({ kind: "auth", mode: "login" })
              }
            >
              <span className="avatar" aria-hidden="true">{whoName.slice(0, 1).toUpperCase()}<i className="who-dot" /></span>
              <span className="who-text">
                <b><span className="who-full">{whoName}</span><span className="who-first">{whoName.split(" ")[0]}</span></b>
                {whoRole && <small>{effectiveRole === "dizimista" && envelope ? <><span className="who-full">Dizimista · </span>nº {envelope}</> : whoRole}</small>}
              </span>
              <span className="who-net" role="status">{online ? <Wifi size={15} /> : <WifiOff size={15} />} {online ? "Online" : "Sem internet"}</span>
            </button>
          </div>
        </header>
        <main>
          {!online && (
            <div className="notice error">
              <WifiOff size={18} />
              {effectiveRole === "dizimista"
                ? "Você está sem internet. O que aparece aqui pode estar desatualizado."
                : "Você está sem internet. As reservas exigem conexão e os dados na tela podem estar desatualizados."}
            </div>
          )}
          {quality && <SampleBar role={effectiveRole} />}
          {isQuality && effectiveRole && (
            <div className="quality-bar" role="note">
              <b>QUALIDADE</b>
              <span>{effectiveRole === "dizimista" ? "Versão de teste do portal." : "Versão de teste, com pessoas e valores fictícios. Nada daqui aparece na produção. As mensagens de WhatsApp vão só para o Douglas."}</span>
            </div>
          )}
          {demo && !quality && (
            <div className="notice">
              <ShieldCheck size={17} />
              <span>
                {effectiveRole === "dizimista"
                  ? "Demonstração · dados ilustrativos. Nenhuma contribuição será registrada."
                  : "Demonstração do portal · dados ilustrativos. Ative o banco para usar dados reais."}
              </span>
              <button onClick={() => setModal({ kind: "auth", mode: "login" })}>
                Entrar
              </button>
            </div>
          )}
          {opening ? (
            <Opening online={online} failed={openFail} onRetry={retryOpen} entering={entering} />
          ) : !demo && !session ? (
            // Fiel: número + nascimento + PIN (sem e-mail). Equipe: link "Área da equipe" no rodapé.
            !modal && !teamEntry && (
              <FielEntrada
                db={db}
                onEntering={setEntering}
                onStaff={() => setModal({ kind: "auth", mode: "login" })}
              />
            )
          ) : !demo && !profile?.approved ? (
            <section className="welcome">
              <ShieldCheck size={48} />
              <h1>
                {loading
                  ? "Carregando seu perfil…"
                  : "Falta só um passo."}
              </h1>
              <p>
                É dizimista? Saia e entre com o número do seu carnê e a senha que
                a Pastoral do Dízimo entrega. É da equipe? O administrador libera
                o seu acesso.
              </p>
              <button className="secondary" onClick={() => db.auth.signOut()}>
                Sair
              </button>
            </section>
          ) : mustChangePassword ? (
            <StaffPassword
              db={db}
              notify={notify}
              name={profile?.name}
              onDone={() => setProfile((p) => ({ ...p, must_change_password: false }))}
              onExit={() => db.auth.signOut()}
            />
          ) : (
            <>
              {tab === "Início" && effectiveRole === "dizimista" && (
                <DizimistaHome
                  name={demo ? "Dizimista" : name}
                  number={demo ? "123" : envelope}
                  reflection={reflection}
                  celebrations={celebrations}
                  celebrationsLoading={celebrationsLoading}
                  notices={notices}
                  titheStatus={titheStatus}
                  capelaWa={capelaWa}
                  push={push}
                  onEnablePush={async () => {
                    if (demo || previewing)
                      return notify("Prévia: a ativação acontece no celular do fiel.");
                    const r = await enablePush(db, session);
                    notify(r.message, r.ok ? "ok" : "atencao");
                    if (r.ok) setPush("on");
                  }}
                  onContribute={(kind = "Dízimo") => {
                    setEntryKind(kind);
                    setCommunityEntry("Contribuir");
                    setTab("Comunidade");
                  }}
                  onHistory={() => {
                    setCommunityEntry("Meu histórico");
                    setTab("Comunidade");
                  }}
                  onProfile={demo ? null : () => setProfileOpen(previewing ? "preview" : "edit")}
                  db={demo ? null : db}
                />
              )}
              {((tab === "Início" && effectiveRole === "tesouraria") || (tab === "Caixa" && canOrganize(myRoles) && canCash(myRoles))) && (
                <React.Suspense fallback={<p className="muted">Carregando caixa…</p>}>
                  <OfferingsCash db={db} session={session} demo={demo} readOnly={previewing} notify={notify} admin={effectiveRole === "admin"} />
                </React.Suspense>
              )}
              {tab === "Início" && canOrganize(effectiveRole) && (
                <React.Suspense fallback={<p className="muted">Carregando painel…</p>}>
                  <StaffDashboard
                    db={db}
                    demo={demo}
                    role={myRoles}
                    name={whoName}
                    notify={notify}
                    events={demo ? demoEvents : events}
                    goalMissing={goalMissing}
                    onGoal={() => setGoalAsk(true)}
                    onNavigate={(to, filter = null) => {
                      setEntryFilter(filter);
                      setTab(to);
                    }}
                    web
                  />
                </React.Suspense>
              )}
              {tab === "Agenda" && ["admin", "agente_pastoral"].includes(effectiveRole) && (
                <>
                  <section className="page-heading">
                    <div>
                      <p className="eyebrow">CADA ENCONTRO TEM SEU LUGAR</p>
                      <h1>
                        Agenda da capela<span className="greeting-dot">.</span>
                      </h1>
                      <p>Organize hoje os momentos que vão nos reunir.</p>
                    </div>
                    {effectiveRole !== "dizimista" && (
                      <button className="primary new-event" onClick={newEvent}>
                        <Plus size={19} /> Nova reserva
                      </button>
                    )}
                  </section>
                  <AgendaSummary
                    events={events.filter((e) => e.status !== "Cancelado")}
                    open={(e) => setModal({ kind: "detail", event: e })}
                    pickDay={(d) => setDayPick(d)}
                  />
                  <section className="agenda-panel">
                    <div className="agenda-toolbar">
                      <div className="date-controls">
                        <button
                          className="icon-btn"
                          aria-label="Período anterior"
                          onClick={() => move(-1)}
                        >
                          <ChevronLeft />
                        </button>
                        <h2>
                          {view === "Dia"
                            ? fmt(date, { day: "numeric", month: "long" })
                            : view === "Semana"
                              ? `${fmt(parseDay(from), { day: "numeric", month: "short" })} – ${fmt(parseDay(to), { day: "numeric", month: "short", year: "numeric" })}`
                              : fmt(date, { month: "long", year: "numeric" })}
                        </h2>
                        <button
                          className="icon-btn"
                          aria-label="Próximo período"
                          onClick={() => move(1)}
                        >
                          <ChevronRight />
                        </button>
                        <button
                          className="secondary small"
                          onClick={() => setDate(new Date())}
                        >
                          Hoje
                        </button>
                      </div>
                      <div className="segmented">
                        {["Dia", "Semana", "Mês"].map((v) => (
                          <button
                            className={view === v ? "selected" : ""}
                            key={v}
                            onClick={() => setView(v)}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="filter-row">
                      <label className="search">
                        <Search size={18} />
                        <input
                          placeholder="Buscar um encontro…"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                        />
                      </label>
                      <CustomSelect
                        label="Tipo de encontro"
                        value={filter}
                        options={["Todos", ...types]}
                        onChange={setFilter}
                      />
                      <button
                        className="secondary share-button"
                        onClick={() =>
                          share(
                            filtered,
                            `${fmt(parseDay(from))} a ${fmt(parseDay(to))}`,
                          )
                        }
                      >
                        <Share2 size={17} />
                        <span>Compartilhar</span>
                      </button>
                    </div>
                    {view === "Mês" ? (
                      <MonthGrid
                        date={date}
                        events={filtered}
                        pick={(e) => setModal({ kind: "detail", event: e })}
                        pickDate={(d) => setDayPick(d)}
                      />
                    ) : (
                      <div className="agenda-days">
                        {Array.from(
                          { length: view === "Semana" ? 7 : 1 },
                          (_, i) => {
                            let d = parseDay(from);
                            d.setDate(d.getDate() + i);
                            let items = filtered.filter(
                              (e) => e.date === dateKey(d),
                            );
                            return (
                              <section
                                className={
                                  "day-group day-row" +
                                  (items.length ? "" : " is-free")
                                }
                                key={i}
                              >
                                <div
                                  className={
                                    "day-label " +
                                    (dateKey(d) === dateKey(now)
                                      ? "is-today"
                                      : "")
                                  }
                                >
                                  <span className="day-num">
                                    <b>{fmt(d, { day: "2-digit" })}</b>
                                    <small>
                                      {fmt(d, { month: "short" }).replace(".", "")}
                                    </small>
                                  </span>
                                  <span className="day-name">
                                    {weekdayName(d)}
                                    {dateKey(d) === dateKey(now) && (
                                      <em className="day-today">Hoje</em>
                                    )}
                                  </span>
                                  {items.length ? (
                                    <span className="day-count">
                                      {items.length}{" "}
                                      {items.length === 1 ? "reserva" : "reservas"}
                                    </span>
                                  ) : (
                                    <span className="free-slot">Livre</span>
                                  )}
                                </div>
                                {items.length > 0 && (
                                  <div className="day-events">
                                    {items.map((e) => (
                                      <EventCard key={e.id} event={e} />
                                    ))}
                                  </div>
                                )}
                              </section>
                            );
                          },
                        )}
                      </div>
                    )}
                  </section>
                </>
              )}
              {tab === "Comunidade" && effectiveRole === "dizimista" && (
                <Community
                  db={db}
                  key={effectiveRole + communityEntry + entryKind}
                  initialSection={communityEntry}
                  initialKind={entryKind}
                  profile={effectiveProfile}
                  session={session}
                  demo={demo}
                  readOnly={previewing}
                  notify={notify}
                  online={online}
                  Select={CustomSelect}
                />
              )}
              {["Financeiro", "Comunicação"].includes(tab) &&
                canOrganize(effectiveRole) && (
                <Community
                  db={db}
                  key={tab + effectiveRole}
                  onGoal={goalSaved}
                  entry={entryFilter}
                  area={tab}
                  initialSection={
                    tab === "Financeiro" ? "Dízimos" : "Mural"
                  }
                  only={
                    tab === "Financeiro"
                      ? ["Dízimos"]
                      : ["Mural", "Notificações"]
                  }
                  profile={effectiveProfile}
                  session={session}
                  demo={demo}
                  readOnly={previewing}
                  notify={notify}
                  online={online}
                  Select={CustomSelect}
                />
              )}
              {tab === "Dizimistas" &&
                ["admin", "agente_pastoral"].includes(effectiveRole) && (
                  <div className="people-page">
                    <Community
                      db={db}
                      key={"people-" + effectiveRole}
                      entry={entryFilter}
                      initialSection="Dizimistas"
                      peopleOnly
                      profile={effectiveProfile}
                      session={session}
                      demo={demo}
                      readOnly={previewing}
                      notify={notify}
                      online={online}
                      Select={CustomSelect}
                    />
                  </div>
                )}
              {tab === "Pessoas" && effectiveRole === "admin" && (
                <React.Suspense fallback={<p className="muted">Carregando usuários…</p>}>
                  <StaffUsers db={quality ? qualityDb : db} demo={demo && !quality} session={quality ? { user: { id: "adm" } } : session} notify={notify} />
                </React.Suspense>
              )}
            </>
          )}
          <footer className="app-footer">
            <div className="foot-chapel">
              <Church size={24} aria-hidden="true" />
              <div>
                <b>Capela Nossa Senhora Aparecida</b>
                <span>Bairro União · Palotina · <button type="button" className="pv-link" aria-label="Política de privacidade" onClick={() => setPrivacyOpen(true)}>Privacidade</button></span>
              </div>
            </div>
            {/* Assinatura animada, igual em todos os projetos (pedido do Douglas, 24/12/2026). Peça gerada em douglas.dev/kit. */}
            <AssinaturaDouglas app="app da Capela Nossa Senhora Aparecida" tamanho="app" />
          </footer>
        </main>
      </div>
      {profileOpen && session && !demo && effectiveRole === "dizimista" && (previewing ? profileOpen === "preview" : profileOpen !== "preview") && (
        <MeusDados db={db} notify={notify} first={profileOpen === "first"} preview={previewing} onLogout={() => db.auth.signOut()} onClose={() => setProfileOpen(null)} />
      )}
      {privacyOpen && <PrivacySheet onClose={() => setPrivacyOpen(false)} />}
      {goalAsk && goalMissing && goalStaff && (demo || profile?.privacy_accepted_at) && (
        <GoalReminder key={goalMissing} competence={goalMissing} onSave={saveMissingGoal} onClose={() => setGoalAsk(false)} />
      )}
      {/* LGPD (18/12/2026, migração 038): aceite registrado no banco antes de usar o app. */}
      {session && !demo && profile?.approved && !mustChangePassword && !profile?.privacy_accepted_at && (
        <PrivacyConsent
          staff={profile.role !== "dizimista"}
          onLogout={() => db.auth.signOut()}
          onAccept={async () => {
            const { data, error } = await db.rpc("accept_privacy");
            if (error) { notify("Não foi possível registrar agora. Tente de novo."); return false; }
            setProfile((p) => ({ ...p, privacy_accepted_at: data || new Date().toISOString() }));
            return true;
          }}
        />
      )}
      {(demo || (session && profile?.approved && !mustChangePassword)) && (
      <nav className="bottom-nav">
        <Nav />
      </nav>
      )}
      {dayPick && (
        <div className="modal-backdrop" onClick={() => setDayPick(null)}>
          <section
            className="modal day-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={"Dia " + fmt(dayPick, { day: "numeric", month: "long" })}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="close icon-btn" aria-label="Fechar" onClick={() => setDayPick(null)}>
              <X />
            </button>
            <p className="eyebrow">{fmt(dayPick, { weekday: "long" })}</p>
            <h2>{fmt(dayPick, { day: "numeric", month: "long", year: "numeric" })}</h2>
            <div className="day-sheet-list">
              {events
                .filter((e) => e.date === dateKey(dayPick) && e.status !== "Cancelado")
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
                .map((e) => (
                  <button
                    key={e.id}
                    className={"day-sheet-item " + e.type.toLowerCase()}
                    onClick={() => {
                      setDayPick(null);
                      setModal({ kind: "detail", event: e });
                    }}
                  >
                    <time>{e.start_time.slice(0, 5)}</time>
                    <span>
                      <b>{e.title}</b>
                      <small>{e.type}</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
              {!events.some((e) => e.date === dateKey(dayPick) && e.status !== "Cancelado") && (
                <p className="muted">Nada marcado neste dia.</p>
              )}
            </div>
            {dateKey(dayPick) >= dateKey(now) && (
              <button className="primary full big" onClick={() => newEvent(dayPick)}>
                <Plus size={19} /> Criar evento neste dia
              </button>
            )}
            <button
              className="secondary full"
              onClick={() => {
                setDate(dayPick);
                setView("Dia");
                setDayPick(null);
              }}
            >
              Ver o dia na agenda
            </button>
          </section>
        </div>
      )}
      {authModal && (
        <StaffEntrada
          mode={authModal.mode}
          setMode={(mode) => setModal({ kind: "auth", mode })}
          user={authModal.user}
          pass={authModal.pass}
          busy={busy}
          disabled={demo}
          onSubmit={auth}
          onBack={isTeamPortal ? null : () => setModal(null)}
        />
      )}
      {modal && modal.kind !== "auth" &&
        !(
          effectiveRole === "dizimista" &&
          ["event", "detail"].includes(modal.kind)
        ) && (
          <div
            className="modal-backdrop"
            onClick={() => !busy && guardForm(() => setModal(null))}
          >
            <section
              ref={formBox}
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-label={modal.kind === "event" ? "Reserva" : "Detalhes"}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="close icon-btn"
                aria-label="Fechar"
                onClick={() => guardForm(() => setModal(null))}
              >
                <X />
              </button>
              {modal.kind === "event" && (
                <>
                  <p className="eyebrow">AGENDA DA COMUNIDADE</p>
                  <h2>
                    {modal.event.id ? "Editar reserva" : "Um novo encontro"}
                  </h2>
                  <ResponsiveForm onSubmit={save}>
                    <label>
                      Nome do encontro ou dos noivos
                      <input
                        name="title"
                        required
                        maxLength={150}
                        defaultValue={modal.event.title}
                        placeholder="Ex.: Maria & José"
                      />
                    </label>
                    <label>
                      Tipo de encontro
                      <CustomSelect
                        value={modal.event.type}
                        options={types}
                        onChange={(type) =>
                          setModal({
                            ...modal,
                            event: { ...modal.event, type },
                          })
                        }
                      />
                      <input
                        type="hidden"
                        name="type"
                        value={modal.event.type}
                      />
                    </label>
                    <DateField
                      name="date"
                      label="Data"
                      value={modal.event.date}
                      onChange={(value) =>
                        setModal({
                          ...modal,
                          event: { ...modal.event, date: value },
                        })
                      }
                    />
                    <div className="form-row">
                      <TimeField
                        name="start_time"
                        label="Início"
                        value={modal.event.start_time}
                        onChange={(v) =>
                          setModal({
                            ...modal,
                            event: { ...modal.event, start_time: v },
                          })
                        }
                      />
                      <TimeField
                        name="end_time"
                        label="Término"
                        value={modal.event.end_time}
                        onChange={(v) =>
                          setModal({
                            ...modal,
                            event: { ...modal.event, end_time: v },
                          })
                        }
                      />
                    </div>
                    {modal.event.type === "Casamento" && (
                      <div className="fee-box">
                        <CheckBox
                          name="contributor"
                          checked={!!modal.event.contributor}
                          onChange={(contributor) =>
                            setModal({ ...modal, event: { ...modal.event, contributor } })
                          }
                        >
                          Contribuinte do dízimo na comunidade
                        </CheckBox>
                        <p>
                          Taxa do casamento{" "}
                          <b>
                            {money(fee("Casamento", modal.event.contributor))}
                          </b>
                        </p>
                        <small>
                          R$ 150 para contribuintes · R$ 350 para não
                          contribuintes
                        </small>
                      </div>
                    )}
                    <label>
                      Contato{" "}
                      <span className="muted">(opcional, acesso interno)</span>
                      <input
                        name="contact"
                        maxLength={150}
                        defaultValue={modal.event.contact}
                      />
                    </label>
                    {!modal.event.id && (
                      <div className="repeat-field">
                        <span>Repetir</span>
                        <div className="segmented">
                          {[
                            ["", "Não"],
                            ["semana", "Toda semana"],
                            ["mes", "Todo mês"],
                          ].map(([v, l]) => (
                            <button
                              type="button"
                              key={v}
                              className={(modal.event.repeat || "") === v ? "selected" : ""}
                              onClick={() =>
                                setModal({ ...modal, event: { ...modal.event, repeat: v } })
                              }
                            >
                              {l}
                            </button>
                          ))}
                        </div>
                        {modal.event.repeat && (
                          <label>
                            Até
                            <DateInput
                              name="repeat_until"
                              required
                              min={modal.event.date}
                              value={modal.event.repeat_until || (() => {
                                const d = parseDay(modal.event.date);
                                d.setMonth(d.getMonth() + 3);
                                return dateKey(d);
                              })()}
                              onChange={(repeat_until) =>
                                setModal({ ...modal, event: { ...modal.event, repeat_until } })
                              }
                            />
                          </label>
                        )}
                      </div>
                    )}
                    <label>
                      Observações internas
                      <textarea
                        name="notes"
                        maxLength={2000}
                        defaultValue={modal.event.notes}
                        rows={3}
                      />
                    </label>
                    <label>
                      Situação
                      <CustomSelect
                        value={modal.event.status}
                        options={["Confirmado", "Pendente", "Cancelado"]}
                        onChange={(status) =>
                          setModal({
                            ...modal,
                            event: { ...modal.event, status },
                          })
                        }
                      />
                      <input
                        type="hidden"
                        name="status"
                        value={modal.event.status}
                      />
                    </label>
                    <button className="primary full" disabled={busy || !online}>
                      {busy ? "Salvando…" : "Salvar reserva"}
                    </button>
                  </ResponsiveForm>
                </>
              )}
              {modal.kind === "detail" && (
                <>
                  <span className="tag">{modal.event.type}</span>
                  <h2>{modal.event.title}</h2>
                  <div className="detail-line">
                    <CalendarDays />
                    {fmt(parseDay(modal.event.date), {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </div>
                  <div className="detail-line">
                    <Clock />
                    {modal.event.start_time.slice(0, 5)} –{" "}
                    {modal.event.end_time.slice(0, 5)}
                  </div>
                  <div className="detail-line">
                    <MapPin />
                    Capela Nossa Senhora Aparecida
                  </div>
                  <span className="tag">{modal.event.status}</span>
                  {modal.event.type === "Casamento" && (
                    <div className="fee-box">
                      <p>
                        Taxa do casamento <b>{money(modal.event.amount)}</b>
                      </p>
                      <small>
                        {modal.event.contributor
                          ? "Contribuinte do dízimo"
                          : "Não contribuinte do dízimo"}
                      </small>
                    </div>
                  )}
                  {modal.event.contact && <p>Contato: {modal.event.contact}</p>}
                  {modal.event.notes && (
                    <p className="notes">{modal.event.notes}</p>
                  )}
                  <p className="audit">
                    Registrado por <b>{modal.event.creator_name}</b>
                    <br />
                    {new Date(modal.event.created_at).toLocaleString("pt-BR")}
                  </p>
                  <button
                    className="primary full"
                    onClick={() =>
                      share([modal.event], "Encontro da comunidade")
                    }
                  >
                    <Share2 size={18} />
                    Compartilhar no WhatsApp
                  </button>
                  {canWrite && (
                    <button
                      className="secondary full"
                      onClick={() =>
                        setModal({ kind: "event", event: modal.event })
                      }
                    >
                      Editar reserva
                    </button>
                  )}
                </>
              )}
              {modal.kind === "password" && (
                <>
                  <h2>Definir nova senha</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      const password = new FormData(e.currentTarget).get(
                        "password",
                      );
                      const { error } = await db.auth.updateUser({ password });
                      setBusy(false);
                      if (error) notify(error.message, "erro");
                      else {
                        setModal(null);
                        notify("Senha atualizada.");
                      }
                    }}
                  >
                    <label>
                      Nova senha
                      <input
                        name="password"
                        type="password"
                        minLength={8}
                        required
                        autoComplete="new-password"
                      />
                    </label>
                    <button className="primary full" disabled={busy}>
                      Atualizar senha
                    </button>
                  </form>
                </>
              )}
              {modal.kind === "account" && (
                <>
                  <h2>Minha conta</h2>
                  <dl className="who-card">
                    <div><dt>Nome</dt><dd>{whoName}</dd></div>
                    <div><dt>Perfil</dt><dd>{whoRole}</dd></div>
                    <div><dt>Usuário</dt><dd>{profile?.login || session?.user?.email}</dd></div>
                    <div><dt>Conexão</dt><dd className={"who-net" + (online ? "" : " off")}>{online ? <Wifi size={15} /> : <WifiOff size={15} />} {online ? "Online" : "Sem internet"}</dd></div>
                  </dl>
                  <button
                    className="secondary full"
                    onClick={async () => {
                      await db.auth.signOut();
                      setModal(null);
                      setTab("Início");
                    }}
                  >
                    <LogOut size={18} /> Sair da conta
                  </button>
                </>
              )}
            </section>
          </div>
        )}
      <UiHost notify={notify} />
      {toast && (() => {
        const { texto, tom } = toast;
        const Icone = { ok: CircleCheck, erro: CircleAlert, atencao: TriangleAlert, info: Info }[tom];
        return (
          <div key={texto} className={"aviso " + tom} role={tom === "erro" ? "alert" : "status"}>
            <Icone className="aviso-ic" size={20} aria-hidden="true" />
            <p>{texto}</p>
            <button type="button" className="aviso-x" aria-label="Fechar mensagem" onClick={() => setToast("")}>
              <X size={16} />
            </button>
          </div>
        );
      })()}
    </div>
  );
}
function MiniCalendar({ date, setDate, events, onPick }) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1),
    days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return (
    <div className="mini-calendar">
      <div className="mini-heading">
        <h3>{fmt(date, { month: "long", year: "numeric" })}</h3>
        <div>
          <button
            className="icon-btn"
            aria-label="Mês anterior"
            onClick={() =>
              setDate(new Date(date.getFullYear(), date.getMonth() - 1, 1))
            }
          >
            <ChevronLeft size={17} />
          </button>
          <button
            className="icon-btn"
            aria-label="Próximo mês"
            onClick={() =>
              setDate(new Date(date.getFullYear(), date.getMonth() + 1, 1))
            }
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div className="mini-grid">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((s, i) => (
          <span className="weekday" key={"h" + i}>
            {s}
          </span>
        ))}
        {Array.from({ length: first.getDay() }, (_, i) => (
          <span key={"b" + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = new Date(date.getFullYear(), date.getMonth(), i + 1);
          return (
            <button
              type="button"
              className={
                (dateKey(d) === dateKey(new Date()) ? "today " : "") +
                (events.some(
                  (e) => e.date === dateKey(d) && e.status !== "Cancelado",
                )
                  ? "has-event"
                  : "")
              }
              key={i}
              onClick={() => {
                setDate(d);
                onPick?.();
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="calendar-key">
        <i /> Dia com encontro
      </div>
    </div>
  );
}
// Resumo de hoje e dos próximos 7 dias (Adm e Pastoral).
function AgendaSummary({ events, open, pickDay }) {
  const now = new Date();
  const today = dateKey(now);
  const end = new Date(now);
  end.setDate(end.getDate() + 6);
  const week = events
    .filter((e) => e.date >= today && e.date <= dateKey(end))
    .sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time));
  const todays = week.filter((e) => e.date === today);
  const rest = week.filter((e) => e.date !== today);
  const Item = ({ e, showDay }) => (
    <button className={"sum-item " + e.type.toLowerCase()} onClick={() => open(e)}>
      <time>
        {showDay && <small>{fmt(parseDay(e.date), { weekday: "short", day: "2-digit" }).replace(".", "")}</small>}
        {e.start_time.slice(0, 5)}
      </time>
      <span>
        <b>{e.title}</b>
        <small>{e.type}</small>
      </span>
    </button>
  );
  return (
    <div className="agenda-summary">
      <section className="sum-card sum-today">
        <header>
          <b>Hoje</b>
          <small>{fmt(now, { weekday: "long", day: "numeric", month: "long" })}</small>
        </header>
        {todays.map((e) => <Item key={e.id} e={e} />)}
        {!todays.length && (
          <button className="sum-empty" onClick={() => pickDay(new Date(now))}>
            Nada marcado hoje · toque para criar
          </button>
        )}
      </section>
      <section className="sum-card">
        <header>
          <b>Próximos 7 dias</b>
          <small>{rest.length} evento{rest.length === 1 ? "" : "s"}</small>
        </header>
        {rest.slice(0, 5).map((e) => <Item key={e.id} e={e} showDay />)}
        {rest.length > 5 && <small className="muted">e mais {rest.length - 5} no calendário abaixo</small>}
        {!rest.length && <p className="muted">Semana livre.</p>}
      </section>
    </div>
  );
}
function MonthGrid({ date, events, pick, pickDate }) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  return (
    <div className="month-grid">
      {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((s) => (
        <div className="month-weekday" key={s}>
          {s}
        </div>
      ))}
      {Array.from(
        {
          length:
            Math.ceil(
              (first.getDay() +
                new Date(
                  date.getFullYear(),
                  date.getMonth() + 1,
                  0,
                ).getDate()) /
                7,
            ) * 7,
        },
        (_, i) => {
          let d = new Date(
            date.getFullYear(),
            date.getMonth(),
            i - first.getDay() + 1,
          );
          return (
            <div
              className={
                "month-cell " +
                (d.getMonth() !== date.getMonth() ? "outside" : "")
              }
              key={i}
              onClick={() => pickDate(d)}
            >
              <button
                className={dateKey(d) === dateKey(new Date()) ? "today" : ""}
                aria-label={"Abrir dia " + d.getDate()}
                onClick={(ev) => {
                  ev.stopPropagation();
                  pickDate(d);
                }}
              >
                {d.getDate()}
              </button>
              {events
                .filter((e) => e.date === dateKey(d))
                .map((e) => (
                  <button
                    key={e.id}
                    className={"month-event " + e.type.toLowerCase()}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      pick(e);
                    }}
                  >
                    <span>{e.start_time.slice(0, 5)}</span> {e.title}
                  </button>
                ))}
            </div>
          );
        },
      )}
    </div>
  );
}
function DateField({ name, label, value, onChange }) {
  return (
    <label>
      {label}
      <DateInput required name={name} value={value} onChange={onChange} />
    </label>
  );
}
function TimeField({ name, label, value, onChange }) {
  return (
    <label>
      {label}
      <TimeInput name={name} value={value} onChange={onChange} />
    </label>
  );
}
// Faixa do exemplo fictício: troca o perfil.
function SampleBar({ role }) {
  const views = [["adm", "admin", "Administrador"], ["pastoral", "agente_pastoral", "Pastoral do Dízimo"], ["tesouraria", "tesouraria", "Tesouraria"], ["dizimista", "dizimista", "Dizimista"], ["entrada", "entrada", "Entrada do dizimista"], ["equipe", "equipe", "Entrada da equipe"]];
  return (
    <div className="quality-bar" role="note">
      <b>EXEMPLO</b>
      <span>Dados fictícios, nada é gravado.</span>
      <nav aria-label="Ver como">
        {views.map(([key, id, label]) => (
          <a key={key} href={"?visao=" + key} aria-current={role === id ? "page" : undefined}>{label}</a>
        ))}
      </nav>
    </div>
  );
}
// Exemplo fictício, ?visao=entrada: a tela de entrada do dizimista com senhas simuladas.
// ?visao=equipe: a entrada da equipe; "Entrar" só abre o exemplo da Pastoral do Dízimo.
function QualityEntry({ staff }) {
  const [mode, setMode] = useState("login");
  return (
    <div className="app dizimista-app quality-entry">
      <SampleBar role={staff ? "equipe" : "entrada"} />
      {staff
        ? <StaffEntrada mode={mode} setMode={setMode} onSubmit={(e) => { e.preventDefault(); window.location.href = "?visao=pastoral"; }} onBack={() => { window.location.href = "?visao=entrada"; }} />
        : <FielEntrada db={qualityDb} onStaff={() => { window.location.href = "?visao=equipe"; }} />}
    </div>
  );
}
const entryView = quality && ["entrada", "equipe"].find((v) => v === new URLSearchParams(window.location.search).get("visao"));
// Nas telas de entrada não há faixa: a etiqueta no alto avisa que é a Qualidade.
createRoot(document.getElementById("root")).render(<>{isQuality && <span className="env-tag" aria-hidden="true">QUALIDADE</span>}<ErrorBoundary><React.Suspense fallback={<p className="muted" role="status">Carregando…</p>}>{entryView ? <QualityEntry staff={entryView === "equipe"} /> : <App />}</React.Suspense></ErrorBoundary></>);

if ("serviceWorker" in navigator && !localPreview)
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register(import.meta.env.BASE_URL + "sw.js")
      .catch(() => {}),
  );
