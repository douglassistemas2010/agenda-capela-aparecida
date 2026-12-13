import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowDown, ArrowUp, Check, Copy, Download, Ellipsis, EllipsisVertical, Globe, KeyRound, Menu, Share, SquarePlus } from "lucide-react";
import { StainedGlass } from "./ChapelScene";
import { isQuality } from "./environment";
import { CARD_KEY, chromeLink, readCode, readDevice } from "./install-device";
// Não importar bento.css aqui: o pacote dividiria o arquivo e mudaria a ordem dos estilos do app.
import "./instalar.css";

// Página pública do QR Code (cartaz e cartões de acesso). Não usa banco nem login.
// Os QR Codes impressos apontam para ?instalar no link do app (ver environment.js): não mudar.
const code = readCode(window.location.search);
const appUrl = "./" + (code ? "?numero=" + code : "");
const installed = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
const device = readDevice({ ua: navigator.userAgent, touch: navigator.maxTouchPoints });
const appName = isQuality ? "Qualidade Capela" : "Portal do Dizimista";
if (code) try { localStorage.setItem(CARD_KEY, code); } catch {}

const Key = ({ icon: Icon, children, tone = "" }) => <span className={"in-key " + tone}>{children}{Icon && <Icon size={20} aria-hidden="true" />}</span>;
const Steps = ({ items }) => (
  <ol className="in-steps">
    {items.map(([text, drawing], i) => <li key={i}><b aria-hidden="true">{i + 1}</b><div><p>{text}</p>{drawing}</div></li>)}
  </ol>
);
const AppIcon = () => <span className="in-app"><img src="./icon-192.png" alt="" width="64" height="64" /><small>{appName}</small></span>;
const ADD_IOS = [<>Desça a lista e toque em <b>Adicionar à Tela de Início</b>. Se não aparecer, toque antes em <b>Ver Mais</b>.</>, <Key icon={SquarePlus} tone="row">Adicionar à Tela de Início</Key>];
const CONFIRM_IOS = [<>Toque em <b>Adicionar</b>, no canto de cima.</>, <Key tone="blue">Adicionar</Key>];

function CopyLink() {
  const [state, setState] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setState("ok"); } catch { setState("erro"); }
  };
  return (
    <>
      <button type="button" className="in-main navy" onClick={copy}>{state === "ok" ? <Check size={22} /> : <Copy size={22} />}{state === "ok" ? "Endereço copiado" : "Copiar o endereço"}</button>
      {state === "erro" && <p className="in-address">{window.location.href}</p>}
    </>
  );
}

function Ios() {
  if (device.browser === "outro") return (
    <>
      <h2>Abra esta página no Safari</h2>
      <p className="in-text">No iPhone, a instalação é feita pelo Safari, o navegador com o desenho de uma bússola.</p>
      <CopyLink />
      <Steps items={[["Toque no botão acima para copiar o endereço."], [<>Abra o <b>Safari</b> e cole o endereço na barra.</>], ["Siga os passos que vão aparecer lá."]]} />
    </>
  );
  const top = device.ipad || device.browser === "chrome";
  const share = device.dots
    ? [[<>Toque nos <b>três pontinhos</b>, no canto de baixo da tela.</>, <Key icon={Ellipsis} tone="round" />], [<>Toque em <b>Compartilhar</b>.</>, <Key icon={Share} tone="row">Compartilhar</Key>]]
    : [[<>Toque no botão <b>Compartilhar</b>, {top ? "no canto de cima" : "na parte de baixo"} da tela.</>, <Key icon={Share} tone="round" />]];
  return (
    <>
      <h2>{device.ipad ? "No seu iPad" : "No seu iPhone"}</h2>
      <p className="in-first"><KeyRound size={22} aria-hidden="true" /><span><b>Instale primeiro.</b> A senha você digita depois, já dentro do app.</span></p>
      <Steps items={[...share, ADD_IOS, CONFIRM_IOS, [<>Feche esta página e abra pelo <b>ícone da capela</b>.</>, <AppIcon />]]} />
      {device.dots && <p className="in-note">O botão <Share size={17} aria-label="Compartilhar" /> já aparece na sua tela? Então comece por ele.</p>}
      <span className={"in-arrow" + (top ? " top" : device.dots ? " right" : "")} aria-hidden="true">{top ? <><ArrowUp size={22} />Comece aqui</> : <>Comece aqui<ArrowDown size={22} /></>}</span>
    </>
  );
}

