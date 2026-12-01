import React, { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Search, X } from "lucide-react";
import { dateKey, parseDay } from "./domain";
import { cleanMoney, maskDate, maskTime, moneyNumber, moneyText, readDate, readTime, showDate, showMoney } from "./masks";

// Componentes próprios da Capela. Regra do Douglas (30/11/2026): nada com a aparência
// padrão do navegador (lista, calendário, hora, caixa de marcar, confirmação, dica).
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const plain = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Janela flutuante: ao lado do campo no computador; folha inferior no celular.
function Popover({ anchor, onClose, label, width, children }) {
  const box = useRef(null);
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    function place() {
      if (window.innerWidth <= 700) return setPos({});
      const a = anchor.current.getBoundingClientRect();
      const w = width || Math.max(a.width, 200);
      const h = box.current?.offsetHeight || 0;
      const below = window.innerHeight - a.bottom - 12;
      const top = h <= below || below >= a.top ? Math.min(a.bottom + 6, window.innerHeight - h - 8) : a.top - h - 6;
      setPos({ left: Math.max(8, Math.min(a.left, window.innerWidth - w - 8)), top: Math.max(8, top), width: w });
    }
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box.current);
    const moved = (e) => !box.current?.contains(e.target) && place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", moved, true);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", moved, true);
    };
  }, []);
  useEffect(() => {
    const down = (e) => !box.current?.contains(e.target) && !anchor.current?.contains(e.target) && onClose();
    const key = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose(true);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key, true);
    };
  });
  const stop = (e) => e.stopPropagation();
  return createPortal(
    <div className="ui-layer" onClick={stop} onKeyDown={stop} onBlur={stop} onChange={stop}>
      <div className="ui-pop" ref={box} role="dialog" aria-label={label} style={pos || { opacity: 0, left: 0, top: 0 }}>{children}</div>
    </div>,
    document.body,
  );
}

