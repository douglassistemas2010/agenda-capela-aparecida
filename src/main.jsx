import ResponsiveForm from "./ResponsiveForm";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  Church,
  MessageCircle as DevChat,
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
  WifiOff,
  ShieldCheck,
  Sun,
  Sparkles,
  Contact,
  Eye,
  Monitor,
  Smartphone,
  LayoutDashboard,
  Wallet,
  Megaphone,
  UserCog,
  PiggyBank,
} from "lucide-react";
import { dateKey, parseDay, fee, period, conflicts, shareText } from "./domain";
import "./style.css";
import "./identity.css";
import "./experience.css";
import "./responsive.css";
import Community from "./community";
import { roles, roleKeys, roleLabel, canOrganize } from "./roles";
const OfferingsCash = React.lazy(() => import("./OfferingsCash"));
import { owner, loginEmail } from "./owner";
import DizimistaHome from "./DizimistaHome";
import MeusDados from "./MeusDados";
import ClaimLink from "./ClaimLink";
import FielEntrada from "./FielEntrada";
import { CheckBox, DateInput, Select as CustomSelect, TimeInput, UiHost } from "./ui";
import { pushState, enablePush } from "./push";
import { subscribeLive } from "./live";
const StaffDashboard = React.lazy(() => import("./StaffDashboard"));
import { CELEBRATION_TYPES } from "./Celebrations";
import "./dizimista.css";
import "./bento.css";
const localPreview =
  window.location.protocol === "file:" ||
  window.location.pathname.toUpperCase().endsWith("/PREVIA-APP.HTML");
const configured =
  !localPreview &&
  !!(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  );
