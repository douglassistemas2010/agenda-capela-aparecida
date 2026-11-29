import ResponsiveForm from "./ResponsiveForm";
// Telas da equipe carregadas sob demanda (o app do fiel fica mais leve).
const Notifications = React.lazy(() => import("./Notifications"));
const ParishionerImport = React.lazy(() => import("./ParishionerImport"));
const MonthlyLaunch = React.lazy(() => import("./MonthlyLaunch"));
const CelebrationMode = React.lazy(() => import("./CelebrationMode"));
const Reports = React.lazy(() => import("./Reports"));
const ParishionerDetail = React.lazy(() => import("./ParishionerDetail"));
import QuickLaunch, { CodeLauncher, TitheReturn, MethodChoice } from "./QuickLaunch";
import React, { useState, useEffect } from "react";
import {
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
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CircleCheck,
  Clock,
  CircleDashed,
  MessageCircle,
  Receipt,
} from "lucide-react";
import QRCode from "qrcode";
import { pixPayload } from "./pix";
import { waLink, waNumber, thanksMessage, monthStatus, monthLabel } from "./whatsapp";
import { dateKey } from "./domain";
import { canOrganize, canManageContributions, canConfirm } from "./roles";
import { canNotify } from "./notification-domain";
// Tipos de pagamento por Pix (banco: contributions_kind_check, migração 010).
export const KINDS = ["Dízimo", "Oferta", "Contribuição"];
// Categorias do mural: viram filtros na página inicial do fiel.
export const NOTICE_CATEGORIES = ["Comunicado", "Aviso", "Celebração", "Promoção"];
// Filtro do dízimo do mês (Dizimistas, só equipe).
const TITHE_KEYS = {
  Todos: null,
  Pagos: "pago",
  "Em conferência": "conferencia",
  "Em aberto": "aberto",
};
function TitheTag({ status }) {
  const [I, label] =
    status === "pago"
      ? [CircleCheck, "Pago"]
      : status === "conferencia"
        ? [Clock, "Em conferência"]
        : [CircleDashed, "Em aberto"];
  return (
    <span className={"tithe-tag " + status} title={"Dízimo do mês: " + label}>
      <I size={14} /> {label}
    </span>
  );
}
const SECTION_LABELS = { Financeiro: "Conferência", Contribuir: "Devolver e ofertar", Celebração: "Na celebração" };
const STATUS_ORDER = { aberto: 0, conferencia: 1, pago: 2 };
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
}) {
  const [section, setSection] = useState(initialSection),
    [people, setPeople] = useState([]),
    [payments, setPayments] = useState([]),
    [notices, setNotices] = useState([]),
    [settings, setSettings] = useState(null),
    [form, setForm] = useState(null),
    [busy, setBusy] = useState(false),
    [range, setRange] = useState("Mês"),
    [qr, setQr] = useState(""),
    [pix, setPix] = useState(""),
    [giving, setGiving] = useState(initialKind),
    [historyKind, setHistoryKind] = useState("Todos"),
    [noticeCategory, setNoticeCategory] = useState("Comunicado"),
    [amount, setAmount] = useState(""),
    [file, setFile] = useState(null),
    [personId, setPersonId] = useState(""),
    [editing, setEditing] = useState(null),
    [personActive, setPersonActive] = useState(true),
    [peopleQuery, setPeopleQuery] = useState(""),
    [peopleStatus, setPeopleStatus] = useState("Todos"),
    [tithe, setTithe] = useState("Todos"),
    [detailId, setDetailId] = useState(null),
    [quickId, setQuickId] = useState(null),
    [returnId, setReturnId] = useState(null),
    [payMethod, setPayMethod] = useState("Dinheiro"),
    [sort, setSort] = useState({ key: "name", dir: 1 }),
    [showImport, setShowImport] = useState(false),
    [accounts, setAccounts] = useState([]),
    [linkTo, setLinkTo] = useState("");
  const plain = (t) =>
    String(t || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
  const detailPerson = detailId ? people.find((x) => x.id === detailId) : null;
  const quickPerson = quickId ? people.find((x) => x.id === quickId) : null;
  const monthPaid = (person) =>
    payments
      .filter((x) => x.parishioner_id === person.id && x.kind === "Dízimo" && x.competence === monthNow)
      .reduce((s, x) => s + Number(x.amount), 0);
  // Última contribuição: a mais recente entre o app e o relatório da Cúria.
  const lastOf = (person) => {
    const app = payments
      .filter((x) => x.parishioner_id === person.id)
      .reduce((m, x) => (x.paid_on > m ? x.paid_on : m), "");
    const legacy = person.legacy_last_contribution || "";
    return app > legacy ? app : legacy;
  };
  const Sortable = ({ k, children }) => (
    <th aria-sort={sort.key === k ? (sort.dir > 0 ? "ascending" : "descending") : "none"}>
      <button
        className={"th-sort" + (sort.key === k ? " on" : "")}
        onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? -s.dir : 1 }))}
      >
        {children}
        {sort.key === k ? (sort.dir > 0 ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}
      </button>
    </th>
  );
  const statusOf = (person) => monthStatus(payments, person.id, monthNow);
  const visiblePeople = people
    .filter((p) =>
      tithe === "Todos" ? true : statusOf(p) === TITHE_KEYS[tithe],
    )
    .filter((p) =>
      peopleStatus === "Todos"
        ? true
        : peopleStatus === "Ativos"
          ? p.active !== false
          : p.active === false,
    )
    .filter((p) => {
      const q = plain(peopleQuery.trim());
      if (!q) return true;
      return plain(
        [p.name, p.external_code, p.phone, p.secondary_phone, p.email, p.city]
          .filter(Boolean)
          .join(" "),
      ).includes(q);
    })
    .sort((a, b) => {
      const by = {
        code: () => (Number(a.external_code) || 1e9) - (Number(b.external_code) || 1e9),
        status: () => STATUS_ORDER[statusOf(a)] - STATUS_ORDER[statusOf(b)],
        month: () => monthPaid(a) - monthPaid(b),
        last: () => (lastOf(a) || "").localeCompare(lastOf(b) || ""),
        active: () => Number(a.active === false) - Number(b.active === false),
      }[sort.key];
      return (by ? by() * sort.dir : 0) || a.name.localeCompare(b.name, "pt-BR") * (sort.key === "name" ? sort.dir : 1);
    });
  function openPerson(p = null) {
    setEditing(p);
    setLinkTo(p?.linked_user_id || "");
    // Contas de fiéis só para a equipe (RPC também bloqueia no banco).
    if (p && db && !demo && staff)
      db.rpc("dizimista_accounts").then(({ data, error }) =>
        error ? notify(error.message) : setAccounts(data || []),
      );
    setPersonActive(p ? p.active !== false : true);
    setForm("person");
  }
  async function remindOpen() {
    if (!guard()) return;
    if (
      !window.confirm(
        "Enviar notificação de lembrete do dízimo de " +
          monthLabel(monthNow) +
          " só para os dizimistas com conta no app que ainda não contribuíram?",
      )
    )
      return;
    setBusy(true);
    try {
      const { data, error } = await db.rpc("queue_notification", {
        p_category: "lembrete_dizimo",
        p_title: "Devolução do dízimo de " + monthLabel(monthNow).split("/")[0],
        p_body:
          "Sua devolução do dízimo deste mês ainda está em aberto. Faça pelo app via Pix e envie o comprovante. Obrigado!",
        p_audience: "dizimo_pendente",
        p_recipient: null,
        p_contribution: null,
        p_scheduled_at: null,
        p_request_id: crypto.randomUUID(),
      });
      if (error) throw error;
      const sent = await db.functions.invoke("send-push", {
        body: { campaign_id: data },
      });
      notify(
        sent.error
          ? "Lembrete salvo na fila; o serviço de envio não respondeu."
          : "Lembrete enviado. Veja aceites em Comunidade > Notificações.",
      );
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  function registerFor(person) {
    setPersonId(person?.id || "");
    setGiving("Dízimo");
    setFile(null);
    setForm("contribution");
  }
  function thank(pay) {
    const person = people.find((x) => x.id === pay.parishioner_id);
    const link = person && waLink(person.phone || person.secondary_phone, thanksMessage({
      name: person.name, kind: pay.kind, amount: pay.amount, competence: pay.competence,
    }));
    if (!link)
      return notify("Cadastre o celular com DDD deste dizimista para agradecer pelo WhatsApp.");
    window.open(link, "_blank", "noopener,noreferrer");
  }
  function closeForm() {
    setForm(null);
    setEditing(null);
  }
  const [notificationIntent, setNotificationIntent] = useState(null);
  function openNotifications(intent) {
    setNotificationIntent(intent);
    setSection("Notificações");
  }
  const finance = canManageContributions(profile?.role),
    staff = canOrganize(profile?.role),
    confirmPayments = canConfirm(profile?.role),
    admin = profile?.role === "admin";
  async function load() {
    if (!db) return;
    const tables = [
      "announcements",
      "community_settings",
      ...(finance ? ["parishioners"] : []),
      "contributions",
    ];
    const results = await Promise.all(
      tables.map((t) => db.from(t).select("*")),
    );
    results.forEach((r, i) => {
      if (r.error) return notify(r.error.message);
      if (tables[i] === "announcements") setNotices(r.data);
      if (tables[i] === "community_settings") setSettings(r.data[0]);
      if (tables[i] === "parishioners") setPeople(r.data);
      if (tables[i] === "contributions") setPayments(r.data);
    });
  }
  useEffect(() => {
    if (demo) {
      setPeople([
        {
          id: "1",
          name: "Maria da Conceição",
          birthday: "1980-11-25",
          phone: "Exemplo",
          email: "Dados ilustrativos",
          active: true,
        },
        {
          id: "2",
          name: "José Antônio",
          birthday: "1975-11-28",
          phone: "Exemplo",
          active: true,
        },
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
            paid_on: comp + "-0" + ((i % 8) + 1),
            competence: comp,
            parishioner_id: i % 5 === 3 ? "2" : "1",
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
        },
      ]);
    } else load();
  }, []);
  useEffect(() => {
    setQr("");
    setPix("");
    if (!settings?.pix_key || !settings?.pix_name || !settings?.pix_city)
      return;
    const payload = pixPayload(
      settings.pix_key,
      settings.pix_name,
      settings.pix_city,
      Number(amount),
    );
    setPix(payload);
    QRCode.toDataURL(payload, {
      margin: 2,
      width: 260,
      errorCorrectionLevel: "M",
    })
      .then(setQr)
      .catch(() => notify("Não foi possível gerar o QR Code."));
  }, [settings, amount]);
  function guard() {
    if (readOnly) {
      notify("Modo análise: somente visualização, nada foi gravado.");
      return false;
    }
    if (demo) {
      notify("Demonstração: ative o banco online para registrar dados reais.");
      return false;
    }
    if (!online) {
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
      if (form === "person") {
        // Campo apagado pelo usuário vira vazio (null) no banco.
        const val = (k) => String(f.get(k) ?? "").trim() || null;
        const data = {
          name: val("name"),
          email: val("email"),
          phone: val("phone"),
          birthday: val("birthday"),
          notes: val("notes"),
        };
        if (!data.name) throw Error("Informe o nome do dizimista.");
        if (editing) {
          result = await db
            .from("parishioners")
            .update({
              ...data,
              secondary_phone: val("secondary_phone"),
              address: val("address"),
              city: val("city"),
              active: personActive,
            })
            .eq("id", editing.id)
            .select("id");
          if (!result.error && !result.data?.length)
            throw Error(
              "O cadastro não foi alterado. Confira se seu perfil tem permissão.",
            );
          if (!result.error && linkTo !== (editing.linked_user_id || "")) {
            const link = await db.rpc("link_parishioner_account", {
              p_person_id: editing.id,
              p_user_id: linkTo || null,
            });
            if (link.error) throw link.error;
          }
        } else
          result = await db.from("parishioners").insert({
            ...data,
            created_by: session.user.id,
          });
      }
      if (form === "notice") {
        result = await db.from("announcements").insert({
          title: f.get("title"),
          body: f.get("body"),
          category: f.get("category"),
          created_by: session.user.id,
        });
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
          status: finance && method === "Dinheiro" ? "Confirmado" : "Pendente",
        });
        if (result.error && proof_path)
          await db.storage.from("receipts").remove([proof_path]);
      }
      if (result?.error) throw result.error;
      const wasEditing = form === "person" && editing;
      closeForm();
      setFile(null);
      notify(wasEditing ? "Cadastro atualizado no banco." : "Registro salvo online.");
      load();
    } catch (err) {
      notify(err.message);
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
    if (error) notify(error.message);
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
    if (error) notify(error.message);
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
      notify(err.message);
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
  // Comprovante anual do fiel: abre uma página pronta para imprimir/salvar PDF.
  function annualReceipt(y) {
    const rows = myPayments
      .filter((p) => p.status === "Confirmado" && p.paid_on.startsWith(String(y)))
      .sort((a, b) => a.paid_on.localeCompare(b.paid_on));
    const sum = (k) => rows.filter((p) => !k || p.kind === k).reduce((s, p) => s + Number(p.amount), 0);
    const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const w = window.open("", "_blank");
    if (!w) return notify("Permita abrir janelas para gerar o comprovante.");
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comprovante ${y}</title>
<style>body{font-family:Arial,sans-serif;color:#152038;max-width:720px;margin:32px auto;padding:0 20px}
h1{font-size:22px;margin:0}h2{font-size:15px;color:#76819a;font-weight:normal;margin:4px 0 24px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:8px;border-bottom:1px solid #e6eaf2;text-align:left}
td.v,th.v{text-align:right}.tot td{font-weight:bold;border-top:2px solid #0f2958}
.box{display:flex;gap:12px;margin:16px 0}.box div{flex:1;background:#f2f4f9;border-radius:10px;padding:10px}
.box b{display:block;font-size:18px}small{color:#76819a}button{margin:20px 0;padding:12px 20px;font-size:16px}
@media print{button{display:none}}</style></head><body>
<h1>Capela Nossa Senhora Aparecida</h1><h2>Bairro União · Palotina — Comprovante de devoluções e ofertas ${y}</h2>
<p><b>${esc(profile?.name || "")}</b></p>
<div class="box"><div><small>Dízimo</small><b>${money(sum("Dízimo"))}</b></div><div><small>Ofertas</small><b>${money(sum("Oferta"))}</b></div><div><small>Contribuições</small><b>${money(sum("Contribuição"))}</b></div></div>
<table><thead><tr><th>Data</th><th>Tipo</th><th>Referência</th><th>Forma</th><th class="v">Valor</th></tr></thead><tbody>
${rows.map((p) => `<tr><td>${p.paid_on.split("-").reverse().join("/")}</td><td>${esc(p.kind)}</td><td>${esc(monthLabel(p.competence))}</td><td>${esc(p.method || "Pix")}</td><td class="v">${money(p.amount)}</td></tr>`).join("")}
<tr class="tot"><td colspan="4">Total ${y}</td><td class="v">${money(sum())}</td></tr></tbody></table>
<p><small>Somente valores confirmados pela equipe da capela. Emitido em ${new Date().toLocaleDateString("pt-BR")}.</small></p>
<button onclick="print()">Imprimir ou salvar em PDF</button></body></html>`);
    w.document.close();
  }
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
  return (
    <React.Suspense fallback={<p className="muted">Carregando…</p>}>
    <>
      {peopleOnly ? (
        <section className="page-heading">
          <div>
            <p className="eyebrow">CADASTRO DA COMUNIDADE</p>
            <h1>
              Dizimistas<span className="greeting-dot">.</span>
            </h1>
            <p>
              Botão verde: lançar a devolução do mês (valor e forma). Nome: ficha com
              cadastro e histórico. Número: vários meses, oferta ou comprovante do Pix.
            </p>
          </div>
        </section>
      ) : (
      <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">
            {area === "Financeiro"
              ? "GESTÃO FINANCEIRA"
              : area === "Comunicação"
                ? "FALAR COM A COMUNIDADE"
                : "FÉ QUE SE TRANSFORMA EM CUIDADO"}
          </p>
          <h1>
            {area || (profile?.role === "dizimista" ? "Meu dízimo" : "Nossa comunidade")}
            <span className="greeting-dot">.</span>
          </h1>
          <p>
            {area === "Financeiro"
              ? "Contribuições, comprovantes e conferência."
              : area === "Comunicação"
                ? "Mural da página inicial do fiel e notificações no celular."
                : profile?.role === "dizimista"
                  ? "Devolva o dízimo por Pix e acompanhe seu histórico."
                  : "Generosidade, encontros e vida em comunhão."}
          </p>
        </div>
      </section>
      <div className="community-tabs">
        {(only ||
        (profile?.role === "dizimista"
          ? ["Contribuir", "Meu histórico"]
          : [
              "Visão geral",
              "Contribuir",
              ...(finance ? ["Financeiro"] : []),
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
      </div>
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
                    <Gift />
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
                        "Paz e bem! A Capela Nossa Senhora Aparecida agradece seu carinho e sua contribuição. Se desejar, procure a Pastoral do Dízimo para informações sobre dízimos e ofertas. Que Deus abençoe sua família!",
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
        <div className="community-grid">
          <section className="white-card">
            <span className="eyebrow">DEVOLUÇÃO E OFERTAS VIA PIX</span>
            <h2>O que você deseja fazer?</h2>
            <div className="give-kinds" role="radiogroup" aria-label="Tipo de contribuição">
              {KINDS.map((k) => (
                <button
                  role="radio"
                  aria-checked={giving === k}
                  className={giving === k ? "selected" : ""}
                  onClick={() => setGiving(k)}
                  key={k}
                >
                  {giving === k ? <Check size={20} /> : <Heart size={20} />} {k === "Dízimo" ? "Devolver dízimo" : k}
                </button>
              ))}
            </div>
            <ol className="give-steps">
              <li>
                <span className="step-n">1</span>
                <div>
                  <b>Copie a chave Pix da capela</b>
                  <span className="pix-email">{pixKey}</span>
                  <button
                    className="return-btn big pulse-green"
                    onClick={() => copy(pixKey, "Chave Pix copiada! Agora abra o app do seu banco.")}
                  >
                    <Copy size={20} /> Copiar chave Pix
                  </button>
                </div>
              </li>
              <li>
                <span className="step-n">2</span>
                <div>
                  <b>Faça o Pix no app do seu banco</b>
                  <span>
                    Toque em Pix e escolha a opção de chave. Cole a chave e
                    digite o valor {giving === "Dízimo" ? "da sua devolução do dízimo" : giving === "Oferta" ? "da sua oferta" : "da sua contribuição"}.
                  </span>
                </div>
              </li>
              <li>
                <span className="step-n">3</span>
                <div>
                  <b>Envie o comprovante</b>
                  <span>
                    {capelaWa
                      ? "Mande a foto do comprovante no WhatsApp da capela ou envie pelo app."
                      : "Assim ele aparece no seu histórico."}
                  </span>
                  {capelaWa && (
                    <a
                      className="return-btn big wa-btn"
                      href={`https://wa.me/${capelaWa}?text=${encodeURIComponent(
                        `Olá! Sou ${String(profile?.name || "").trim() || "dizimista"}. Segue o comprovante do Pix da minha ${
                          giving === "Dízimo" ? "devolução do dízimo" : giving.toLowerCase()
                        } de ${monthLabel(monthNow)}.`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle size={20} /> Enviar pelo WhatsApp da capela
                    </a>
                  )}
                  <button
                    className="secondary full big"
                    onClick={() => {
                      setFile(null);
                      setForm("contribution");
                    }}
                  >
                    <Upload size={20} /> {capelaWa ? "Enviar pelo app" : "Enviar comprovante"}
                  </button>
                </div>
              </li>
            </ol>
            {qr && (
              <details className="qr-more">
                <summary>Prefere QR Code ou Pix copia e cola?</summary>
                <label>
                  Valor (R$)
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0,00"
                  />
                </label>
                <div className="qr">
                  <img src={qr} alt="QR Code Pix da comunidade" />
                  <p>{settings.pix_name}</p>
                  <small>Confira o destinatário no app do seu banco.</small>
                  <button
                    className="secondary full"
                    onClick={() => copy(pix, "Código Pix copiado.")}
                  >
                    <Copy size={16} /> Copiar Pix copia e cola
                  </button>
                </div>
              </details>
            )}
            <small className="muted">
              A equipe confere o comprovante e confirma no seu histórico.
            </small>
          </section>
          {profile?.role === "dizimista" ? (
          <section className="white-card">
            <h3>Seu histórico</h3>
            <p className="muted">
              Veja todos os seus dízimos, ofertas e contribuições, com a
              situação de cada um.
            </p>
            <button
              className="secondary full"
              onClick={() => setSection("Meu histórico")}
            >
              <FileCheck size={16} /> Abrir meu histórico
            </button>
          </section>
          ) : (
          <section className="white-card">
            <h3>Minhas contribuições</h3>
            {demo ? (
              <p className="muted">
                Entre com sua conta para acompanhar seus pagamentos.
              </p>
            ) : (
              payments
                .filter(
                  (p) =>
                    (profile?.role === "dizimista" && !readOnly) ||
                    p.user_id === session.user.id,
                )
                .sort((a, b) => b.paid_on.localeCompare(a.paid_on))
                .map((p) => <Payment key={p.id} p={p} proof={proof} />)
            )}
            {!demo &&
              !payments.some(
                (p) =>
                  (profile?.role === "dizimista" && !readOnly) ||
                  p.user_id === session.user.id,
              ) && (
              <p className="muted">Seus registros aparecerão aqui.</p>
            )}
            {admin && (
              <button className="secondary full" onClick={() => setForm("pix")}>
                <Settings size={16} /> Configurar Pix da comunidade
              </button>
            )}
          </section>
          )}
        </div>
      )}
      {section === "Meu histórico" && (
        <section className="white-card">
          <span className="eyebrow">MEU HISTÓRICO</span>
          <h2>Minhas contribuições</h2>
          <div className="history-totals">
            {KINDS.map((k) => (
              <div key={k}>
                <small>{k} · {year}</small>
                <b>
                  {money(
                    myPayments
                      .filter(
                        (p) =>
                          p.kind === k &&
                          p.status === "Confirmado" &&
                          p.paid_on.startsWith(String(year)),
                      )
                      .reduce((sum, p) => sum + Number(p.amount), 0),
                  )}
                </b>
              </div>
            ))}
          </div>
          <div className="segmented">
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
          {!demo &&
            myPayments
              .filter((p) => historyKind === "Todos" || p.kind === historyKind)
              .map((p) => <Payment key={p.id} p={p} proof={proof} />)}
          {!demo &&
            !myPayments.some(
              (p) => historyKind === "Todos" || p.kind === historyKind,
            ) && <p className="muted">Seus registros aparecerão aqui.</p>}
          <small className="muted">
            Os totais somam apenas pagamentos já confirmados pela equipe.
          </small>
          {!demo && (
            <button className="secondary full big" onClick={() => annualReceipt(year)}>
              <FileCheck size={18} /> Comprovante anual {year} (imprimir ou PDF)
            </button>
          )}
        </section>
      )}
      {returnId && finance && people.find((x) => x.id === returnId) && (
        <TitheReturn
          key={returnId}
          person={people.find((x) => x.id === returnId)}
          payments={payments}
          db={db}
          session={session}
          guard={guard}
          notify={notify}
          onSaved={load}
          onClose={() => setReturnId(null)}
        />
      )}
      {quickPerson && finance && (
        <QuickLaunch
          key={quickPerson.id}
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
      {section === "Dizimistas" && detailPerson && (
        <ParishionerDetail
          person={detailPerson}
          payments={payments}
          onBack={() => setDetailId(null)}
          onEdit={() => openPerson(detailPerson)}
          onRegister={() => setQuickId(detailPerson.id)}
          proof={proof}
          notify={notify}
          PaymentRow={Payment}
          db={db}
          session={session}
          guard={guard}
          onSaved={load}
        />
      )}
      {section === "Dizimistas" && !detailPerson && (
        <>
          {finance && (
            <CodeLauncher people={people.filter((x) => x.active !== false)} onPick={(p) => setQuickId(p.id)} />
          )}
          <div className="people-toolbar">
            <label className="search people-search">
              <Search size={18} />
              <input
                placeholder="Buscar por nome, código, telefone ou cidade…"
                value={peopleQuery}
                onChange={(e) => setPeopleQuery(e.target.value)}
              />
            </label>
            <div className="segmented people-filter">
              {["Todos", "Ativos", "Inativos"].map((v) => (
                <button
                  key={v}
                  className={peopleStatus === v ? "selected" : ""}
                  onClick={() => setPeopleStatus(v)}
                >
                  {v}
                </button>
              ))}
            </div>
            {finance && (
              <button
                className="secondary"
                onClick={() => setShowImport((v) => !v)}
              >
                <Upload size={17} /> Importar PDF
              </button>
            )}
            <button className="primary" onClick={() => openPerson()}>
              <Plus size={17} /> Cadastrar
            </button>
          </div>
          {finance && showImport && (
            <ParishionerImport
              db={db}
              demo={demo || readOnly}
              online={online}
              notify={notify}
              onImported={load}
            />
          )}
          <div className="tithe-bar">
            <span className="tithe-title">Dízimo de {monthLabel(monthNow)}</span>
            <div className="segmented">
              {Object.keys(TITHE_KEYS).map((k) => (
                <button
                  key={k}
                  className={tithe === k ? "selected" : ""}
                  onClick={() => setTithe(k)}
                >
                  {k}
                  {k !== "Todos" && (
                    <b className="tithe-count">
                      {people.filter((x) => x.active !== false && statusOf(x) === TITHE_KEYS[k]).length}
                    </b>
                  )}
                </button>
              ))}
            </div>
            {canNotify(profile?.role, "lembrete_dizimo") && (
              <button
                className="secondary small"
                disabled={busy}
                onClick={remindOpen}
                title="Notificação push só para quem está em aberto"
              >
                <Bell size={15} /> Lembrar quem está em aberto
              </button>
            )}
          </div>
          <p className="people-count">
            {visiblePeople.length === people.length
              ? `${people.length} dizimista${people.length === 1 ? "" : "s"} cadastrado${people.length === 1 ? "" : "s"}`
              : `${visiblePeople.length} de ${people.length} dizimistas`}
            {" · "}
            {people.filter((p) => p.active !== false).length} ativos
          </p>
          {visiblePeople.length > 0 && (
            <div className="people-table-wrap">
              <table className="people-table compact">
                <thead>
                  <tr>
                    <Sortable k="code">Nº</Sortable>
                    <Sortable k="name">Dizimista</Sortable>
                    <Sortable k="status">Dízimo de {monthLabel(monthNow).split("/")[0]}</Sortable>
                    <Sortable k="last">Última devolução</Sortable>
                    {finance && <th className="col-action">Lançar</th>}
                  </tr>
                </thead>
                <tbody>
                  {visiblePeople.map((p) => (
                    <tr key={p.id} className={p.active === false ? "inactive" : ""}>
                      <td className="code">
                        {finance ? (
                          <button
                            className="code-link"
                            onClick={() => setQuickId(p.id)}
                            title="Vários meses, oferta ou comprovante"
                          >
                            {p.external_code || "—"}
                          </button>
                        ) : (
                          p.external_code || "—"
                        )}
                      </td>
                      <td className="who">
                        <button
                          className="person-link"
                          onClick={() => (finance ? setDetailId(p.id) : openPerson(p))}
                          title="Abrir ficha: editar cadastro, lançar devolução e ver histórico"
                        >
                          {p.name}
                        </button>
                        <small className="who-details">
                          {[
                            p.phone || "sem celular",
                            p.birthday && "nasc. " + br(p.birthday),
                            p.city || p.address,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                          {p.active === false && <span className="tag off">Inativo</span>}
                          {p.linked_user_id && <span className="tag on">App</span>}
                        </small>
                      </td>
                      <td>
                        <TitheTag status={statusOf(p)} />
                        {monthPaid(p) > 0 && <small>{money(monthPaid(p))}</small>}
                      </td>
                      <td className="last">
                        {lastOf(p) ? br(lastOf(p)) : <span className="empty-cell">—</span>}
                      </td>
                      {finance && (
                        <td className="col-action">
                          {statusOf(p) === "aberto" ? (
                            <button
                              className="return-btn pulse-green"
                              onClick={() => setReturnId(p.id)}
                              aria-label={`Lançar devolução do dízimo de ${p.name}`}
                              title="Lançar devolução do dízimo do mês (valor e forma)"
                            >
                              <HandCoins size={18} /> Lançar devolução
                            </button>
                          ) : (
                            <button
                              className="return-done"
                              onClick={() => setReturnId(p.id)}
                              title="Já lançado neste mês. Clique para lançar um valor a mais."
                            >
                              <CircleCheck size={16} /> Lançado
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {people.length > 0 && !visiblePeople.length && (
            <div className="empty">
              <Search />
              <h3>Nenhum dizimista encontrado.</h3>
              <p>Confira a busca ou o filtro de situação.</p>
            </div>
          )}
          {!people.length && (
            <div className="empty">
              <Users />
              <h3>Nenhum dizimista cadastrado ainda.</h3>
              <p>Use "Importar PDF" para trazer o relatório da Cúria.</p>
            </div>
          )}
        </>
      )}
      {section === "Relatórios" && finance && (
        <Reports db={db} demo={demo} payments={payments} people={people} notify={notify} />
      )}
      {section === "Celebração" && finance && (
        <CelebrationMode
          db={db}
          session={session}
          people={people}
          payments={payments}
          guard={guard}
          notify={notify}
          onSaved={load}
        />
      )}
      {section === "Lançar por mês" && finance && (
        <MonthlyLaunch
          onQuick={(p) => setQuickId(p.id)}
          db={db}
          session={session}
          people={people}
          payments={payments}
          notify={notify}
          guard={guard}
          onSaved={load}
          canConfirm={confirmPayments}
        />
      )}
      {section === "Financeiro" && (
        <>
          <div className="section-heading">
            <div>
              <h2>Contribuições e comprovantes</h2>
              <p>Confirme somente após conferir o recebimento.</p>
            </div>
            <div className="heading-actions">
              {admin && (
                <button className="secondary" onClick={() => setForm("pix")}>
                  <Settings size={16} /> Pix e WhatsApp
                </button>
              )}
              <button className="primary" onClick={() => setForm("contribution")}>
                <Plus size={17} /> Registrar
              </button>
            </div>
          </div>
          {payments
            .slice()
            .sort((a, b) => b.paid_on.localeCompare(a.paid_on))
            .map((p) => (
              <Payment
                key={p.id}
                p={p}
                proof={proof}
                person={people.find((x) => x.id === p.parishioner_id)?.name}
                action={
                  confirmPayments && (
                    <>
                      <button
                        className="secondary small"
                        onClick={() => confirm(p)}
                      >
                        {p.status === "Confirmado" ? "Reabrir" : "Confirmar"}
                      </button>
                      {p.status === "Confirmado" && (
                        <button
                          className="text-button"
                          onClick={() =>
                            openNotifications({
                              category:
                                p.kind === "Dízimo"
                                  ? "recebimento_dizimo"
                                  : "recebimento_oferta",
                              contribution_id: p.id,
                            })
                          }
                        >
                          <Bell size={15} /> Avisar recebimento
                        </button>
                      )}
                      {p.status === "Confirmado" && p.parishioner_id && (
                        <button className="text-button wa" onClick={() => thank(p)}>
                          <MessageCircle size={15} /> Agradecer no WhatsApp
                        </button>
                      )}
                    </>
                  )
                }
              />
            ))}
          {!payments.length && (
            <div className="empty">
              <FileCheck />
              <h3>Nenhuma contribuição registrada.</h3>
            </div>
          )}
        </>
      )}
      {section === "Mural" && (
        <>
          <div className="section-heading">
            <div>
              <h2>A vida da nossa capela</h2>
              <p>Comunicados, avisos, promoções e eventos.</p>
            </div>
            {staff && (
              <button className="primary" onClick={() => setForm("notice")}>
                <Plus size={17} /> Publicar
              </button>
            )}
          </div>
          {notices
            .slice()
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .map((n) => (
              <article className="white-card announcement" key={n.id}>
                <span className="tag">{n.category}</span>
                <h2>{n.title}</h2>
                <p>{n.body}</p>
                <div>
                  <small>
                    {new Date(n.created_at).toLocaleDateString("pt-BR")}
                  </small>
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
        <div className="modal-backdrop" onClick={() => !busy && closeForm()}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Novo registro"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close icon-btn"
              aria-label="Fechar"
              onClick={() => closeForm()}
            >
              <X size={20} />
            </button>
            <h2>
              {form === "person"
                ? editing
                  ? "Editar dizimista"
                  : "Cadastrar dizimista"
                : form === "notice"
                  ? "Novo comunicado"
                  : form === "pix"
                    ? "Pix da comunidade"
                    : "Registrar contribuição"}
            </h2>
            <ResponsiveForm onSubmit={submit}>
              {form === "person" && (
                <>
                  {editing?.external_code && (
                    <p className="muted">
                      Código {editing.external_code} · o código vem do
                      relatório da Cúria e não é alterado aqui.
                    </p>
                  )}
                  <label>
                    Nome completo
                    <input
                      name="name"
                      required
                      maxLength={150}
                      defaultValue={editing?.name || ""}
                    />
                  </label>
                  <label>
                    Celular / telefone
                    <input
                      name="phone"
                      type="tel"
                      maxLength={30}
                      placeholder="(44) 99999-9999"
                      defaultValue={editing?.phone || ""}
                    />
                  </label>
                  {editing && (
                    <label>
                      Outro telefone
                      <input
                        name="secondary_phone"
                        type="tel"
                        maxLength={30}
                        defaultValue={editing.secondary_phone || ""}
                      />
                    </label>
                  )}
                  <label>
                    E-mail
                    <input
                      name="email"
                      type="email"
                      maxLength={150}
                      defaultValue={editing?.email || ""}
                    />
                  </label>
                  <label>
                    Data de nascimento
                    <input
                      name="birthday"
                      type="date"
                      max={dateKey(new Date())}
                      defaultValue={editing?.birthday || ""}
                    />
                  </label>
                  {editing && (
                    <label>
                      Endereço
                      <input
                        name="address"
                        maxLength={200}
                        defaultValue={editing.address || ""}
                      />
                    </label>
                  )}
                  {editing && (
                    <label>
                      Cidade
                      <input
                        name="city"
                        maxLength={80}
                        defaultValue={editing.city || ""}
                      />
                    </label>
                  )}
                  {editing && finance && (
                    <div className="person-history">
                      <div className="person-history-head">
                        <b>Histórico de contribuições</b>
                        <TitheTag status={statusOf(editing)} />
                      </div>
                      {payments
                        .filter((x) => x.parishioner_id === editing.id)
                        .sort((a, b) => b.paid_on.localeCompare(a.paid_on))
                        .slice(0, 24)
                        .map((x) => (
                          <div className="person-history-row" key={x.id}>
                            <span>
                              {x.kind} · {monthLabel(x.competence)}
                            </span>
                            <b>{money(x.amount)}</b>
                            <span className={"tag " + (x.status === "Confirmado" ? "on" : "")}>
                              {x.status}
                            </span>
                            {x.proof_path && (
                              <button type="button" className="text-button" onClick={() => proof(x)}>
                                Comprovante
                              </button>
                            )}
                            {x.status === "Confirmado" && (
                              <button type="button" className="text-button wa" onClick={() => thank(x)}>
                                <MessageCircle size={14} /> Agradecer
                              </button>
                            )}
                          </div>
                        ))}
                      {!payments.some((x) => x.parishioner_id === editing.id) && (
                        <small className="muted">Nenhum pagamento lançado neste cadastro.</small>
                      )}
                      {editing.legacy_last_contribution && (
                        <small className="muted">
                          Última contribuição no relatório da Cúria: {br(editing.legacy_last_contribution)}
                        </small>
                      )}
                    </div>
                  )}
                  {editing && (
                    <label>
                      Conta no app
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
                  {editing && (
                    <div className="choice-field">
                      <span>Situação</span>
                      <div className="choice-buttons">
                        <button
                          type="button"
                          className={personActive ? "selected" : ""}
                          aria-pressed={personActive}
                          onClick={() => setPersonActive(true)}
                        >
                          <UserCheck size={18} /> Ativo
                        </button>
                        <button
                          type="button"
                          className={!personActive ? "selected off" : ""}
                          aria-pressed={!personActive}
                          onClick={() => setPersonActive(false)}
                        >
                          <UserX size={18} /> Inativo
                        </button>
                      </div>
                    </div>
                  )}
                  <label>
                    Observações
                    <textarea
                      name="notes"
                      maxLength={2000}
                      defaultValue={editing?.notes || ""}
                    />
                  </label>
                </>
              )}
              {form === "notice" && (
                <>
                  <label>
                    Título
                    <input name="title" required maxLength={150} />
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
                  <label>
                    Mensagem
                    <textarea name="body" required rows={5} maxLength={5000} />
                  </label>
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
                    Valor (R$)
                    <input
                      name="amount"
                      type="number"
                      min="0.01"
                      max="999999.99"
                      step="0.01"
                      required
                      defaultValue={amount}
                    />
                  </label>
                  <label>
                    Data do pagamento (AAAA-MM-DD)
                    <input
                      name="date"
                      pattern="\d{4}-\d{2}-\d{2}"
                      required
                      defaultValue={dateKey(new Date())}
                    />
                  </label>
                  <label>
                    Competência (AAAA-MM)
                    <input
                      name="competence"
                      pattern="\d{4}-\d{2}"
                      required
                      defaultValue={monthNow}
                    />
                  </label>
                  {finance && (
                    <label>
                      Dizimista (opcional)
                      <Select
                        value={
                          people.find((p) => p.id === personId)?.name ||
                          "Não vinculado"
                        }
                        options={[
                          "Não vinculado",
                          ...people.map((p) => p.name),
                        ]}
                        onChange={(name) =>
                          setPersonId(
                            people.find((p) => p.name === name)?.id || "",
                          )
                        }
                      />
                      <input type="hidden" name="person" value={personId} />
                    </label>
                  )}
                  {finance && <MethodChoice value={payMethod} onChange={setPayMethod} />}
                  {(!finance || payMethod === "Pix") && (
                  <label className="upload-control">
                    <Upload size={22} />
                    <b>{file ? file.name : "Selecionar comprovante"}</b>
                    <small>JPG, PNG ou PDF · até 10 MB</small>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,application/pdf"
                      onChange={(e) => setFile(e.target.files[0])}
                    />
                  </label>
                  )}
                  <p className="muted">
                    O registro será criado como pendente de conferência.
                  </p>
                </>
              )}
              <button className="primary full" disabled={busy}>
                {busy ? "Salvando…" : "Salvar registro"}
              </button>
            </ResponsiveForm>
          </section>
        </div>
      )}
    </>
    </React.Suspense>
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