export function Select({ value, options, onChange, label, disabled, placeholder }) {
  const choices = options.map((o) => (typeof o === "string" ? { label: o, value: o } : o));
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const anchor = useRef(null);
  const list = useRef(null);
  const search = choices.length > 8;
  const shown = choices.filter((o) => !q || plain(o.label).includes(plain(q)));
  const current = choices.find((o) => o.value === value);
  function show() {
    setQ("");
    setAt(Math.max(0, choices.findIndex((o) => o.value === value)));
    setOpen(true);
  }
  function pick(o) {
    if (o) onChange(o.value);
    setOpen(false);
    anchor.current?.querySelector("button")?.focus();
  }
  useEffect(() => {
    if (open) list.current?.querySelector(".at")?.scrollIntoView({ block: "nearest" });
  }, [open, at]);
  function keys(e) {
    if (!open) {
      if (["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); show(); }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAt((i) => Math.max(0, Math.min(shown.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(shown[at]);
    } else if (e.key === "Tab") setOpen(false);
  }
  return (
    <span className="custom-select ui-select" ref={anchor} onKeyDown={keys}>
      <button type="button" disabled={disabled} aria-label={label ? `${label}: ${current?.label ?? value ?? ""}` : undefined} aria-haspopup="listbox" aria-expanded={open} onClick={() => (open ? setOpen(false) : show())}>
        <span>{current?.label ?? (value || placeholder || "Escolher")}</span> <ChevronDown size={17} />
      </button>
      {open && (
        <Popover anchor={anchor} label={label || "Opções"} onClose={() => setOpen(false)}>
          {search && (
            <label className="ui-search">
              <Search size={17} />
              <input autoFocus={window.innerWidth > 700} value={q} placeholder="Buscar" aria-label="Buscar na lista" onKeyDown={keys} onChange={(e) => { setQ(e.target.value); setAt(0); }} />
            </label>
          )}
          <div className="ui-options" role="listbox" ref={list}>
            {shown.map((o, i) => (
              <button type="button" role="option" aria-selected={o.value === value} tabIndex={-1} className={i === at ? "at" : ""} key={o.value} onMouseMove={() => setAt(i)} onClick={() => pick(o)}>
                <span>{o.label}</span> {o.value === value && <Check size={17} />}
              </button>
            ))}
            {!shown.length && <p>Nada encontrado.</p>}
          </div>
        </Popover>
      )}
    </span>
  );
}

function Calendar({ value, min, max, onPick }) {
  const today = dateKey(new Date());
  const start = value || (max && max < today ? max : min && min > today ? min : today);
  const [focus, setFocus] = useState(start);
  const [view, setView] = useState("dias");
  const grid = useRef(null);
  const d = parseDay(focus);
  const y = d.getFullYear(), m = d.getMonth();
  const ok = (day) => (!min || day >= min) && (!max || day <= max);
  const key = (yy, mm, dd) => dateKey(new Date(yy, mm, dd, 12));
  const move = (months) => setFocus(key(y, m + months, Math.min(d.getDate(), new Date(y, m + months + 1, 0).getDate())));
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const years = Array.from({ length: 12 }, (_, i) => Math.floor(y / 12) * 12 + i);
  useEffect(() => {
    if (view === "dias") grid.current?.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  }, [focus, view]);
  function keys(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); return move(e.key === "PageUp" ? -1 : 1); }
    if (!step) return;
    e.preventDefault();
    setFocus(key(y, m, d.getDate() + step));
  }
  const step = view === "dias" ? 1 : view === "meses" ? 12 : 144;
  return (
    <div className="ui-cal">
      <div className="ui-cal-head">
        <button type="button" aria-label="Anterior" onClick={() => move(-step)}><ChevronLeft size={19} /></button>
        <button type="button" className="ui-cal-title" onClick={() => setView(view === "dias" ? "meses" : view === "meses" ? "anos" : "dias")}>
          {view === "dias" ? `${MONTHS[m]} ${y}` : view === "meses" ? y : `${years[0]} – ${years[11]}`} <ChevronDown size={15} />
        </button>
        <button type="button" aria-label="Próximo" onClick={() => move(step)}><ChevronRight size={19} /></button>
      </div>
      {view === "dias" && (
        <div className="ui-days" ref={grid} onKeyDown={keys}>
          {["D", "S", "T", "Q", "Q", "S", "S"].map((s, i) => <small key={i}>{s}</small>)}
          {Array.from({ length: first }, (_, i) => <i key={"v" + i} />)}
          {Array.from({ length: days }, (_, i) => {
            const day = key(y, m, i + 1);
            return (
              <button type="button" key={day} disabled={!ok(day)} tabIndex={day === focus ? 0 : -1} aria-label={showDate(day)} aria-pressed={day === value}
                className={(day === value ? "selected" : "") + (day === today ? " now" : "")} onClick={() => onPick(day)}>{i + 1}</button>
            );
          })}
        </div>
      )}
      {view === "meses" && (
        <div className="ui-months">
          {MONTHS.map((name, i) => (
            <button type="button" key={name} className={i === m ? "selected" : ""} onClick={() => { move(i - m); setView("dias"); }}>{name.slice(0, 3)}</button>
          ))}
        </div>
      )}
      {view === "anos" && (
        <div className="ui-months">
          {years.map((v) => (
            <button type="button" key={v} className={v === y ? "selected" : ""} onClick={() => { move((v - y) * 12); setView("meses"); }}>{v}</button>
          ))}
        </div>
      )}
      {ok(today) && <button type="button" className="ui-today" onClick={() => onPick(today)}>Hoje</button>}
    </div>
  );
}