const MANUAL = {
  samsung: [[<>Toque no <b>menu</b>, no canto de baixo da tela.</>, <Key icon={Menu} tone="round" />], [<>Toque em <b>Adicionar página a</b> e depois em <b>Tela inicial</b>.</>, <Key icon={SquarePlus} tone="row">Tela inicial</Key>]],
  padrao: [[<>Toque nos <b>três pontinhos</b>, no canto da tela.</>, <Key icon={EllipsisVertical} tone="round" />], [<>Toque em <b>Instalar app</b> ou em <b>Adicionar à tela inicial</b>.</>, <Key icon={Download} tone="row">Instalar app</Key>]],
};
function Android() {
  const [step, setStep] = useState("inicio"); // inicio → instalando → pronto, ou manual
  useEffect(() => {
    const done = () => setStep("pronto");
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  useEffect(() => {
    if (step !== "instalando") return;
    const t = setTimeout(() => setStep("pronto"), 12000); // nem todo celular avisa que terminou
    return () => clearTimeout(t);
  }, [step]);
  async function install() {
    setStep("abrindo");
    if (!window.capelaInstalar) await new Promise((ok) => {
      const t = setTimeout(ok, 1500);
      window.addEventListener("capela-instalar", () => { clearTimeout(t); ok(); }, { once: true });
    });
    const ask = window.capelaInstalar;
    if (!ask) return setStep("manual");
    window.capelaInstalar = null; // o navegador só deixa usar uma vez
    try {
      await ask.prompt();
      const { outcome } = await ask.userChoice;
      setStep((now) => (now === "pronto" ? now : outcome === "accepted" ? "instalando" : "inicio"));
    } catch { setStep("manual"); }
  }
  if (step === "pronto" || step === "instalando") return (
    <div className="in-done" role="status">
      <AppIcon />
      <h2>{step === "pronto" ? "Pronto!" : "Instalando…"}</h2>
      <p className="in-text">{step === "pronto" ? <>Feche esta página e toque no <b>ícone da capela</b>, na tela do seu celular.</> : "Leva só alguns segundos."}</p>
    </div>
  );
  if (step === "manual") return (
    <>
      <h2>Faltam só estes passos</h2>
      <Steps items={[...(device.browser === "samsung" ? MANUAL.samsung : MANUAL.padrao), [<>Confirme e abra pelo <b>ícone da capela</b>.</>, <AppIcon />]]} />
      {device.browser !== "chrome" && <a className="in-main navy" href={chromeLink(window.location.href)}><Globe size={22} /> Abrir no Chrome</a>}
      <p className="in-note">Já instalou antes? Procure o ícone da capela na tela do celular.</p>
    </>
  );
  return (
    <>
      <div className="in-ready"><AppIcon /><p className="in-text">Toque no botão e confirme em <b>Instalar</b>.</p></div>
      <button type="button" className="in-main" onClick={install} disabled={step === "abrindo"}><Download size={24} /> {step === "abrindo" ? "Abrindo…" : "Instalar o app"}</button>
    </>
  );
}

function Computer() {
  const [qr, setQr] = useState("");
  useEffect(() => {
    import("qrcode").then(({ default: QRCode }) => QRCode.toString(window.location.href, { type: "svg", margin: 0, color: { dark: "#0f2958" } })).then(setQr).catch(() => {});
  }, []);
  return (
    <>
      <h2>Aponte a câmera do celular</h2>
      <div className="in-qr" role="img" aria-label="QR Code para instalar o app no celular" dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="in-text center">O celular abre esta página e mostra como instalar.</p>
    </>
  );
}

function Page() {
  const View = device.os === "ios" ? Ios : device.os === "android" ? Android : Computer;
  return (
    <main className={"in in-" + device.os}>
      {isQuality && <p className="in-test"><b>QUALIDADE</b> Página de teste. Não entregue aos dizimistas.</p>}
      <header>
        <div className="in-window"><StainedGlass /></div>
        <p className="in-kicker">Capela Nossa Senhora Aparecida</p>
        <h1>Instale o app da capela</h1>
        <p>Grátis e sem loja de aplicativos.</p>
      </header>
      <section className="in-card"><View /></section>
      <a className="in-skip" href={appUrl}>{device.os === "computador" ? "Abrir no computador" : "Usar sem instalar"}</a>
    </main>
  );
}

// Já está dentro do app instalado (o Android abre o QR Code direto nele): vai para a entrada.
if (installed) window.location.replace(appUrl);
else createRoot(document.getElementById("root")).render(<Page />);
