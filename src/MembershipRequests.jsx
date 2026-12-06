import React, { useEffect, useState } from "react";
import { MessageCircle, UserPlus, X } from "lucide-react";
import { waLink, waNumber } from "./whatsapp";
import { askConfirm } from "./ui";

// Pedidos "Quero ser dizimista" (Adm e Pastoral; só web). A equipe cadastra
// (abre a ficha nova já preenchida) ou descarta. RLS: membership_requests (023).
const br = (d) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "");

export default function MembershipRequests({ db, guard, notify, onRegister, version }) {
  const [list, setList] = useState([]);
  const load = () =>
    db.from("membership_requests").select("*").eq("status", "novo").order("created_at")
      .then(({ data, error }) => !error && setList(data || []));
  useEffect(() => {
    if (db) load();
  }, [db, version]);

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

  if (!list.length) return null;
  return (
    <section className="white-card mr">
      <h2 className="rep-h2"><UserPlus size={19} /> Pedidos para ser dizimista ({list.length})</h2>
      <p className="muted">Pessoas que pediram pelo app. Cadastre com o número do envelope e entregue o envelope a elas.</p>
      {list.map((r) => {
        const wa = waLink(waNumber(r.phone), `Olá, ${r.name.split(" ")[0]}! Aqui é da Capela Nossa Senhora Aparecida. Recebemos seu pedido para ser dizimista.`);
        return (
          <div className="mr-row" key={r.id}>
            <div className="mr-info">
              <b>{r.name}</b>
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
              <button className="primary" onClick={() => onRegister(r)}><UserPlus size={16} /> Cadastrar</button>
              <button className="text-button" aria-label={"Descartar pedido de " + r.name} onClick={() => discard(r)}><X size={16} /></button>
            </div>
          </div>
        );
      })}
    </section>
  );
}