const db = configured
  ? createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
      // Na moldura "App" (embed) só a janela principal renova o login.
      new URLSearchParams(window.location.search).get("embed") === "1"
        ? { auth: { autoRefreshToken: false } }
        : undefined,
    )
  : null;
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
const VER_ALIASES = {
  adm: "admin",
  admin: "admin",
  pastoral: "agente_pastoral",
  agente_pastoral: "agente_pastoral",
  dizimista: "dizimista",
  tesouraria: "tesouraria",
};
function App() {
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
    [members, setMembers] = useState([]),
    [loading, setLoading] = useState(configured);
  // Modo análise (?as=perfil, ?embed=1 dentro da moldura de iPhone).
  // Perfis x canais: só Administrador aprovado (ou demonstração), só web.
  const urlParams = new URLSearchParams(window.location.search);
  const embed = urlParams.get("embed") === "1";
  const asParam = roleKeys.includes(urlParams.get("as"))
    ? urlParams.get("as")
    : null;
  // Links de visão p/ testar no celular (06/12/2026): ?ver=adm|pastoral|dizimista|tesouraria.
  // Só funciona logado como Administrador. Guardado no aparelho até o login
  // (o link mágico do e-mail volta sem o ?ver).
  const verParam = VER_ALIASES[(urlParams.get("ver") || "").toLowerCase()] || null;
  const [viewLink] = useState(() => {
    try {
      if (verParam) localStorage.setItem("capela-ver", verParam);
      return VER_ALIASES[localStorage.getItem("capela-ver")] || null;
    } catch {
      return verParam;
    }
  });
  const [previewRole, setPreviewRole] = useState(asParam || viewLink || "admin");
  const [appFrame, setAppFrame] = useState(false);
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
  const [profileOpen, setProfileOpen] = useState(null); // null | "first" | "edit"
  const ownerAdmin = profile?.role === "admin" && profile?.approved;
  const analysis = !configured || ownerAdmin;
  const effectiveRole = !configured
    ? previewRole
    : ownerAdmin
      ? previewRole
      : profile?.role;
  // Vendo como outro perfil: somente visualização, nada é gravado.
  const previewing = configured && ownerAdmin && previewRole !== "admin";
  // Link de visão aplicado: limpa o pedido guardado no aparelho.
  useEffect(() => {
    if (ownerAdmin && viewLink)
      try {
        localStorage.removeItem("capela-ver");
      } catch {}
  }, [ownerAdmin]);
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
        : ["Início", "Financeiro", "Dizimistas", "Comunicação", "Agenda"];
  useEffect(() => {
    if (effectiveRole && !allowedTabs.includes(tab)) setTab("Início");
  }, [effectiveRole, tab]);
  const tabLabels = {
    Início: effectiveRole === "dizimista" ? "Início" : effectiveRole === "tesouraria" ? "Caixa" : "Painel",
    Caixa: "Caixa de ofertas",
    Comunidade: "Meu dízimo",
    Pessoas: "Usuários",
  };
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
    ? { role: previewRole, approved: true }
    : profile && { ...profile, role: effectiveRole };
  const demo = !configured,
    canWrite =
      !demo && !previewing && canOrganize(profile?.role) && profile?.approved,
    admin = ownerAdmin && !previewing;
  useEffect(() => {
    document.body.classList.toggle("embed", embed);
  }, [embed]);
  function leaveViewLink() {
    try {
      localStorage.removeItem("capela-ver");
    } catch {}
    window.location.replace(window.location.pathname);
  }
  function switchRole(role) {
    setPreviewRole(role);
    setTab("Início");
    setModal(null);
  }
  const notify = (m) => setToast(m);
  async function load(role = profile?.role) {
    if (!db) return;
    if (!canOrganize(role)) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await db
        .from("events")
        .select("*")
        .order("date")
        .order("start_time");
      if (error) throw error;
      setEvents(data || []);
    } catch (e) {
      notify("Não foi possível atualizar a agenda. " + e.message);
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
        .then(({ data }) => alive && setSession(data.session));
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
  }, []);
  useEffect(() => {
    if (!session || !db) return;
    let active = true;
    db.from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .single()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) notify(error.message);
        setProfile(data);
        if (data?.approved) load(data.role);
        else setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.user?.id]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (tab === "Pessoas" && admin) loadMembers();
  }, [tab, admin]);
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
  async function loadMembers() {
    const { data, error } = await db
      .from("profiles")
      .select("*")
      .order("created_at");
    if (error) notify(error.message);
    else setMembers(data);
  }
  async function changeMember(id, updates) {
    if (id === session.user.id)
      return notify("Seu próprio acesso é protegido.");
    const { error } = await db.rpc("manage_member", {
      member_id: id,
      new_role: updates.role,
      new_approved: updates.approved,
    });
    if (error) notify(error.message);
    else {
      notify("Acesso atualizado.");
      loadMembers();
    }
  }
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
      .select("id,title,body,category,created_at")
      .order("created_at", { ascending: false })
      .limit(40)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) notify("Não foi possível carregar os avisos.");
        else setNotices(data || []);
      });
    db.rpc("my_tithe_status").then(({ data }) => alive && setTitheStatus(data));
    if (!previewing) {
      db.rpc("my_link_status").then(({ data, error }) => alive && !error && setLinked(!!data));
      db.rpc("my_envelope").then(({ data, error }) => alive && !error && setEnvelope(data || null));
      if (effectiveRole === "dizimista")
        db.rpc("my_profile").then(({ data, error }) => alive && !error && data && !data.cpf && setProfileOpen((o) => o || "first"));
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
  }, [effectiveRole, profile?.approved]);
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
    setBusy(true);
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
      batch = [];
      const d = parseDay(value.date);
      while (dateKey(d) <= value.repeat_until && batch.length < 60) {
        const item = { ...payload, date: dateKey(d) };
        if (dateKey(d) === value.date || !conflicts(events, { ...value, date: item.date })) batch.push(item);
        else skipped++;
        if (modal.event.repeat === "semana") d.setDate(d.getDate() + 7);
        else d.setMonth(d.getMonth() + 1);
      }
    }
    const result = value.id
      ? await db.from("events").update(payload).eq("id", value.id)
      : await db.from("events").insert(batch);
    setBusy(false);
    if (result.error)
      return notify(
        result.error.code === "23P01"
          ? "Este horário acabou de ser reservado por outra pessoa."
          : result.error.message,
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
    const f = new FormData(e.currentTarget);
    setBusy(true);
    let result;
    const redirect = window.location.origin + window.location.pathname;
    if (modal.mode === "code") {
      if (!modal.sent) {
        const email = loginEmail(f.get("email"));
        result = await db.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: true,
            emailRedirectTo: redirect,
            data: f.get("name") ? { full_name: f.get("name") } : undefined,
          },
        });
        setBusy(false);
        if (result.error) return notify(result.error.message);
        setModal({ ...modal, sent: true, email });
        return notify("Pronto! Abra seu e-mail e toque no link para entrar.");
      }
      result = await db.auth.verifyOtp({
        email: modal.email,
        token: String(f.get("token") || "").replace(/\D/g, ""),
        type: "email",
      });
      setBusy(false);
      if (result.error) return notify("Código inválido ou vencido. Peça outro código.");
      setModal(null);
      return notify("Bem-vindo!");
    }
    if (modal.mode === "signup")
      result = await db.auth.signUp({
        email: loginEmail(f.get("email")),
        password: f.get("password"),
        options: {
          data: { full_name: f.get("name") },
          emailRedirectTo: redirect,
        },
      });
    else if (modal.mode === "reset")
      result = await db.auth.resetPasswordForEmail(loginEmail(f.get("email")), {
        redirectTo: redirect,
      });
    else
      result = await db.auth.signInWithPassword({
        email: loginEmail(f.get("email")),
        password: f.get("password"),
      });
    setBusy(false);
    if (result.error) notify(result.error.message);
    else {
      setModal(null);
      notify(
        modal.mode === "signup"
          ? "Confira seu e-mail. Após confirmar, aguarde a aprovação do administrador."
          : modal.mode === "reset"
            ? "Confira seu e-mail para recuperar o acesso."
            : "Bem-vindo!",
      );
    }
  }
  async function oauth(provider) {
    if (!db)
      return notify("Configure a autenticação para usar Google ou Apple.");
    const { error } = await db.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin + window.location.pathname,
      },
    });
    if (error) notify(error.message);
  }
  const Nav = ({ web = false }) => (
    <>
      {(effectiveRole === "dizimista"
        ? [
            ["Início", House],
            ["Comunidade", Heart],
          ]
        : effectiveRole === "tesouraria"
        ? [["Início", PiggyBank]]
        : [
            ["Início", LayoutDashboard],
            ["Financeiro", Wallet],
            ...(effectiveRole === "admin" ? [["Caixa", PiggyBank]] : []),
            ...(web ? [["Dizimistas", Contact]] : []),
            ["Comunicação", Megaphone],
            ["Agenda", CalendarDays],
            ...(effectiveRole === "admin" ? [["Pessoas", UserCog]] : []),
          ]
      ).map(([t, I]) => (
        <button
          key={t}
          className={tab === t ? "active" : ""}
          aria-current={tab === t ? "page" : undefined}
          onClick={() => {
            setEntryFilter(null);
            setTab(t);
            if (t === "Comunidade") {
              setCommunityEntry("Contribuir");
              setEntryKind("Dízimo");
            }
          }}
        >
          <I size={21} />
          <span>{tabLabels[t] || t}</span>
          {newRequests > 0 && effectiveRole !== "dizimista" && (t === "Dizimistas" || (!web && t === "Início")) && (
            <em className="nav-badge" aria-label={`${newRequests} novo(s) dizimista(s)`}>{newRequests}</em>
          )}
        </button>
      ))}
    </>
  );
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
            <span className={"connection " + (!online ? "offline" : "")}>
              <i />
              {online ? "Online" : "Sem conexão"}
            </span>
            <button
              className="profile"
              onClick={() =>
                session
                  ? effectiveRole === "dizimista" && !demo
                    ? setProfileOpen(previewing ? "preview" : "edit")
                    : setModal({ kind: "account" })
                  : setModal({ kind: "auth", mode: "login" })
              }
            >
              <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
              <span>
                {demo ? owner.name : name}
                <small>
                  {roleLabel(effectiveRole)}
                  {effectiveRole === "dizimista" && envelope ? " · nº " + envelope : ""}
                  {demo ? " · prévia" : ""}
                </small>
              </span>
            </button>
          </div>
        </header>
        <main>
          {analysis && !embed && (
            <div
              className={"analysis-bar" + (viewLink ? " view-link" : "")}
              role="group"
              aria-label="Modo análise"
            >
              <span className="analysis-title">
                <Eye size={16} /> Modo análise
              </span>
              <div className="analysis-group" aria-label="Ver como">
                {[
                  ["admin", ShieldCheck],
                  ["agente_pastoral", Users],
                  ["tesouraria", PiggyBank],
                  ["dizimista", Heart],
                ].map(([role, I]) => (
                  <button
                    key={role}
                    className={previewRole === role ? "selected" : ""}
                    aria-pressed={previewRole === role}
                    onClick={() => switchRole(role)}
                  >
                    <I size={16} /> {roleLabel(role)}
                  </button>
                ))}
              </div>
              <div className="analysis-group" aria-label="Formato">
                <button
                  className={!appFrame ? "selected" : ""}
                  aria-pressed={!appFrame}
                  onClick={() => setAppFrame(false)}
                >
                  <Monitor size={16} /> Web
                </button>
                <button
                  className={appFrame ? "selected" : ""}
                  aria-pressed={appFrame}
                  onClick={() => setAppFrame(true)}
                >
                  <Smartphone size={16} /> App
                </button>
              </div>
              {previewing && (
                <small className="analysis-note">
                  Somente visualização: nada é gravado enquanto você vê como{" "}
                  {roleLabel(previewRole)}.
                </small>
              )}
            </div>
          )}
          {!online && (
            <div className="notice error">
              <WifiOff size={18} />
              Sem conexão. As reservas exigem internet; os dados exibidos podem
              estar desatualizados.
            </div>
          )}
          {demo && (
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
          {!demo && !session && viewLink ? (
            // Link de visão (?ver=...): vai direto ao login da equipe.
            !modal && (
              <section className="welcome">
                <Eye size={48} />
                <h1>Visão {roleLabel(previewRole)}</h1>
                <p>
                  Para testar as visões por perfil, entre com o seu e-mail de
                  Administrador.
                </p>
                <button
                  className="primary"
                  onClick={() => setModal({ kind: "auth", mode: "login" })}
                >
                  Entrar como equipe
                </button>
                <button className="secondary" onClick={leaveViewLink}>
                  Voltar ao Portal do Dizimista
                </button>
              </section>
            )
          ) : !demo && viewLink && profile && !ownerAdmin ? (
            <section className="welcome">
              <ShieldCheck size={48} />
              <h1>Este aparelho está conectado como {roleLabel(profile.role)}</h1>
              <p>
                As visões por perfil são só para o Administrador. Saia e entre
                com o e-mail da equipe.
              </p>
              <button
                className="primary"
                onClick={async () => {
                  await db.auth.signOut();
                  setModal({ kind: "auth", mode: "login" });
                }}
              >
                Sair e entrar como equipe
              </button>
              <button className="secondary" onClick={leaveViewLink}>
                Continuar como {roleLabel(profile.role)}
              </button>
            </section>
          ) : !demo && !session ? (
            // Fiel: envelope + nascimento + PIN (sem e-mail). Equipe: "Sou da equipe".
            !modal && (
              <FielEntrada
                db={db}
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
              {!loading && (!profile || profile.role === "dizimista") && (
                <ClaimLink
                  db={db}
                  notify={notify}
                  title="Já é dizimista? Libere seu acesso agora"
                  onLinked={() => window.location.reload()}
                />
              )}
              <p>
                Se você não tem envelope do dízimo, aguarde: o administrador
                aprova seu acesso.
              </p>
              <button className="secondary" onClick={() => db.auth.signOut()}>
                Sair
              </button>
            </section>
          ) : (
            <>
              {tab === "Início" && effectiveRole === "dizimista" && (
                <DizimistaHome
                  name={demo ? "Dizimista" : name}
                  number={demo ? null : envelope}
                  reflection={reflection}
                  celebrations={celebrations}
                  celebrationsLoading={celebrationsLoading}
                  notices={notices}
                  titheStatus={titheStatus}
                  capelaWa={capelaWa}
                  claim={
                    !demo && !linked ? (
                      <ClaimLink db={db} notify={notify} onLinked={() => window.location.reload()} />
                    ) : null
                  }
                  push={push}
                  onEnablePush={async () => {
                    if (demo || previewing)
                      return notify("Prévia: a ativação acontece no celular do fiel.");
                    const r = await enablePush(db, session);
                    notify(r.message);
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
                />
              )}
              {((tab === "Início" && effectiveRole === "tesouraria") || (tab === "Caixa" && effectiveRole === "admin")) && (
                <React.Suspense fallback={<p className="muted">Carregando caixa…</p>}>
                  <OfferingsCash db={db} session={session} demo={demo} readOnly={previewing} notify={notify} admin={effectiveRole === "admin"} />
                </React.Suspense>
              )}
              {tab === "Início" && canOrganize(effectiveRole) && (
                <React.Suspense fallback={<p className="muted">Carregando painel…</p>}>
                  <StaffDashboard
                    db={db}
                    demo={demo}
                    role={effectiveRole}
                    name={demo ? owner.name : name}
                    notify={notify}
                    events={demo ? demoEvents : events}
                    onNavigate={(to, filter = null) => {
                      setEntryFilter(filter);
                      setTab(to);
                    }}
                    web={window.matchMedia("(min-width: 701px)").matches}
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
                      <button className="primary" onClick={newEvent}>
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
                <>
                  <section className="page-heading">
                    <div>
                      <p className="eyebrow">ACOLHER E ORGANIZAR</p>
                      <h1>
                        Pessoas e acessos<span className="greeting-dot">.</span>
                      </h1>
                      <p>
                        Você decide quem participa e o que cada pessoa pode
                        fazer.
                      </p>
                    </div>
                  </section>
                  <div className="access-info">
                    <ShieldCheck />
                    <div>
                      <h3>Cadastro com aprovação</h3>
                      <p>
                        Compartilhe o link do app. A pessoa se cadastra e você
                        aprova o acesso aqui. O Administrador gerencia acessos;
                        confirma recebimentos, cuida da agenda e tem acesso completo.
                        O Agente de Pastoral acompanha o painel, os dizimistas,
                        o financeiro e a comunicação. O Dizimista usa a visão de app
                        e acompanha somente suas próprias contribuições.
                      </p>
                    </div>
                  </div>
                  {demo ? (
                    <div className="empty">
                      <Users />
                      <h3>Uma comunidade com acesso protegido.</h3>
                      <p>
                        Os cadastros aparecerão aqui após ativar a autenticação
                        online.
                      </p>
                    </div>
                  ) : (
                    members.map((m) => (
                      <div className="member" key={m.id}>
                        <span className="avatar">
                          {m.name?.slice(0, 1) || "U"}
                        </span>
                        <div>
                          <b>{m.name || "Novo membro"}</b>
                          <p>{m.email}</p>
                          <small>
                            {m.approved
                              ? "Acesso liberado"
                              : "Aguardando aprovação"}
                          </small>
                        </div>
                        {m.id === session.user.id ? (
                          <span className="tag">Você · administrador</span>
                        ) : (
                          <div className="member-actions">
                            <CustomSelect
                              label="Perfil"
                              value={roleLabel(m.role)}
                              options={roleKeys.map(roleLabel)}
                              onChange={(label) =>
                                changeMember(m.id, {
                                  role: roleKeys.find(
                                    (key) => roles[key] === label,
                                  ),
                                  approved: m.approved,
                                })
                              }
                            />
                            <button
                              className={m.approved ? "secondary" : "primary"}
                              onClick={() =>
                                changeMember(m.id, {
                                  role: m.role,
                                  approved: !m.approved,
                                })
                              }
                            >
                              {m.approved ? "Suspender" : "Aprovar"}
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </>
              )}
            </>
          )}
          <footer className="app-footer">
            <Church size={18} />
            <b>Capela Nossa Senhora Aparecida</b>
            <span>Bairro União · Palotina</span>
            {/* Assinatura do desenvolvedor (pedido do Douglas, 06/12/2026): discreta, abre o WhatsApp dele. */}
            <a
              className="dev-sign"
              href={"https://wa.me/5544999186911?text=" + encodeURIComponent("Olá, Douglas! Vi o app da Capela Nossa Senhora Aparecida e quero conversar sobre um app.")}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="dev-by">feito por <b>Douglas Gomes</b></span>
              <span className="dev-cta"><DevChat size={13} /> Quer um app assim? (44) 99918-6911</span>
            </a>
          </footer>
        </main>
      </div>
      {profileOpen && session && !demo && effectiveRole === "dizimista" && (previewing ? profileOpen === "preview" : profileOpen !== "preview") && (
        <MeusDados db={db} notify={notify} first={profileOpen === "first"} preview={previewing} onLogout={() => db.auth.signOut()} onClose={() => setProfileOpen(null)} />
      )}
      {(demo || (session && profile?.approved)) && (
      <nav className="bottom-nav">
        <Nav />
        {["admin", "agente_pastoral"].includes(effectiveRole) && tab === "Agenda" && (
          <button className="nav-fab" aria-label="Nova reserva" onClick={newEvent}>
            <Plus size={22} />
            <span>Reservar</span>
          </button>
        )}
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
      {appFrame && analysis && !embed && (
        <div className="app-frame-backdrop" onClick={() => setAppFrame(false)}>
          <div className="app-frame-stage" onClick={(e) => e.stopPropagation()}>
            <div className="app-frame-head">
              <b>
                <Smartphone size={17} /> Visão app
              </b>
              <div className="analysis-group">
                {roleKeys.map((role) => (
                  <button
                    key={role}
                    className={previewRole === role ? "selected" : ""}
                    onClick={() => switchRole(role)}
                  >
                    {roleLabel(role)}
                  </button>
                ))}
              </div>
              <button
                className="icon-btn"
                aria-label="Fechar visão app"
                onClick={() => setAppFrame(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="iphone">
              <span className="iphone-island" aria-hidden="true" />
              <iframe
                key={previewRole}
                aria-label={"Visão app · " + roleLabel(previewRole)}
                src={window.location.pathname + "?embed=1&as=" + previewRole}
              />
            </div>
            <small>
              Simulação de iPhone (390 × 844). {previewing || demo
                ? "Somente visualização."
                : ""}
            </small>
          </div>
        </div>
      )}
      {modal &&
        !(
          effectiveRole === "dizimista" &&
          ["event", "detail"].includes(modal.kind)
        ) && (
          <div
            className="modal-backdrop"
            onClick={() => !busy && setModal(null)}
          >
            <section
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-label={modal.kind === "event" ? "Reserva" : "Detalhes"}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="close icon-btn"
                aria-label="Fechar"
                onClick={() => setModal(null)}
              >
                <X />
              </button>
              {modal.kind === "auth" && (
                <>
                  <span className="modal-icon">
                    <Church />
                  </span>
                  <h2>
                    {modal.mode === "signup"
                      ? "Faça parte da comunidade"
                      : modal.mode === "reset"
                        ? "Recupere seu acesso"
                        : modal.mode === "code"
                          ? "Entrar sem senha"
                          : "Bem-vindo à nossa comunidade"}
                  </h2>
                  <p className="muted">
                    {demo
                      ? "A autenticação ainda precisa ser ativada."
                      : modal.mode === "code"
                        ? modal.sent
                          ? "Abra seu e-mail e toque no link “entrar”. Se o e-mail trouxer um código de números, digite abaixo."
                          : "Sem senha: enviamos um acesso para o seu e-mail."
                        : "Use sua conta para acessar o app da capela."}
                  </p>
                  {modal.mode === "code" ? (
                    <form onSubmit={auth}>
                      {!modal.sent ? (
                        <>
                          <label>
                            Seu e-mail
                            <input
                              name="email"
                              type="email"
                              required
                              autoComplete="email"
                              autoCapitalize="none"
                              spellCheck={false}
                              placeholder="seu@email.com"
                            />
                          </label>
                          <label>
                            Seu nome (se for o primeiro acesso)
                            <input name="name" autoComplete="name" maxLength={100} />
                          </label>
                        </>
                      ) : (
                        <label>
                          Código (se veio no e-mail)
                          <input
                            name="token"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            required
                            maxLength={8}
                            placeholder="000000"
                            className="otp-input"
                            autoFocus
                          />
                        </label>
                      )}
                      <button className="return-btn big" disabled={busy || demo}>
                        {busy ? "Aguarde…" : modal.sent ? "Entrar com o código" : "Receber acesso no e-mail"}
                      </button>
                      {modal.sent && (
                        <button
                          type="button"
                          className="text-button full"
                          onClick={() => setModal({ ...modal, sent: false })}
                        >
                          Não chegou? Enviar de novo
                        </button>
                      )}
                    </form>
                  ) : (
                  <form onSubmit={auth}>
                    {modal.mode === "signup" && (
                      <label>
                        Seu nome
                        <input
                          name="name"
                          required
                          autoComplete="name"
                          maxLength={100}
                        />
                      </label>
                    )}
                    <label>
                      {modal.mode === "signup" ? "E-mail" : "E-mail ou usuário"}
                      <input
                        name="email"
                        type={modal.mode === "signup" ? "email" : "text"}
                        required
                        autoComplete={
                          modal.mode === "signup" ? "email" : "username"
                        }
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder={
                          modal.mode === "signup"
                            ? "seu@email.com"
                            : "E-mail ou douglas"
                        }
                      />
                    </label>
                    {modal.mode !== "reset" && (
                      <label>
                        Senha
                        <input
                          name="password"
                          type="password"
                          required
                          minLength={8}
                          autoComplete={
                            modal.mode === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                        />
                      </label>
                    )}
                    <button className="primary full" disabled={busy || demo}>
                      {busy
                        ? "Aguarde…"
                        : modal.mode === "signup"
                          ? "Criar cadastro"
                          : modal.mode === "reset"
                            ? "Enviar recuperação"
                            : "Entrar"}
                    </button>
                  </form>
                  )}
                  {modal.mode === "login" && (
                    <>
                      <button
                        className="return-btn big otp-cta"
                        onClick={() => setModal({ kind: "auth", mode: "code" })}
                      >
                        Entrar sem senha (pelo e-mail)
                      </button>
                      <button
                        className="text-button full"
                        onClick={() => setModal({ ...modal, mode: "reset" })}
                      >
                        Esqueci minha senha
                      </button>
                      <div className="divider">ou continue com</div>
                      <div className="oauth">
                        <button
                          className="secondary"
                          onClick={() => oauth("google")}
                        >
                          Google
                        </button>
                        <button
                          className="secondary"
                          onClick={() => oauth("apple")}
                        >
                          Apple
                        </button>
                      </div>
                    </>
                  )}
                  <button
                    className="text-button full"
                    onClick={() =>
                      setModal({
                        kind: "auth",
                        mode: modal.mode === "signup" || modal.mode === "code" ? "login" : "signup",
                      })
                    }
                  >
                    {modal.mode === "signup" || modal.mode === "code"
                      ? "Entrar com senha"
                      : "Criar meu cadastro"}
                  </button>
                  <small className="muted">
                    Dizimistas liberam o acesso na hora com o número do envelope e a data de nascimento.
                  </small>
                </>
              )}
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
                      if (error) notify(error.message);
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
                  <h2>Olá, {name}.</h2>
                  <p>{session?.user?.email}</p>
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
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button aria-label="Fechar mensagem" onClick={() => setToast("")}>
            <X size={17} />
          </button>
        </div>
      )}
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
                (dateKey(d) === dateKey(now) ? "today " : "") +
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
                className={dateKey(d) === dateKey(now) ? "today" : ""}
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
createRoot(document.getElementById("root")).render(<App />);

if ("serviceWorker" in navigator && !localPreview)
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register(import.meta.env.BASE_URL + "sw.js")
      .catch(() => {}),
  );