// Campo com máscara: só entrega valor válido; incompleto volta ao último valor ao sair.
function MaskField({ value, onChange, name, label, disabled, required, show, mask, read, placeholder, icon: Icon, width, popup, className }) {
  const [text, setText] = useState(show(value));
  const [open, setOpen] = useState(false);
  const anchor = useRef(null);
  useEffect(() => setText(show(value)), [value]);
  const bad = text !== "" && !read(text);
  function commit() {
    if (text === "" && !required) value && onChange("");
    else if (!read(text)) setText(show(value));
  }
  function pick(v) {
    setText(show(v));
    onChange(v);
    setOpen(false);
    anchor.current?.querySelector("input")?.focus({ preventScroll: true });
  }
  return (
    <span className={"ui-field " + (className || "")} ref={anchor}>
      <input inputMode="numeric" autoComplete="off" value={text} placeholder={placeholder} disabled={disabled} aria-label={label} aria-invalid={bad || undefined}
        onChange={(e) => {
          const t = mask(e.target.value);
          setText(t);
          const v = read(t);
          if (v && v !== value) onChange(v);
        }}
        onFocus={(e) => e.target.select()}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()} />
      <button type="button" disabled={disabled} aria-label={"Abrir " + popup.label} aria-expanded={open}
        onClick={(e) => { e.preventDefault(); setOpen(!open); }}><Icon size={18} /></button>
      {name && <input type="hidden" name={name} value={value || ""} />}
      {open && <Popover anchor={anchor} width={width} label={popup.label} onClose={() => setOpen(false)}>{popup.render(pick)}</Popover>}
    </span>
  );
}
export function DateInput({ value, onChange, min, max, ...rest }) {
  return (
    <MaskField {...rest} value={value || ""} onChange={onChange} show={showDate} mask={maskDate} placeholder="dd/mm/aaaa" icon={CalendarDays} width={308}
      read={(t) => { const v = readDate(t); return v && (!min || v >= min) && (!max || v <= max) ? v : null; }}
      popup={{ label: "calendário", render: (pick) => <Calendar value={value} min={min} max={max} onPick={pick} /> }} />
  );
}
const HOURS = Array.from({ length: 36 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
export function TimeInput({ value, onChange, ...rest }) {
  return (
    <MaskField {...rest} required value={(value || "").slice(0, 5)} onChange={onChange} show={(v) => v || ""} mask={maskTime} read={readTime} placeholder="00:00" icon={Clock} width={236}
      popup={{ label: "horários", render: (pick) => <div className="ui-hours">{HOURS.map((h) => <button type="button" key={h} className={h === value ? "selected" : ""} onClick={() => pick(h)}>{h}</button>)}</div> }} />
  );
}

// Valor em reais: R$ 1.250,00 ao digitar e depois de digitado.
export const MoneyInput = forwardRef(function MoneyInput({ value, onChange, name, label, placeholder = "R$ 0,00", className, ...rest }, ref) {
  const el = useRef(null);
  const caret = useRef(null);
  const pickAll = useRef(false);
  const [focused, setFocused] = useState(false);
  useImperativeHandle(ref, () => el.current);
  const text = showMoney(value || "", !focused);
  useLayoutEffect(() => {
    // Seleciona na hora (nunca depois): atrasar apagaria o que já foi digitado.
    if (pickAll.current) {
      pickAll.current = false;
      if (document.activeElement === el.current) el.current.select();
      return;
    }
    if (caret.current == null || document.activeElement !== el.current) return;
    // Recoloca o cursor contando os dígitos que estavam à direita dele.
    let i = text.length, n = caret.current;
    while (i > 0 && n > 0) if (/[\d,]/.test(text[--i])) n--;
    el.current.setSelectionRange(i, i);
    caret.current = null;
  });
  return (
    <>
      <input {...rest} ref={el} className={"ui-money " + (className || "")} inputMode="decimal" autoComplete="off" aria-label={label} placeholder={placeholder} value={text}
        onFocus={() => { pickAll.current = true; setFocused(true); }}
        onBlur={() => setFocused(false)}
        onPaste={(e) => {
          e.preventDefault();
          const t = e.clipboardData.getData("text").replace(/[^\d.,]/g, "");
          onChange(moneyText(/,|\.\d{3}(\D|$)/.test(t) ? moneyNumber(t) : Number(t) || 0).slice(0, 10));
        }}
        onChange={(e) => {
          const raw = e.target.value;
          caret.current = raw.slice(e.target.selectionStart).replace(/[^\d,]/g, "").length;
          onChange(cleanMoney(raw, e.nativeEvent.data === "."));
        }} />
      {name && <input type="hidden" name={name} value={value ? moneyNumber(value) : ""} />}
    </>
  );
});

export function CheckBox({ checked, onChange, name, children, disabled }) {
  return (
    <button type="button" role="checkbox" aria-checked={!!checked} disabled={disabled} className="ui-check" onClick={() => onChange(!checked)}>
      <i>{checked && <Check size={15} />}</i> <span>{children}</span>
      {name && checked && <input type="hidden" name={name} value="on" />}
    </button>
  );
}

export function FileButton({ accept, onFile, disabled, className = "ui-file", children }) {
  const input = useRef(null);
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => input.current.click()}>{children}</button>
      <input ref={input} type="file" hidden accept={accept} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) onFile(f); }} />
    </>
  );
}

