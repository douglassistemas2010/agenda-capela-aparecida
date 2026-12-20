import React, { useState, useEffect, useMemo, useRef } from "react";
import ResponsiveForm from "./ResponsiveForm";
import { NoticeAssistBar, useNoticeAssist } from "./NoticeAssist";
// Telas da equipe carregadas sob demanda (o app do fiel fica mais leve).
const Notifications = React.lazy(() => import("./Notifications"));
const ParishionerImport = React.lazy(() => import("./ParishionerImport"));
const TitheMonth = React.lazy(() => import("./TitheMonth"));
const Reports = React.lazy(() => import("./Reports"));
const ParishionerDetail = React.lazy(() => import("./ParishionerDetail"));
const Parishioners = React.lazy(() => import("./Parishioners"));
const MembershipRequests = React.lazy(() => import("./MembershipRequests"));
const AccessPasswords = React.lazy(() => import("./AccessPasswords"));
import { qualityDb, qualityLink, setQualityPeople } from "./quality-access";
import { installUrl, isSample as quality, portalUrl } from "./environment";
// Ambiente de qualidade: senhas e entrada simuladas, sem banco (some do pacote de produção).
const accessLink = quality ? qualityLink : (code) => portalUrl() + (code ? "?numero=" + encodeURIComponent(code) : "");
// Cartão impresso: o QR Code ensina a instalar o app antes de entrar.
const cardLink = quality ? qualityLink : installUrl;
import QuickLaunch, { MethodChoice } from "./QuickLaunch";
import { subscribeLive } from "./live";
import {
  Pin,
  Heart,
  Users,
  Gift,
  Bell,
  Plus,
  FileCheck,
  Upload,
  Copy,
  CalendarDays,
  Check,
  ShieldCheck,
  Settings,
  Share2,
  X,
  Pencil,
  Search,
  UserCheck,
  UserX,
  UserRound,
  HandCoins,
  HandHeart,
  ArrowLeft,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CircleCheck,
  Clock,
  CircleDashed,
  MessageCircle,
  Receipt,
  Info,
  ChevronLeft,
  CloudOff,
} from "lucide-react";
import { fetchAll } from "./fetch-all";
import GiveFlow from "./GiveFlow";
import { useFormGuard } from "./form-guard";
import { CheckBox, DateInput, Disclosure, FileButton, MoneyInput } from "./ui";
import "./mural.css";
import { moneyNumber } from "./masks";
import { shiftMonth } from "./tithe-month";
import { waNumber, monthLabel } from "./whatsapp";
import { dateKey } from "./domain";
import { QUICK_PERIODS, addDays, noticeLabel, noticeState, sortNotices } from "./notice-period";
import { canOrganize, canManageContributions, canConfirm, canOfferings, visiblePayments } from "./roles";
import { canNotify } from "./notification-domain";
// Tipos de pagamento por Pix (banco: contributions_kind_check, migração 010).
export const KINDS = ["Dízimo", "Oferta", "Contribuição"];
// Categorias do mural: viram filtros na página inicial do fiel.
export const NOTICE_CATEGORIES = ["Comunicado", "Aviso", "Celebração", "Promoção"];
const SECTION_LABELS = { Contribuir: "Devolver e ofertar" };
const money = (n) =>
  Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const monthNow = dateKey(new Date()).slice(0, 7);
