// QUALIDADE: simula a senha gerada pela Pastoral e a entrada do dizimista, sem Supabase.
// Simula também "Pessoas e acessos" (usuários da equipe).
// Fica só na aba do navegador (sessionStorage) e some ao fechar. Nunca entra no site de produção.
import { staffLogin, staffPassword, uniqueLogin } from "../supabase/functions/_shared/staff-login.js";
const KEY = "capela-qualidade-acesso", TEAM = "capela-qualidade-equipe";
const person = (id, name, login, role, extra) => ({ id, name, login, role, approved: true, must_change_password: false, ...extra });
const firstTeam = () => [
  person("adm", "Administrador Exemplo", "adm.exemplo", "admin"),
  person("pas", "Pastoral Exemplo", "pastoral.exemplo", "agente_pastoral"),
  person("tes", "Tesouraria Exemplo", "tesouraria.exemplo", "tesouraria", { approved: false }),
];
const team = () => { try { return JSON.parse(sessionStorage.getItem(TEAM)) || firstTeam(); } catch { return firstTeam(); } };
const saveTeam = (list) => { try { sessionStorage.setItem(TEAM, JSON.stringify(list)); } catch {} };
const change = (id, values) => saveTeam(team().map((p) => (p.id === id ? { ...p, ...values } : p)));
function staff({ action, nome, sobrenome, perfis, user_id }) {
  const list = team(), senha = staffPassword();
  if (action === "criar") {
    const base = staffLogin(nome, sobrenome);
    if (!base) return { status: "nome_invalido" };
    const login = uniqueLogin(base, list.map((p) => p.login));
    saveTeam([...list, person(crypto.randomUUID(), `${nome} ${sobrenome}`.trim(), login, perfis[0], { extra_roles: perfis.slice(1), must_change_password: true })]);
    return { status: "ok", login, senha };
  }
  change(user_id, { must_change_password: true });
  return { status: "ok", login: list.find((p) => p.id === user_id)?.login, senha };
}
let people = [];
export const setQualityPeople = (list) => { people = list; };
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (all) => { try { sessionStorage.setItem(KEY, JSON.stringify(all)); } catch {} };
export const qualityLink = (code) =>
  window.location.origin + window.location.pathname + "?visao=entrada&numero=" + encodeURIComponent(code);

const statusOf = (a) => (!a ? "sem_senha" : a.temp ? "provisoria" : "com_pin");
const closeLog = (a, status) => (a?.log || []).map((h) => (h.status === "valendo" ? { ...h, status, used_at: status === "usada" ? new Date().toISOString() : null } : h));
function generate(id) {
  const p = people.find((x) => x.id === id);
  if (!p?.external_code) return null;
  const old = read()[p.external_code];
  const pin = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
  const until = new Date(Date.now() + 30 * 86400000).toISOString();
  const log = [{ id: crypto.randomUUID(), status: "valendo", pin, created_at: new Date().toISOString(), created_by: "Pastoral Exemplo", valid_until: until }, ...closeLog(old, "trocada")];
  save({ ...read(), [p.external_code]: { pin, temp: true, name: p.name, log } });
  return { id, pin, name: p.name, code: p.external_code, until };
}
const rpcs = {
  set_member_access: ({ p_member, p_roles, p_approved }) => change(p_member, { role: p_roles[0], extra_roles: p_roles.slice(1), approved: p_approved }),
  fiel_temp_pin: ({ p_parishioner }) => generate(p_parishioner),
  fiel_temp_pins: ({ p_ids }) => p_ids.map(generate).filter(Boolean),
  fiel_access_list: () => people.map((p) => ({ parishioner_id: p.id, status: statusOf(read()[p.external_code]) })),
  // Exemplo fictício da adesão ao app (migração 043): situações variadas, só para ver a tela.
  app_adesao: () => people.map((p, i) => {
    const dias = [1, 3, 12, 25, 48, 120, null, null, null][i % 9], nunca = i % 9 === 6, sem = i % 9 > 6;
    const stamp = dias == null ? null : new Date(Date.now() - dias * 86400000).toISOString();
    return { parishioner_id: p.id, tem_conta: dias != null, senha: sem ? "sem_senha" : nunca ? "provisoria" : "com_pin", first_seen: stamp && new Date(Date.now() - (dias + 40) * 86400000).toISOString(), last_seen: stamp, opens: dias == null ? 0 : 3 + (i % 17), installed: i % 2 === 0 && dias != null, platform: dias == null ? null : ["ios", "android", "computador"][i % 3] };
  }),
  fiel_temp_history: ({ p_parishioner }) => read()[people.find((p) => p.id === p_parishioner)?.external_code]?.log || [],
  fiel_access_status: ({ p_parishioner }) => {
    const s = statusOf(read()[people.find((p) => p.id === p_parishioner)?.external_code]);
    return s === "sem_senha" ? "sem_acesso" : s;
  },
};
function enter({ action, envelope, pin, novo }) {
  const all = read(), a = all[envelope];
  if (!a) return { status: "sem_pin" };
  if (a.pin !== pin) return { status: "nao_confere" };
  const who = { first_name: a.name.split(" ")[0], number: envelope };
  if (action === "trocar_pin") {
    if (novo === pin) return { status: "mesma_senha" };
    save({ ...all, [envelope]: { ...a, pin: novo, temp: false, log: closeLog(a, "usada") } });
    return { status: "ok", ...who };
  }
  return { status: a.temp ? "trocar" : "ok", ...who };
}
export const qualityDb = {
  // Só a consulta de "Pessoas e acessos".
  from: () => ({ select: () => ({ neq: () => ({ order: async () => ({ data: team().sort((a, b) => a.name.localeCompare(b.name, "pt-BR")), error: null }) }) }) }),
  rpc: async (name, args) => ({ data: rpcs[name] ? rpcs[name](args || {}) : null, error: null }),
  functions: { invoke: async (name, { body }) => ({ data: name === "fiel-acesso" ? enter(body) : name === "equipe-usuarios" ? staff(body) : { status: "ok" }, error: null }) },
  auth: { verifyOtp: async () => { window.location.href = "?visao=dizimista"; return { error: null }; } },
};