export function Disclosure({ summary, className = "", children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={"ui-disclosure " + className}>
      <button type="button" className="ui-summary" aria-expanded={open} onClick={() => setOpen(!open)}><ChevronRight size={17} /> <span>{summary}</span></button>
      {open && children}
    </div>
  );
}

// Pergunta de confirmação: if (await askConfirm({ title, text, ok })) ...
let ask = null;
export const askConfirm = (options) => new Promise((done) => (ask ? ask({ ...options, done }) : done(false)));

// Fica uma vez no app: confirmação, dicas (data-tip) e avisos de campo no lugar dos do navegador.
export function UiHost({ notify }) {
  const [box, setBox] = useState(null);
  const [tip, setTip] = useState(null);
  const tell = useRef(notify);
  tell.current = notify;
  useEffect(() => {
    ask = setBox;
    let last = 0;
    function invalid(e) {
      if (e.target.form?.noValidate) return;
      e.preventDefault();
      if (e.timeStamp - last < 50) return;
      last = e.timeStamp;
      const name = (e.target.labels?.[0]?.firstChild?.textContent || e.target.ariaLabel || "o campo").trim();
      e.target.focus();
      tell.current(e.target.validity.valueMissing ? `Preencha: ${name}.` : `Confira: ${name}.`);
    }
    const show = (e) => {
      if (e.pointerType === "touch") return setTip(null);
      const t = e.target.closest?.("[data-tip]");
      if (!t) return setTip(null);
      const r = t.getBoundingClientRect();
      setTip({ text: t.dataset.tip, x: Math.max(120, Math.min(r.left + r.width / 2, window.innerWidth - 120)), y: r.top });
    };
    const hide = () => setTip(null);
    document.addEventListener("invalid", invalid, true);
    document.addEventListener("pointerover", show);
    document.addEventListener("pointerdown", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      ask = null;
      document.removeEventListener("invalid", invalid, true);
      document.removeEventListener("pointerover", show);
      document.removeEventListener("pointerdown", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);
  function end(v) {
    box.done(v);
    setBox(null);
  }
  return createPortal(
    <>
      {box && (
        <div className="ui-confirm" role="alertdialog" aria-modal="true" aria-label={box.title} onClick={() => end(false)} onKeyDown={(e) => e.key === "Escape" && end(false)}>
          <section onClick={(e) => e.stopPropagation()}>
            <button type="button" className="ui-x" aria-label="Fechar" onClick={() => end(false)}><X size={19} /></button>
            <h2>{box.title}</h2>
            {box.text && <p>{box.text}</p>}
            <div>
              <button type="button" className="ui-no" autoFocus onClick={() => end(false)}>Voltar</button>
              <button type="button" className="ui-yes" onClick={() => end(true)}>{box.ok || "Confirmar"}</button>
            </div>
          </section>
        </div>
      )}
      {tip && <div className="ui-tip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
    </>,
    document.body,
  );
}
