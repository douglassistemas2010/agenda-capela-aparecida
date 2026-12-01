import React, { useState, useEffect } from "react";
import ResponsiveForm from "./ResponsiveForm";
// Telas da equipe carregadas sob demanda (o app do fiel fica mais leve).
const Notifications = React.lazy(() => import("./Notifications"));
const ParishionerImport = React.lazy(() => import("./ParishionerImport"));
const TitheMonth = React.lazy(() => import("./TitheMonth"));
const Reports = React.lazy(() => import("./Reports"));
const ParishionerDetail = React.lazy(() => import("./ParishionerDetail"));
const Parishioners = React.lazy(() => import("./Parishioners"));
import QuickLaunch, { MethodChoice } from "./QuickLaunch";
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
  ArrowLeft,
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
import { fetchAll } from "./fetch-all";
import { pixPayload } from "./pix";
import { waNumber, monthLabel } from "./whatsapp";
import { dateKey } from "./domain";
import { canOrganize, canManageContributions, canConfirm } from "./roles";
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
}) {
  const [section, setSection] = useState(initialSection),
    [people, setPeople] = useState([]),
    [payments, setPayments] = useState([]),
    [notices, setNotices] = useState([]),
    [settings, setSettings] = useState(null),
    [closings, setClosings] = useState([]),
    [closingItems, setClosingItems] = useState([]),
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
    [photos, setPhotos] = useState({}),
    [detailId, setDetailId] = useState(null),
    [quickId, setQuickId] = useState(null),
    [payMethod, setPayMethod] = useState("Dinheiro"),
    [showImport, setShowImport] = useState(false),
    [accounts, setAccounts] = useState([]),
    [linkTo, setLinkTo] = useState("");
  const detailPerson = detailId ? people.find((x) => x.id === detailId) : null;
  const quickPerson = quickId ? people.find((x) => x.id === quickId) : null;
  // Vincular a conta do app ao cadastro (o banco também confere o perfil).
  function openAccount(p) {
    setEditing(p);
    setLinkTo(p.linked_user_id || "");
    if (db && !demo && staff)
      db.rpc("dizimista_accounts").then(({ data, error }) =>
        error ? notify(error.message) : setAccounts(data || []),
      );
    setForm("account");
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
      ...(finance ? ["parishioners", "month_closings", "month_closing_items"] : []),
      "contributions",
    ];
    const results = await Promise.all(
      tables.map((t) =>
        fetchAll(db, t, "*", t === "month_closing_items" ? "contribution_id" : "id"),
      ),
    );
    results.forEach((r, i) => {
      if (r.error) return notify(r.error.message);
      if (tables[i] === "announcements") setNotices(r.data);
      if (tables[i] === "community_settings") setSettings(r.data[0]);
      if (tables[i] === "parishioners") setPeople(r.data);
      if (tables[i] === "contributions") setPayments(r.data);
      if (tables[i] === "month_closings") setClosings(r.data);
      if (tables[i] === "month_closing_items") setClosingItems(r.data);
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
        ...["Ana Exemplo", "Carlos Exemplo", "Helena Exemplo", "João Exemplo", "Lúcia Exemplo", "Paulo Exemplo", "Rita Exemplo"].map(
          (name, i) => ({ id: String(i + 3), name, external_code: String(i + 3), active: true }),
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
  // offline: lançamentos que sabem esperar a internet (fila no aparelho).
  function guard({ offline = false } = {}) {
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
      const linking = form === "account";
      closeForm();
      setFile(null);
      notify(linking ? "Conta do app atualizada." : "Registro salvo online.");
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
      {section === "Dizimistas" && finance && (detailPerson || detailId === "novo") && (
        <ParishionerDetail
          key={detailId}
          person={detailPerson}
          payments={payments}
          photos={photos}
          hasAvatar={people.length > 0 && "avatar_emoji" in people[0]}
          db={db}
          session={session}
          guard={guard}
          notify={notify}
          reload={load}
          onBack={() => setDetailId(null)}
          onCreated={setDetailId}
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
          <Parishioners
            people={people}
            payments={payments}
            photos={photos}
            db={db}
            guard={guard}
            notify={notify}
            reload={load}
            onOpen={(p) => setDetailId(p.id)}
            onNew={() => setDetailId("novo")}
            onImport={() => setShowImport((v) => !v)}
          />
        </div>
      )}
      {section === "Relatórios" && finance && (
        <>
          <button className="text-button" onClick={() => setSection("Dízimos")}>
            <ArrowLeft size={18} /> Voltar ao financeiro
          </button>
          <Reports db={db} demo={demo} payments={payments} people={people} notify={notify} />
        </>
      )}
      {section === "Dízimos" && finance && (
        <TitheMonth
          db={db}
          session={session}
          people={people}
          payments={payments}
          closings={closings}
          items={closingItems}
          percent={Number(settings?.parish_percent ?? 60)}
          admin={admin}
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
              {form === "account"
                ? "Conta no app"
                : form === "notice"
                  ? "Novo comunicado"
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
