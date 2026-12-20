import React, { useEffect, useRef, useState } from "react";
import { Check, SpellCheck, Undo2 } from "lucide-react";
import { fixPortuguese } from "./portuguese-fix";

// Título e mensagem do comunicado com ajuste de português automático (20/12/2026).
// Ao sair do campo o texto é corrigido no aparelho (sem IA, sem custo) e "Desfazer"
// devolve o que a pessoa digitou.
export function useNoticeAssist() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState("idle"); // idle | done | same
  const latest = useRef({ title, body });
  latest.current = { title, body };
  const checked = useRef({ title: "", body: "" }); // último texto já conferido
  const undo = useRef(null);
  const setters = { title: setTitle, body: setBody };

  function reset(t = "", b = "") {
    setTitle(t);
    setBody(b);
    checked.current = { title: t, body: b }; // texto já salvo não é mexido sozinho
    undo.current = null;
    setStatus("idle");
  }
  function onBlur(field) {
    const sent = latest.current[field];
    if (!sent.trim() || sent === checked.current[field]) return;
    const novo = fixPortuguese(sent, { kind: field }).text;
    checked.current[field] = novo;
    if (novo !== sent) {
      undo.current = { field, text: sent };
      setters[field](novo);
      setStatus("done");
    } else {
      undo.current = null;
      setStatus("same");
    }
  }
  function revert() {
    const u = undo.current;
    if (!u) return;
    checked.current[u.field] = u.text;
    setters[u.field](u.text);
    undo.current = null;
    setStatus("idle");
  }
  useEffect(() => {
    if (status !== "same") return;
    const t = setTimeout(() => setStatus("idle"), 2500);
    return () => clearTimeout(t);
  }, [status]);
  const typing = (set) => (v) => { set(v); setStatus("idle"); };
  return {
    title, body, status, reset, revert,
    onTitle: typing(setTitle),
    onBody: typing(setBody),
    blurTitle: () => onBlur("title"),
    blurBody: () => onBlur("body"),
  };
}

export function NoticeAssistBar({ a }) {
  const ok = a.status === "done" || a.status === "same";
  return (
    <div className="na-bar">
      <div className="na-status" role="status" aria-live="polite" data-kind={a.status}>
        {ok ? <Check size={16} /> : <SpellCheck size={16} />}
        <span>
          {a.status === "done" ? "Português ajustado" : a.status === "same" ? "Já estava correto" : "Português ajustado sozinho ao sair do campo"}
        </span>
        {a.status === "done" && (
          <button type="button" className="na-undo" onClick={a.revert}>
            <Undo2 size={14} /> Desfazer
          </button>
        )}
      </div>
    </div>
  );
}