const br = (d) => d.slice(0, 10).split("-").reverse().join("/");
export default function Community({
  db,
  profile,
  session,
  demo,
  notify,
  online,
  Select,
  initialSection = "Visão geral",
  initialKind = "Dízimo",
  only = null,
  area = null,
  peopleOnly = false,
  readOnly = false,
  entry = null,
  onGoal = () => {},
}) {
  const [section, setSection] = useState(initialSection),
    [people, setPeople] = useState([]),
    [allPayments, setPayments] = useState([]),
    [notices, setNotices] = useState([]),
    [settings, setSettings] = useState(null),
    [goals, setGoals] = useState({}), // meta do dízimo por mês: { "2026-12": 3000 }
    [closings, setClosings] = useState([]),
    [closingItems, setClosingItems] = useState([]),
    [form, setForm] = useState(null),
    [busy, setBusy] = useState(false),
    [range, setRange] = useState("Mês"),
    [giving, setGiving] = useState(initialKind),
    // Tipo aberto no "Contribuir" do fiel (o histórico vazio leva direto ao tipo).
    [giveKind, setGiveKind] = useState(initialKind),
    [historyKind, setHistoryKind] = useState("Todos"),
    [noticeCategory, setNoticeCategory] = useState("Comunicado"),
    // Período do comunicado no app (18/12/2026): início e fim; fora dele o dizimista não vê.
    [noticePinned, setNoticePinned] = useState(false),
    [noticeStart, setNoticeStart] = useState(dateKey(new Date())),
    [noticeEnd, setNoticeEnd] = useState(addDays(dateKey(new Date()), 6)),
    [amount, setAmount] = useState(""),
    [payDate, setPayDate] = useState(dateKey(new Date())),
    [payComp, setPayComp] = useState(dateKey(new Date()).slice(0, 7)),
    [file, setFile] = useState(null),
    [personId, setPersonId] = useState(""),
    [editing, setEditing] = useState(null),
    [photos, setPhotos] = useState({}),
    [detailId, setDetailId] = useState(null),
    // Pedido "Quero ser dizimista" sendo cadastrado (preenche a ficha nova).
    [draft, setDraft] = useState(null),
    [requestsVersion, setRequestsVersion] = useState(0),
    [quickId, setQuickId] = useState(null),
    [payMethod, setPayMethod] = useState("Dinheiro"),
    [showImport, setShowImport] = useState(false),
    [accounts, setAccounts] = useState([]),
    [linkTo, setLinkTo] = useState("");
  const detailPerson = detailId ? people.find((x) => x.id === detailId) : null;
  const [loadError, setLoadError] = useState(null);
  // Sem internet: o que já estava na tela continua (19/12/2026). Tela de erro só se nada carregou ainda.
  const [staleAt, setStaleAt] = useState(null); // hora dos dados mostrados quando a atualização falhou
  const loadedAt = useRef(null);
  const loadVersion = useRef(0);
  const quickPerson = quickId ? people.find((x) => x.id === quickId) : null;
  // Vincular a conta do app ao cadastro (o banco também confere o perfil).
  function openAccount(p) {
    setEditing(p);
    setLinkTo(p.linked_user_id || "");
    if (db && !demo && staff)
      db.rpc("dizimista_accounts").then(({ data, error }) =>
        error ? notify(error.message, "erro") : setAccounts(data || []),
      );
    setForm("account");
  }
  const noticeAssist = useNoticeAssist();
  function openNotice(n = null) {
    const today = dateKey(new Date());
    setEditing(n);
    noticeAssist.reset(n?.title || "", n?.body || "");
    setNoticeCategory(n?.category || "Comunicado");
    setNoticePinned(!!n?.pinned);
    setNoticeStart(n?.starts_on || today);
    setNoticeEnd(n?.ends_on || addDays(n?.starts_on > today ? n.starts_on : today, 6));
    setForm("notice");
  }
  function closeForm() {
    setForm(null);
    setEditing(null);
  }
  const [formBox, guardForm] = useFormGuard(form, [linkTo, noticeCategory, noticePinned, noticeStart, noticeEnd]);
  const [notificationIntent, setNotificationIntent] = useState(null);
  function openNotifications(intent) {
    setNotificationIntent(intent);
    setSection("Notificações");
  }
  // Pastoral do Dízimo: ofertas e contribuições não aparecem em nenhuma tela dela.
  const offers = canOfferings(profile?.role);
  const payments = useMemo(() => visiblePayments(profile?.role, allPayments), [profile?.role, allPayments]);
  const finance = canManageContributions(profile?.role),
    staff = canOrganize(profile?.role),
    confirmPayments = canConfirm(profile?.role),
    admin = profile?.role === "admin";
  async function load() {
    if (!db) return;
    const version = ++loadVersion.current;
    const financialArea = area !== "Comunicação";
    const tables = [
      "announcements",
      ...(financialArea ? ["community_settings"] : []),
      ...(finance && financialArea ? ["parishioners", "month_closings", "month_closing_items", "tithe_goals"] : []),
      ...(financialArea ? ["contributions"] : []),
    ];
    const results = await Promise.all(
      tables.map((t) =>
        fetchAll(db, t, "*", t === "month_closing_items" ? "contribution_id" : t === "tithe_goals" ? "competence" : "id"),
      ),
    );
    if (version !== loadVersion.current) return;
    // A meta é um complemento: se só ela falhar, a tela segue sem a meta.
    const failure = results.find((r, i) => r.error && tables[i] !== "tithe_goals");
    if (failure) {
      if (loadedAt.current) return setStaleAt(loadedAt.current);
      setLoadError(failure.error.message);
      return notify("Não foi possível atualizar todos os dados. Tente novamente.");
    }
    setLoadError(null);
    setStaleAt(null);
    loadedAt.current = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    results.forEach((r, i) => {
      if (tables[i] === "announcements") setNotices(r.data);
      if (tables[i] === "community_settings") setSettings(r.data[0]);
      if (tables[i] === "parishioners") setPeople(r.data);
      if (tables[i] === "contributions") setPayments(r.data);
      if (tables[i] === "month_closings") setClosings(r.data);
      if (tables[i] === "tithe_goals") setGoals((old) => (r.error ? (old && Object.keys(old).length ? old : null) : Object.fromEntries(r.data.map((g) => [g.competence, g.goal]))));
      if (tables[i] === "month_closing_items") setClosingItems(r.data);
    });
  }
  useEffect(() => {
    if (demo) {
      setSettings({ pix_key: "uniao.mitra@hotmail.com", pix_name: "Capela Nossa Senhora Ap.", pix_city: "Palotina", whatsapp: "5544900000000" });
      setPeople([
        {
          id: "1",
          name: "Maria da Conceição",
          external_code: "1",
          birthday: "1980-11-25",
          phone: "(44) 99000-0001",
          email: "Dados ilustrativos",
          active: true,
        },
        {
          id: "2",
          name: "José Antônio",
          external_code: "2",
          birthday: "1975-11-28",
          phone: "(44) 99000-0002",
          active: true,
        },
        ...["Ana Exemplo", "Carlos Exemplo", "Helena Exemplo", "João Exemplo", "Lúcia Exemplo", "Paulo Exemplo", "Rita Exemplo"].map(
          (name, i) => ({ id: String(i + 3), name, external_code: String(i + 3), active: true, phone: i % 3 ? "(44) 99000-00" + String(i + 3).padStart(2, "0") : null }),
        ),
      ]);
      setPayments(
        // Ilustrativo: 12 meses para os 2 cadastros de exemplo.
        Array.from({ length: 30 }, (_, i) => {
          const d = new Date();
          d.setDate(1);
          d.setMonth(d.getMonth() - (i % 12));
          const comp = dateKey(d).slice(0, 7);
          const kind = i < 20 ? "Dízimo" : i % 2 ? "Oferta" : "Contribuição";
          return {
            id: String(i),
            kind,
            amount: kind === "Dízimo" ? [100, 80, 120][i % 3] : [30, 50, 20][i % 3],
            status: i === 0 ? "Pendente" : "Confirmado",
            paid_on: comp + "-" + String(((i * 7) % 28) + 1).padStart(2, "0"),
            competence: comp,
            parishioner_id: i % 12 === 0 && i ? String(2 + i / 12) : i % 5 === 3 ? "2" : "1",
            method: i % 24 === 12 || i === 0 ? "Pix" : "Dinheiro",
            user_id: "demo",
          };
        }).filter((p) => p.paid_on <= dateKey(new Date())),
      );
      setNotices([
        {
          id: "1",
          title: "Uma comunidade que caminha unida",
          body: "Este é o espaço dos avisos da capela. Aqui teremos comunicados, celebrações, promoções e eventos. Conteúdo ilustrativo.",
          category: "Comunicado",
          created_at: new Date().toISOString(),
          starts_on: dateKey(new Date()),
          ends_on: addDays(dateKey(new Date()), 14),
        },
      ]);
    } else load();
  }, []);
  // Ao vivo: lançamentos, fechamentos e cadastros feitos em outro aparelho aparecem sozinhos.
  useEffect(() => {
    if (demo || !db || !finance) return;
    return subscribeLive(db, ["contributions", "month_closings", "month_closing_items", "parishioners"], load);
  }, [db, demo, finance]);
  // A internet voltou: atualiza sozinho o que tinha ficado para trás.
  useEffect(() => {
    if (online && !demo && (staleAt || loadError)) load();
  }, [online]);
  // Vindo do Painel: "Finalizar registro" de um pedido "Quero ser dizimista".
  const requestEntry = typeof entry === "string" && entry.startsWith("pedido:") ? entry.slice(7) : null;
  useEffect(() => {
    if (!requestEntry || !db || demo || !finance) return;
    db.from("membership_requests").select("*").eq("id", requestEntry).maybeSingle().then(({ data }) => {
      if (data?.status !== "novo") return;
      setDraft(data);
      setDetailId("novo");
    });
  }, [requestEntry]);
  useEffect(() => {
    if (!peopleOnly || !finance || !db) return;
    const missing = people.map((p) => p.photo_path).filter((x) => x && !photos[x]);
    if (!missing.length) return;
    db.storage.from("people-photos").createSignedUrls(missing, 3600).then(({ data }) =>
      setPhotos((s) => ({
        ...s,
        ...Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl])),
      })),
    );
  }, [people]);
  if (quality) setQualityPeople(people);
  // Exemplo fictício: o lançamento aparece na tela, mas fica só na memória desta aba.
  const simulate = quality && { add: (rows) => setPayments((l) => [...rows, ...l]), remove: (ids) => setPayments((l) => l.filter((p) => !ids.includes(p.id))) };
  const accessDb = quality ? qualityDb : db;
  const accessAllowed = () => quality || guard();
  // Adesão ao app (migração 043): quem tem acesso, quem entrou e quando abriu pela última vez. Só Adm e Pastoral.
  // "erro" = migração ainda não aplicada ou sem permissão: as telas simplesmente não mostram a coluna.
  const [adoptionRows, setAdoptionRows] = useState(null);
  const seeAdoption = canOrganize(profile?.role) && !readOnly;
  useEffect(() => {
    if (!seeAdoption || !accessDb) return;
    const loadAdoption = () => accessDb.rpc("app_adesao").then(({ data, error }) =>
      setAdoptionRows(error ? "erro" : Object.fromEntries((data || []).map((r) => [r.parishioner_id, r]))));
    loadAdoption();
    window.addEventListener("focus", loadAdoption);
    return () => window.removeEventListener("focus", loadAdoption);
  }, [seeAdoption, accessDb, detailId, requestsVersion, people.length]);
  const adoptionOf = adoptionRows && adoptionRows !== "erro" ? adoptionRows : null;
  const [passwords, setPasswords] = useState(false);
  // offline: lançamentos que sabem esperar a internet (fila no aparelho).
  function guard({ offline = false } = {}) {
    if (loadError || (staleAt && online && !offline)) { notify("Atualize os dados antes de continuar."); return false; }
    if (readOnly) {
      notify("Modo análise: somente visualização, nada foi gravado.");
      return false;
    }
    if (demo) {
      notify("Demonstração: ative o banco online para registrar dados reais.");
      return false;
    }
    if (!online && !offline) {
      notify("Esta operação exige conexão com a internet.");
      return false;
    }
    return true;
  }
  async function submit(e) {
    e.preventDefault();
    if (!guard()) return;
    setBusy(true);
    const f = new FormData(e.currentTarget);
    let result;
    try {
      if (form === "account") {
        result = await db.rpc("link_parishioner_account", {
          p_person_id: editing.id,
          p_user_id: linkTo || null,
        });
      }
      if (form === "notice") {
        if (!noticeStart || !noticeEnd) throw Error("Informe a data de início e a de término.");
        if (noticeEnd < noticeStart) throw Error("O término precisa ser no mesmo dia ou depois do início.");
        const fields = { title: f.get("title"), body: f.get("body"), category: f.get("category"), starts_on: noticeStart, ends_on: noticeEnd, pinned: noticePinned };
        result = editing?.id
          ? await db.from("announcements").update(fields).eq("id", editing.id)
          : await db.from("announcements").insert({ ...fields, created_by: session.user.id });
      }
      if (form === "pix") {
        const wa = String(f.get("whatsapp") || "").trim();
        const waDigits = wa ? waNumber(wa) : null;
        if (wa && !waDigits)
          throw Error("WhatsApp da capela: informe com DDD, ex.: (44) 99999-9999.");
        result = await db.from("community_settings").upsert({
          id: 1,
          pix_key: f.get("key"),
          pix_name: String(f.get("name") || "").trim() || null,
          pix_city: f.get("city"),
          whatsapp: waDigits,
        });
      }
      if (form === "contribution") {
        if (!(Number(f.get("amount")) > 0)) throw Error("Digite o valor.");
        const id = crypto.randomUUID();
        // Equipe escolhe Dinheiro/Pix; o fiel pelo app é sempre Pix.
        const method = finance ? payMethod : "Pix";
        let proof_path = null;
        if (file && method === "Pix") {
          if (file.size > 10 * 1024 * 1024)
            throw Error("O comprovante deve ter até 10 MB.");
          if (
            !["image/jpeg", "image/png", "application/pdf"].includes(file.type)
          )
            throw Error("Envie JPG, PNG ou PDF.");
          proof_path = `${session.user.id}/${id}.${file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg"}`;
          const upload = await db.storage
            .from("receipts")
            .upload(proof_path, file, { contentType: file.type });
          if (upload.error) throw upload.error;
        }
        result = await db.from("contributions").insert({
          id,
          kind: giving,
          amount: Number(f.get("amount")),
          paid_on: f.get("date"),
          competence: f.get("competence"),
          parishioner_id: f.get("person") || null,
          user_id: session.user.id,
          proof_path,
          method,
          // Equipe (Adm e Pastoral): entra confirmado, também o Pix conferido no extrato.
          status: finance ? "Confirmado" : "Pendente",
        });
        if (result.error && proof_path)
          await db.storage.from("receipts").remove([proof_path]);
      }
      if (result?.error) throw result.error;
      const linking = form === "account";
      closeForm();
      setFile(null);
      notify(linking ? "Conta do app atualizada." : "Registro salvo online.");
      load();
    } catch (err) {
      notify(err.message, "erro");
    } finally {
      setBusy(false);
    }
  }
  async function confirm(p) {
    if (!confirmPayments)
      return notify("A conferência é exclusiva do Administrador.");
    if (!guard()) return;
    const { error } = await db
      .from("contributions")
      .update({ status: p.status === "Confirmado" ? "Pendente" : "Confirmado" })
      .eq("id", p.id);
    if (error) notify(error.message, "erro");
    else {
      load();
      notify("Conferência atualizada.");
    }
  }
  async function proof(p) {
    if (!guard()) return;
    const { data, error } = await db.storage
      .from("receipts")
      .createSignedUrl(p.proof_path, 60);
    if (error) notify(error.message, "erro");
    else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }
  async function enablePush() {
    if (!guard()) return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return notify(
        "Para receber push no iPhone, adicione o app à tela inicial e abra por lá.",
      );
    const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
    if (!key)
      return notify(
        "As notificações push ainda aguardam a configuração do serviço de envio.",
      );
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted")
        return notify("Permita notificações nas configurações do dispositivo.");
      const sw = await navigator.serviceWorker.ready;
      const padding = "=".repeat((4 - (key.length % 4)) % 4);
      const raw = atob((key + padding).replace(/-/g, "+").replace(/_/g, "/"));
      const sub = await sw.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)),
      });
      const { error } = await db.from("push_subscriptions").upsert(
        {
          user_id: session.user.id,
          endpoint: sub.endpoint,
          subscription: sub.toJSON(),
        },
        { onConflict: "endpoint" },
      );
      if (error) throw error;
      notify("Notificações ativadas neste dispositivo.");
    } catch (err) {
      notify(err.message, "erro");
    }
  }
  const cutoff = new Date();
  if (range === "Semana") cutoff.setDate(cutoff.getDate() - 6);
  else cutoff.setDate(1);
  const confirmed = payments.filter(
    (p) =>
      p.status === "Confirmado" &&
      p.paid_on >= dateKey(cutoff) &&
      p.paid_on <= dateKey(new Date()),
  );
  const pixKey = settings?.pix_key || "uniao.mitra@hotmail.com";
  const capelaWa = settings?.whatsapp || null;
  const year = new Date().getFullYear();
  const copy = (text, ok) =>
    navigator.clipboard
      .writeText(text)
      .then(() => notify(ok))
      .catch(() => notify("Não foi possível copiar. Selecione e copie o texto."));
  // Pagamentos do próprio fiel (o banco já limita; na prévia da equipe, só os dela).
  const myPayments = demo
    ? []
    : payments
        .filter(
          (p) =>
            (profile?.role === "dizimista" && !readOnly) ||
            p.user_id === session?.user?.id,
        )
        .sort((a, b) => b.paid_on.localeCompare(a.paid_on));
  // Totais do ano do fiel (só o que a equipe já confirmou). Mesmo critério do
  // "Por mês": ano da referência (competência) ou, sem ela, da data do pagamento.
  const yearTotal = (kind) =>
    myPayments
      .filter(
        (p) =>
          (!kind || p.kind === kind) &&
          p.status === "Confirmado" &&
          (p.competence || p.paid_on).startsWith(String(year)),
      )
      .reduce((sum, p) => sum + Number(p.amount), 0);
  const total = (kind) =>
    confirmed
      .filter((p) => p.kind === kind)
      .reduce((s, p) => s + Number(p.amount), 0);
  const birthdayMonth = new Date().getMonth() + 1;
  const chart = Array.from({ length: range === "Semana" ? 7 : 6 }, (_, i) => {
    const d = new Date();
    if (range === "Semana") d.setDate(d.getDate() - 6 + i);
    else d.setMonth(d.getMonth() - 5 + i, 1);
    const key = dateKey(d).slice(0, range === "Semana" ? 10 : 7);
    return {
      label: d.toLocaleDateString(
        "pt-BR",
        range === "Semana"
          ? { day: "2-digit", month: "2-digit" }
          : { month: "short" },
      ),
      t: payments
        .filter(
          (p) =>
            p.status === "Confirmado" &&
            p.paid_on.startsWith(key) &&
            p.kind === "Dízimo",
        )
        .reduce((s, p) => s + Number(p.amount), 0),
      o: payments
        .filter(
          (p) =>
            p.status === "Confirmado" &&
            p.paid_on.startsWith(key) &&
            p.kind !== "Dízimo",
        )
        .reduce((s, p) => s + Number(p.amount), 0),
    };
  });
  const max = Math.max(1, ...chart.map((x) => x.t + x.o));
  if (loadError) return <section className="white-card"><h2>Não foi possível atualizar os dados</h2><p>Confira a conexão e tente novamente para continuar com os valores completos.</p><button className="primary" onClick={load}>Tentar novamente</button></section>;
  return (
    <React.Suspense fallback={<p className="muted">Carregando…</p>}>
    <>
      {staleAt && (
        <div className="stale-bar" role="status">
          <CloudOff size={18} aria-hidden="true" />
          <span>Sem conexão com o banco. Mostrando os dados das {staleAt}.</span>
          <button type="button" onClick={load}>Atualizar</button>
        </div>
      )}
      {peopleOnly ? (
        <section className="page-heading" hidden={!!detailId}>
          <div>
            <p className="eyebrow">CADASTRO DA COMUNIDADE</p>
            <h1>
              Dizimistas<span className="greeting-dot">.</span>
            </h1>
            <p>Cadastro da nossa comunidade, com os dados do relatório da matriz.</p>
          </div>
        </section>
      ) : ["Dízimos", "Relatórios"].includes(section) ? null : (
      <>
      <section className="page-heading">
        <div>
          {profile?.role === "dizimista" ? null : <p className="eyebrow">
            {area === "Financeiro"
              ? "GESTÃO FINANCEIRA"
              : area === "Comunicação"
                ? "FALAR COM A COMUNIDADE"
                : "FÉ QUE SE TRANSFORMA EM CUIDADO"}
          </p>}
          <h1>
            {(area === "Financeiro" ? "Lançamento de dízimos" : area) || (profile?.role === "dizimista" ? (section === "Meu histórico" ? "Meu histórico" : "Meu dízimo") : "Nossa comunidade")}
            <span className="greeting-dot">.</span>
          </h1>
          <p>
            {area === "Financeiro"
              ? offers ? "Contribuições, comprovantes e conferência." : "Dízimos, comprovantes e conferência."
              : area === "Comunicação"
                ? "Mural da página inicial do fiel e notificações no celular."
                : profile?.role === "dizimista"
                  ? section === "Meu histórico" ? "Tudo o que você devolveu e ofertou." : "Devolva o dízimo por Pix em 3 passos."
                  : "Generosidade, encontros e vida em comunhão."}
          </p>
        </div>
      </section>
      {/* 18/12/2026 (revisão de UX): o fiel não tem abas aqui (eram dois andares de menu);
          "Ver meu histórico" fica no fim do Pix e "Devolver ou ofertar" no topo do histórico. */}
      {profile?.role === "dizimista" ? null : <div className="community-tabs">
        {(only ||
        (profile?.role === "dizimista"
          ? ["Contribuir", "Meu histórico"]
          : [
              "Visão geral",
              "Contribuir",
              "Mural",
              "Notificações",
            ])
        )
          .filter((x, _, list) => list.length > 1)
          .map((s) => (
          <button
            className={section === s ? "selected" : ""}
            onClick={() => setSection(s)}
            key={s}
          >
            {SECTION_LABELS[s] || s}
          </button>
        ))}
      </div>}
      </>
      )}
      {section === "Visão geral" && (
        <>
          <div className="community-banner">
            <Heart />
            <div>
              <h2>Pequenos gestos. Uma grande missão.</h2>
              <p>
                Seu dízimo e sua oferta ajudam a manter viva a nossa comunidade.
              </p>
            </div>
            <button
              className="primary"
              onClick={() => setSection("Contribuir")}
            >
              Quero contribuir
            </button>
          </div>
          {finance && (
            <>
              <div className="section-heading">
                <h2>Generosidade em números</h2>
                <Select
                  value={range}
                  options={["Semana", "Mês"]}
                  onChange={setRange}
                />
              </div>
              <div className="stats">
                <div>
                  <span className="stat-icon green">
                    <Heart />
                  </span>
                  <div>
                    <b>{money(total("Dízimo"))}</b>
                    <span>Dízimos confirmados</span>
                  </div>
                </div>
                <div>
                  <span className="stat-icon gold">
                    <HandCoins />
                  </span>
                  <div>
                    <b>{money(total("Oferta") + total("Contribuição"))}</b>
                    <span>Ofertas e contribuições</span>
                  </div>
                </div>
                <div>
                  <span className="stat-icon rose">
                    <FileCheck />
                  </span>
                  <div>
                    <b>
                      {payments.filter((p) => p.status === "Pendente").length}
                    </b>
                    <span>Aguardando conferência</span>
                  </div>
                </div>
              </div>
              <div className="chart-card">
                <div className="section-heading">
                  <h3>
                    {range === "Semana" ? "Últimos 7 dias" : "Últimos 6 meses"}
                  </h3>
                  <span className="chart-legend">
                    <i /> Dízimos <i /> Ofertas
                  </span>
                </div>
                <div
                  className="bar-chart"
                  role="img"
                  aria-label="Dízimos e ofertas confirmados no período"
                >
                  {chart.map((v, i) => (
                    <div className="bar-column" key={i}>
                      <small>{money(v.t + v.o)}</small>
                      <div className="bar-space">
                        <div
                          className="bar-total"
                          style={{ height: `${((v.t + v.o) / max) * 100}%` }}
                        >
                          <div
                            style={{
                              height: `${(v.o / (v.t + v.o || 1)) * 100}%`,
                            }}
                          />
                          <div
                            style={{
                              height: `${(v.t / (v.t + v.o || 1)) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                      <span>{v.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
          <div className="community-grid">
            <section className="white-card">
              <div className="section-heading">
                <h3>
                  <Gift size={18} /> Aniversariantes do mês
                </h3>
              </div>
              {finance ? (
                people
                  .filter(
                    (p) =>
                      p.birthday &&
                      Number(p.birthday.split("-")[1]) === birthdayMonth,
                  )
                  .map((p) => (
                    <div className="birthday" key={p.id}>
                      <span className="avatar">{p.name[0]}</span>
                      <b>{p.name}</b>
                      <span>Dia {p.birthday.slice(8)}</span>
                      {(demo || canNotify(profile?.role, "aniversario")) && (
                        <button
                          className="icon-btn"
                          aria-label={`Preparar parabéns para ${p.name}`}
                          onClick={() =>
                            openNotifications({
                              category: "aniversario",
                              recipient_id: p.linked_user_id || "",
                              title: `Feliz aniversário, ${p.name.split(" ")[0]}!`,
                            })
                          }
                        >
                          <Bell size={16} />
                        </button>
                      )}
                    </div>
                  ))
              ) : (
                <p className="muted">
                  Os aniversários ficam disponíveis à equipe autorizada.
                </p>
              )}
              {finance &&
                !people.some(
                  (p) =>
                    p.birthday &&
                    Number(p.birthday.split("-")[1]) === birthdayMonth,
                ) && (
                  <p className="muted">
                    Nenhum aniversário cadastrado neste mês.
                  </p>
                )}
            </section>
            <section className="white-card">
              <h3>
                <Bell size={18} /> Lembretes com carinho
              </h3>
              <p>
                Ative os avisos para receber comunicados. A equipe pode
                compartilhar um lembrete de contribuição no WhatsApp.
              </p>
              <button
                className="secondary"
                onClick={() =>
                  window.open(
                    "https://wa.me/?text=" +
                      encodeURIComponent(
                        "Paz e bem! A Capela Nossa Senhora Aparecida agradece seu carinho e sua contribuição. Se desejar, procure a Pastoral do Dízimo para informações sobre o dízimo. Que Deus abençoe sua família!",
                      ),
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
              >
                <Share2 size={16} /> Compartilhar lembrete
              </button>
              <small className="muted">
                O envio é feito por você; não enviamos cobranças automáticas.
              </small>
            </section>
          </div>
        </>
      )}
      {section === "Contribuir" && (
        <GiveFlow
          key={giveKind}
          initialKind={giveKind}
          pixKey={pixKey}
          pixName={settings?.pix_name}
          capelaWa={capelaWa}
          name={profile?.name}
          notify={notify}
          onHistory={profile?.role === "dizimista" ? () => { setSection("Meu histórico"); window.scrollTo({ top: 0 }); } : undefined}
        />
      )}
      {section === "Meu histórico" && (
        <>
        {profile?.role === "dizimista" && (
          <button type="button" className="mh-back" onClick={() => { setSection("Contribuir"); window.scrollTo({ top: 0 }); }}>
            <ChevronLeft size={18} /> Devolver ou ofertar
          </button>
        )}
        <section className="white-card my-history">
          <div className="mh-head">
            <div>
              <span className="eyebrow">MEU HISTÓRICO</span>
              <h2>Minhas contribuições</h2>
            </div>
            <div className="mh-year">
              <small>Total {year}</small>
              <b>{money(yearTotal())}</b>
            </div>
          </div>
          {/* A secretaria não forneceu os dados antigos: não há importação do histórico (12/12/2026). */}
          <p className="history-note"><Info size={19} /><span><b>Seu histórico começa com o app.</b> O que você devolveu antes não aparece aqui. Isso não quer dizer que falte alguma devolução.</span></p>
          <div className="mh-totals">
            {KINDS.map((k) => {
              const I = KIND_ICON[k];
              return (
                <div key={k} className={"mh-total " + kindClass(k)}>
                  <span className="mh-total-icon">
                    <I size={15} />
                  </span>
                  <small>{k}</small>
                  <b>
                    <em>R$</em> {moneyShort(yearTotal(k))}
                  </b>
                </div>
              );
            })}
          </div>
          <div className="segmented mh-filter">
            {["Todos", ...KINDS].map((k) => (
              <button
                key={k}
                className={historyKind === k ? "selected" : ""}
                onClick={() => setHistoryKind(k)}
              >
                {k}
              </button>
            ))}
          </div>
          {demo && (
            <p className="muted">
              Entre com sua conta para acompanhar seus pagamentos.
            </p>
          )}
          {!demo && (
            <div className="mh-list">
              {myPayments
                .filter((p) => historyKind === "Todos" || p.kind === historyKind)
                .map((p) => (
                  <HistoryItem key={p.id} p={p} proof={proof} />
                ))}
            </div>
          )}
          {!demo &&
            !myPayments.some(
              (p) => historyKind === "Todos" || p.kind === historyKind,
            ) && (
              <HistoryEmpty
                kind={historyKind}
                onGive={(k) => {
                  setGiveKind(k);
                  setSection("Contribuir");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            )}
          {!demo &&
            myPayments.some(
              (p) => historyKind === "Todos" || p.kind === historyKind,
            ) && (
              <MonthlyHistory
                payments={myPayments.filter(
                  (p) => historyKind === "Todos" || p.kind === historyKind,
                )}
                year={year}
                kind={historyKind}
              />
            )}
        </section>
        </>
      )}
      {quickPerson && finance && (
        <QuickLaunch
          key={quickPerson.id}
          offers={offers}
          simulate={simulate}
          person={quickPerson}
          payments={payments}
          db={db}
          session={session}
          guard={guard}
          notify={notify}
          onClose={() => setQuickId(null)}
          onSaved={load}
          onOpenDetail={
            peopleOnly
              ? () => {
                  setQuickId(null);
                  setDetailId(quickPerson.id);
                }
              : null
          }
        />
      )}
      {section === "Dizimistas" && finance && (detailPerson || detailId === "novo") && (
        <ParishionerDetail
          key={detailId}
          role={profile?.role}
          person={detailPerson}
          payments={payments}
          photos={photos}
          hasAvatar={people.length > 0 && "avatar_emoji" in people[0]}
          db={db}
          session={session}
          guard={guard}
          notify={notify}
          reload={load}
          draft={detailId === "novo" ? draft : null}
          accessDb={accessDb}
          adoption={adoptionOf?.[detailPerson?.id]}
          accessAllowed={accessAllowed}
          accessLink={accessLink}
          cardLink={cardLink}
          onBack={() => {
            setDetailId(null);
            setDraft(null);
          }}
          onCreated={async (id) => {
            // Cadastro feito a partir de um pedido "Quero ser dizimista": fecha o pedido.
            if (draft) {
              await db
                .from("membership_requests")
                .update({
                  status: "cadastrado",
                  parishioner_id: id,
                  handled_by: session?.user?.id,
                  handled_at: new Date().toISOString(),
                })
                .eq("id", draft.id);
              setDraft(null);
              setRequestsVersion((v) => v + 1);
            }
            setDetailId(id);
          }}
          onAccount={() => openAccount(detailPerson)}
          onProof={proof}
        />
      )}
      {section === "Dizimistas" && finance && (
        <div hidden={!!detailPerson || detailId === "novo"}>
          {showImport && (
            <ParishionerImport
              db={db}
              demo={demo || readOnly}
              online={online}
              notify={notify}
              onImported={load}
            />
          )}
          {!demo && (
            <MembershipRequests
              db={db}
              guard={guard}
              notify={notify}
              version={requestsVersion}
              onRegister={(r) => {
                setDraft(r);
                setDetailId("novo");
              }}
              onOpenPerson={(id) => setDetailId(id)}
            />
          )}
          <Parishioners
            people={people}
            payments={payments}
            photos={photos}
            adoption={adoptionOf}
            db={db}
            guard={guard}
            notify={notify}
            reload={load}
            initialFilter={requestEntry ? null : entry}
            onOpen={(p) => setDetailId(p.id)}
            onNew={() => setDetailId("novo")}
            onImport={() => setShowImport((v) => !v)}
            onPasswords={() => setPasswords(true)}
          />
          {passwords && (
            <AccessPasswords people={people} db={accessDb} allowed={accessAllowed} linkOf={cardLink} notify={notify} onClose={() => setPasswords(false)} />
          )}
        </div>
      )}
      {section === "Relatórios" && finance && (
        <>
          <button className="text-button" onClick={() => setSection("Dízimos")}>
            <ArrowLeft size={18} /> Voltar aos lançamentos
          </button>
          <Reports role={profile?.role} db={db} demo={demo} payments={payments} people={people} closings={closings} items={closingItems} notify={notify} />
        </>
      )}
      {section === "Dízimos" && finance && (
        <TitheMonth
          db={db}
          session={session}
          readOnly={demo || readOnly}
          simulate={simulate}
          linkOf={accessLink}
          people={people}
          payments={payments}
          closings={closings}
          items={closingItems}
          initialMonth={entry}
          percent={Number(settings?.parish_percent ?? 60)}
          goals={goals}
          onGoalSaved={(comp, g) => { setGoals((s) => ({ ...s, [comp]: g })); onGoal(comp, g); }}
          admin={admin}
          offers={offers}
          canConfirm={confirmPayments}
          guard={guard}
          notify={notify}
          reload={load}
          onPerson={(p) => setQuickId(p.id)}
          onProof={proof}
          onReports={() => setSection("Relatórios")}
          onSettings={() => setForm("pix")}
        />
      )}
      {section === "Mural" && (
        <>
          <div className="section-heading">
            <div>
              <h2>A vida da nossa capela</h2>
              <p>Comunicados, avisos, promoções e eventos.</p>
            </div>
            {staff && (
              <button className="primary" onClick={() => openNotice()}>
                <Plus size={17} /> Publicar
              </button>
            )}
          </div>
          {sortNotices(notices)
            .map((n) => (
              <article className={"white-card announcement nt-" + noticeState(n)} key={n.id}>
                <div className="nt-top">
                  <span className="tag">{n.category}</span>
                  {n.pinned && <span className="nt-pin"><Pin size={13} aria-hidden="true" /> Fixado no topo</span>}
                  <span className={"nt-period nt-" + noticeState(n)}><CalendarDays size={13} /> {noticeLabel(n)}</span>
                </div>
                <h2>{n.title}</h2>
                <p>{n.body}</p>
                <div>
                  <small>
                    {new Date(n.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(", ", " às ")}
                  </small>
                  {staff && (
                    <button className="text-button" onClick={() => openNotice(n)}>
                      <CalendarDays size={16} /> Período e destaque
                    </button>
                  )}
                  {staff && (
                    <button
                      className="text-button"
                      onClick={() =>
                        openNotifications({
                          category: n.category.toLowerCase().includes("promo")
                            ? "promocao"
                            : "comunicado",
                          title: n.title.slice(0, 80),
                          body: n.body.slice(0, 240),
                        })
                      }
                    >
                      <Bell size={16} /> Notificar
                    </button>
                  )}
                  <button
                    className="text-button"
                    onClick={() =>
                      window.open(
                        "https://wa.me/?text=" +
                          encodeURIComponent(
                            `*Capela Nossa Senhora Aparecida*\n\n*${n.title}*\n${n.body}`,
                          ),
                        "_blank",
                        "noopener,noreferrer",
                      )
                    }
                  >
                    <Share2 size={16} /> Compartilhar
                  </button>
                </div>
              </article>
            ))}
          {!notices.length && (
            <div className="empty">
              <Bell />
              <h3>Em breve, novidades por aqui.</h3>
            </div>
          )}
        </>
      )}
      {section === "Notificações" && (
        <Notifications
          db={db}
          profile={profile}
          session={session}
          demo={demo}
          readOnly={readOnly}
          notify={notify}
          online={online}
          Select={Select}
          enablePush={enablePush}
          intent={notificationIntent}
          people={people}
          payments={payments}
          onPeopleReload={load}
        />
      )}
      {form && (
        <div className="modal-backdrop" onClick={() => !busy && guardForm(closeForm)}>
          <section
            ref={formBox}
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Novo registro"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close icon-btn"
              aria-label="Fechar"
              onClick={() => guardForm(closeForm)}
            >
              <X size={20} />
            </button>
            <h2>
              {form === "account"
                ? "Conta no app"
                : form === "notice"
                  ? editing?.id ? "Editar comunicado" : "Novo comunicado"
                  : form === "pix"
                    ? "Pix da comunidade"
                    : "Registrar contribuição"}
            </h2>
            <ResponsiveForm onSubmit={submit}>
              {form === "account" && (
                <label>
                  Conta no app de {editing?.name}
                  <Select
                    label="Conta no app"
                    value={linkTo}
                    options={[
                      { value: "", label: "Sem conta vinculada" },
                      ...(linkTo && !accounts.some((a) => a.id === linkTo)
                        ? [{ value: linkTo, label: "Conta vinculada atual" }]
                        : []),
                      ...accounts.map((a) => ({
                        value: a.id,
                        label: a.name + (a.email ? " · " + a.email : ""),
                      })),
                    ]}
                    onChange={setLinkTo}
                  />
                  <small className="muted">
                    Confira a identidade. A pessoa passa a ver no app o
                    histórico lançado neste cadastro.
                  </small>
                </label>
              )}
              {form === "notice" && (
                <>
                  <label>
                    Título
                    <input name="title" required maxLength={150} value={noticeAssist.title} onChange={(e) => noticeAssist.onTitle(e.target.value)} onBlur={noticeAssist.blurTitle} autoComplete="off" />
                  </label>
                  <div className="field-label">
                    Categoria
                    <div className="segmented">
                      {NOTICE_CATEGORIES.map((c) => (
                        <button
                          type="button"
                          key={c}
                          className={noticeCategory === c ? "selected" : ""}
                          onClick={() => setNoticeCategory(c)}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <input type="hidden" name="category" value={noticeCategory} />
                  </div>
                  <div className="na-field">
                    <label>
                      Mensagem
                      <textarea name="body" required rows={5} maxLength={5000} value={noticeAssist.body} onChange={(e) => noticeAssist.onBody(e.target.value)} onBlur={noticeAssist.blurBody} />
                    </label>
                    <NoticeAssistBar a={noticeAssist} />
                  </div>
                  <div className="field-label nt-form">
                    Tempo no app
                    <div className="nt-dates">
                      <label>
                        Início
                        <DateInput value={noticeStart} onChange={(v) => { setNoticeStart(v); if (v && noticeEnd && noticeEnd < v) setNoticeEnd(addDays(v, 6)); }} aria-label="Data de início" />
                      </label>
                      <label>
                        Término
                        <DateInput value={noticeEnd} min={noticeStart || undefined} onChange={setNoticeEnd} aria-label="Data de término" />
                      </label>
                    </div>
                    <div className="nt-quick">
                      {QUICK_PERIODS.map((q) => (
                        <button type="button" key={q.days} className={noticeStart && noticeEnd === addDays(noticeStart, q.days) ? "selected" : ""} onClick={() => noticeStart && setNoticeEnd(addDays(noticeStart, q.days))}>
                          {q.label}
                        </button>
                      ))}
                    </div>
                    <small className="muted">O comunicado aparece no app do dizimista só entre essas datas. Depois some sozinho.</small>
                  </div>
                  <CheckBox checked={noticePinned} onChange={setNoticePinned}>Fixar no topo do mural, acima dos outros avisos</CheckBox>
                </>
              )}
              {form === "pix" && (
                <>
                  <p className="muted">
                    Use somente a chave oficial autorizada pela comunidade.
                  </p>
                  <label>
                    Chave Pix
                    <input
                      name="key"
                      required
                      maxLength={77}
                      defaultValue={
                        settings?.pix_key || "uniao.mitra@hotmail.com"
                      }
                    />
                  </label>
                  <label>
                    Nome do beneficiário (como aparece no banco)
                    <input
                      name="name"
                      maxLength={25}
                      defaultValue={settings?.pix_name || ""}
                    />
                  </label>
                  <label>
                    WhatsApp da capela (para receber comprovantes)
                    <input
                      name="whatsapp"
                      inputMode="tel"
                      placeholder="(44) 99999-9999"
                      defaultValue={settings?.whatsapp ? settings.whatsapp.slice(2) : ""}
                    />
                    <small className="muted">
                      O fiel abre a conversa com este número direto pelo app.
                    </small>
                  </label>
                  <label>
                    Cidade
                    <input
                      name="city"
                      required
                      maxLength={15}
                      defaultValue={settings?.pix_city || "Palotina"}
                    />
                  </label>
                </>
              )}
              {form === "contribution" && (
                <>
                  <label>
                    Tipo
                    <Select
                      value={giving}
                      options={KINDS}
                      onChange={setGiving}
                    />
                  </label>
                  <label>
                    Valor
                    <MoneyInput name="amount" value={amount} onChange={setAmount} />
                  </label>
                  <label>
                    Data do pagamento
                    <DateInput name="date" required value={payDate} max={dateKey(new Date())} onChange={setPayDate} />
                  </label>
                  <label>
                    Mês de referência
                    <Select
                      label="Mês de referência"
                      value={payComp}
                      options={Array.from({ length: 13 }, (_, i) => shiftMonth(monthNow, 1 - i)).map((c) => ({ value: c, label: monthLabel(c) }))}
                      onChange={setPayComp}
                    />
                    <input type="hidden" name="competence" value={payComp} />
                  </label>
                  {finance && (
                    <label>
                      Dizimista (opcional)
                      <Select
                        label="Dizimista"
                        value={personId}
                        options={[{ value: "", label: "Não vinculado" }, ...people.map((p) => ({ value: p.id, label: p.name }))]}
                        onChange={setPersonId}
                      />
                      <input type="hidden" name="person" value={personId} />
                    </label>
                  )}
                  {finance && <MethodChoice value={payMethod} onChange={setPayMethod} />}
                  {(!finance || payMethod === "Pix") && (
                  <FileButton accept="image/jpeg,image/png,application/pdf" onFile={setFile}>
                    <Upload size={20} /> <span>{file ? file.name : "Selecionar comprovante"}<small>JPG, PNG ou PDF, até 10 MB</small></span>
                  </FileButton>
                  )}
                  <p className="muted">
                    {finance ? "Entra já confirmado." : "O registro será criado como pendente de conferência."}
                  </p>
                </>
              )}
              <button className="primary full" disabled={busy}>
                {busy ? "Salvando…" : form === "notice" ? (editing?.id ? "Salvar alterações" : "Publicar") : "Salvar registro"}
              </button>
            </ResponsiveForm>
          </section>
        </div>
      )}
    </>
    </React.Suspense>
  );
}
// Histórico do fiel (Meu dízimo > Meu histórico): ícone e cor por tipo.
const KIND_ICON = { Dízimo: Heart, Oferta: HandCoins, Contribuição: HandHeart };
const kindClass = (k) =>
  ({ Dízimo: "k-dizimo", Oferta: "k-oferta", Contribuição: "k-contrib" })[k] ||
  "k-dizimo";
const shortDate = (d) => d.split("-").reverse().join("/");
// Cartões de total: sem centavos quando o valor é redondo (cabe numa linha só).
const moneyShort = (n) =>
  Number(n).toLocaleString("pt-BR", {
    minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2,
    maximumFractionDigits: 2,
  });

function HistoryItem({ p, proof }) {
  const I = KIND_ICON[p.kind] || Heart;
  const method = p.method || "Pix";
  const ok = p.status === "Confirmado";
  const cancelled = p.status === "Cancelado";
  // Referência só quando o mês do dízimo é diferente do mês em que foi pago.
  const ref =
    p.kind === "Dízimo" && p.competence && !p.paid_on.startsWith(p.competence)
      ? " · ref. " + monthLabel(p.competence)
      : "";
  return (
    <div className={"mh-item " + kindClass(p.kind)}>
      <span className="mh-item-icon">
        <I size={18} />
      </span>
      <div className="mh-item-main">
        <b>{p.kind}</b>
        <small>
          <span>{shortDate(p.paid_on)}</span> · <span>{method}{ref}</span>
        </small>
        {p.proof_path && (
          <button className="text-button" onClick={() => proof(p)}>
            Ver comprovante
          </button>
        )}
      </div>
      <div className="mh-item-side">
        <b>{money(p.amount)}</b>
        <span className={"mh-status " + (ok ? "ok" : cancelled ? "off" : "wait")}>
          {ok ? <Check size={12} /> : cancelled ? <X size={12} /> : <Clock size={12} />}
          {ok ? "Confirmado" : cancelled ? "Cancelado" : "Em conferência"}
        </span>
      </div>
    </div>
  );
}

// Por mês (minimalista): janeiro até o mês atual, do mais recente ao mais antigo.
// Mês = referência (competência) ou data do pagamento; só valores confirmados.
const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function MonthlyHistory({ payments, year, kind }) {
  const sums = Array(12).fill(0);
  for (const p of payments) {
    if (p.status !== "Confirmado") continue;
    const [y, m] = (p.competence || p.paid_on).split("-");
    if (Number(y) === year) sums[Number(m) - 1] += Number(p.amount);
  }
  const last = year === new Date().getFullYear() ? new Date().getMonth() : 11;
  const months = sums.slice(0, last + 1).map((v, i) => ({ i, v })).reverse();
  const max = Math.max(1, ...sums);
  return (
    <div className={"mh-months " + (kind === "Todos" ? "k-dizimo" : kindClass(kind))}>
      <span className="mh-months-title">Por mês · {year}</span>
      {months.map(({ i, v }) => (
        <div key={i} className={"mh-month" + (v ? "" : " zero")}>
          <span className="mh-month-name">{MONTH_SHORT[i]}</span>
          <span className="mh-month-bar">
            <i style={{ width: v ? Math.max(4, (v / max) * 100) + "%" : 0 }} />
          </span>
          <b>{v ? money(v) : "—"}</b>
        </div>
      ))}
    </div>
  );
}

const EMPTY_HISTORY = {
  Todos: {
    title: "Sua caminhada começa aqui",
    text: "Quando a equipe registrar sua devolução do dízimo, ofertas ou contribuições, tudo aparece nesta lista.",
    give: "Dízimo",
    cta: "Devolver o dízimo",
  },
  Dízimo: {
    title: "Nenhuma devolução do dízimo ainda",
    text: "Assim que a equipe confirmar sua devolução, ela aparece aqui, mês a mês.",
    give: "Dízimo",
    cta: "Devolver o dízimo",
  },
  Oferta: {
    title: "Nenhuma oferta realizada via Pix",
    text: "Sua oferta ajuda a manter nossa capela viva e acolhedora. Que tal fazer a primeira?",
    give: "Oferta",
    cta: "Fazer uma oferta",
  },
  Contribuição: {
    title: "Nenhuma contribuição realizada via Pix",
    text: "As contribuições ajudam nas festas, reformas e ações da nossa comunidade.",
    give: "Contribuição",
    cta: "Contribuir agora",
  },
};

function HistoryEmpty({ kind, onGive }) {
  const e = EMPTY_HISTORY[kind] || EMPTY_HISTORY.Todos;
  const I = KIND_ICON[e.give] || Heart;
  return (
    <div className={"mh-empty " + kindClass(e.give)}>
      <span className="mh-empty-icon">
        <I size={26} />
      </span>
      <b>{e.title}</b>
      <p>{e.text}</p>
      <button className="mh-empty-cta" onClick={() => onGive(e.give)}>
        <I size={18} /> {e.cta}
      </button>
    </div>
  );
}

function Payment({ p, proof, action, person }) {
  const method = p.method || "Pix";
  return (
    <div className="payment-row">
      <div className="payment-icon">
        <Heart size={19} />
      </div>
      <div>
        <b>
          {p.kind} · {money(p.amount)}
        </b>
        <p>
          {person ? person + " · " : "Pago em "}
          {p.paid_on.split("-").reverse().join("/")}
          <br />
          Competência {p.competence}
        </p>
      </div>
      <div className="payment-actions">
        <span className={"tag method " + method.toLowerCase()}>{method}</span>
        <span className="tag">{p.status}</span>
        {p.proof_path && (
          <button className="text-button" onClick={() => proof(p)}>
            Ver comprovante
          </button>
        )}
        {action}
      </div>
    </div>
  );
}
