import React, { useEffect, useState } from "react";
import { CircleCheck, MessageCircle, UserPlus, X } from "lucide-react";
import { waLink, waNumber } from "./whatsapp";
import { askConfirm, Disclosure } from "./ui";
import { subscribeLive } from "./live";
import { requestWelcome } from "./membership";

// Pedidos "Quero ser dizimista" (Adm e Pastoral; só web). A equipe finaliza o registro
// (abre a ficha nova já preenchida) ou descarta. RLS: membership_requests (023).
// 06/12/2026: pedidos novos em destaque (pulsando) e lista dos registrados nos últimos 30 dias.
const br = (d) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "");

export default function MembershipRequests({ db, guard, notify, onRegister, onOpenPerson, version }) {
  const [list, setList] = useState([]);
  const [done, setDone] = useState([]);
  const load = () => {
    db.from("membership_requests").select("*").eq("status", "novo").order("created_at")
      .then(({ data, error }) => !error && setList(data || []));
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    db.from("membership_requests").select("*").eq("status", "cadastrado").gte("handled_at", since).order("handled_at", { ascending: false })
      .then(({ data, error }) => !error && setDone(data || []));
  };
  useEffect(() => {
    if (db) load();
  }, [db, version]);
  useEffect(() => (db ? subscribeLive(db, ["membership_requests"], load) : undefined), [db]);

  async function discard(r) {
    if (!guard()) return;
    if (!(await askConfirm({ title: "Descartar pedido?", text: `O pedido de ${r.name} sai da lista.`, ok: "Descartar" }))) return;
    const { data: u } = await db.auth.getUser();
    const { error } = await db.from("membership_requests")
      .update({ status: "descartado", handled_by: u?.user?.id, handled_at: new Date().toISOString() })
      .eq("id", r.id);
    if (error) return notify("Não foi possível descartar. Confira sua permissão.");
    load();
  }

  if (!list.length && !done.length) return null;
  return (
    <section className={"white-card mr" + (list.length ? " attention" : "")}>
      {list.length > 0 && (
        <>
          <h2 className="rep-h2">
            <UserPlus size={19} /> Novos dizimistas
            <span className="mr-badge" aria-label={`${list.length} aguardando`}>{list.length}</span>
          </h2>
          <p className="muted">Pedidos feitos pelo app. Confira os dados, fale com a pessoa e finalize o registro com o número de dizimista.</p>
          {list.map((r) => {
            const wa = waLink(waNumber(r.phone), requestWelcome(r));
            return (
              <div className="mr-row new" key={r.id}>
                <div className="mr-info">
                  <b><span className="mr-new">NOVO</span> {r.name}</b>
                  <small>
                    {r.phone}
                    {r.birthday && ` · nasc. ${br(r.birthday)}`}
                    {` · pedido em ${br(r.created_at)}`}
                  </small>
                  {(r.address || r.city) && <small>{[r.address, r.city].filter(Boolean).join(" · ")}</small>}
                  {r.notes && <small className="mr-note">“{r.notes}”</small>}
                </div>
                <div className="mr-actions">
                  {wa && (
                    <a className="secondary" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp</a>
                  )}
                  <button className="primary" onClick={() => onRegister(r)}><UserPlus size={16} /> Finalizar registro</button>
                  <button className="text-button" aria-label={"Descartar pedido de " + r.name} data-tip="Descartar pedido" onClick={() => discard(r)}><X size={16} /></button>
                </div>
              </div>
            );
          })}
        </>
      )}
      {done.length > 0 && (
        <Disclosure className="mr-done" summary={<><CircleCheck size={16} /> Registrados nos últimos 30 dias ({done.length})</>}>
          {done.map((r) => (
            <div className="mr-row" key={r.id}>
              <div className="mr-info">
                <b>{r.name}</b>
                <small>{r.phone} · pedido em {br(r.created_at)} · registrado em {br(r.handled_at)}</small>
              </div>
              {r.parishioner_id && onOpenPerson && (
                <div className="mr-actions">
                  <button className="secondary" onClick={() => onOpenPerson(r.parishioner_id)}>Abrir ficha</button>
                </div>
              )}
            </div>
          ))}
        </Disclosure>
      )}
    </section>
  );
}
