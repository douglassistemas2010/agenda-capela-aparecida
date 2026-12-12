// QUALIDADE: simula a senha gerada pela Pastoral e a entrada do dizimista, sem Supabase.
// Fica só na aba do navegador (sessionStorage) e some ao fechar. Nunca entra no site de produção.
const KEY = "capela-qualidade-acesso";
let people = [];
export const setQualityPeople = (list) => { people = list; };
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (all) => { try { sessionStorage.setItem(KEY, JSON.stringify(all)); } catch {} };
export const qualityLink = (code) =>
  window.location.origin + window.location.pathname + "?visao=entrada&numero=" + encodeURIComponent(code);

const statusOf = (a) => (!a ? "sem_senha" : a.temp ? "provisoria" : "com_pin");
function generate(id) {
  const p = people.find((x) => x.id === id);
  if (!p?.external_code) return null;
  const pin = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
  save({ ...read(), [p.external_code]: { pin, temp: true, name: p.name } });
  return { id, pin, name: p.name, code: p.external_code, until: new Date(Date.now() + 30 * 86400000).toISOString() };
}
const rpcs = {
  fiel_temp_pin: ({ p_parishioner }) => generate(p_parishioner),
  fiel_temp_pins: ({ p_ids }) => p_ids.map(generate).filter(Boolean),
  fiel_access_list: () => people.map((p) => ({ parishioner_id: p.id, status: statusOf(read()[p.external_code]) })),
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
    save({ ...all, [envelope]: { ...a, pin: novo, temp: false } });
    return { status: "ok", ...who };
  }
  return { status: a.temp ? "trocar" : "ok", ...who };
}
export const qualityDb = {
  rpc: async (name, args) => ({ data: rpcs[name] ? rpcs[name](args || {}) : null, error: null }),
  functions: { invoke: async (name, { body }) => ({ data: name === "fiel-acesso" ? enter(body) : { status: "ok" }, error: null }) },
  auth: { verifyOtp: async () => { window.location.href = "?visao=dizimista"; return { error: null }; } },
};
