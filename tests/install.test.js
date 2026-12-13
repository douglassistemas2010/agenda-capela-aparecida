import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromeLink, readCode, readDevice } from "../src/install-device.js";
import { installUrl } from "../src/environment.js";
const ios = (v, extra = "") => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${v} Mobile/15E148 Safari/604.1${extra}`;
const droid = (b) => `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) ${b} Mobile Safari/537.36`;
test("iPhone: passo a passo conforme a versão do Safari", () => {
  assert.deepEqual(readDevice({ ua: ios("Version/26.1") }), { os: "ios", ipad: false, browser: "safari", dots: true });
  assert.equal(readDevice({ ua: ios("Version/17.5") }).dots, false);
  assert.equal(readDevice({ ua: ios("CriOS/143.0.0.0") }).browser, "chrome");
  assert.equal(readDevice({ ua: ios("GSA/390.0") }).browser, "outro");
  assert.equal(readDevice({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 400.0" }).browser, "outro");
});
test("iPad se apresenta como Mac, mas tem toque", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
  assert.deepEqual(readDevice({ ua: mac, touch: 5 }), { os: "ios", ipad: true, browser: "safari", dots: false });
  assert.equal(readDevice({ ua: mac, touch: 0 }).os, "computador");
});
test("Android: Chrome, Samsung e navegadores de dentro de outros aplicativos", () => {
  assert.equal(readDevice({ ua: droid("Chrome/143.0.0.0") }).browser, "chrome");
  assert.equal(readDevice({ ua: droid("SamsungBrowser/29.0 Chrome/136.0.0.0") }).browser, "samsung");
  assert.equal(readDevice({ ua: droid("Version/4.0 Chrome/143.0.0.0").replace("; K)", "; K; wv)") }).browser, "outro");
  assert.equal(readDevice({ ua: droid("Chrome/120.0.0.0").replace("Mobile", "Mobile XiaoMi/MiuiBrowser/14.5") }).browser, "outro");
});
test("número do cartão só aceita algarismos e o link do Chrome mantém o número", () => {
  assert.equal(readCode("?numero=12<b>34"), "1234");
  assert.equal(readCode(""), "");
  assert.equal(chromeLink("https://x.io/capela/instalar.html?numero=12"), "intent://x.io/capela/instalar.html?numero=12#Intent;scheme=https;package=com.android.chrome;end");
});
test("QR Codes impressos: endereço fixo, oficial mesmo quando impresso na qualidade", () => {
  globalThis.window = { location: { origin: "https://x.io", pathname: "/agenda-capela-aparecida/qualidade/" } };
  assert.equal(installUrl("1234"), "https://x.io/agenda-capela-aparecida/?instalar&numero=1234");
  assert.equal(installUrl(), "https://x.io/agenda-capela-aparecida/?instalar");
  delete globalThis.window;
  assert.match(readFileSync(new URL("../index.html", import.meta.url), "utf8"), /q\.has\("instalar"\)/);
});
test("a página de instalação não importa o estilo do app (mudaria a ordem dos estilos)", () => {
  assert.doesNotMatch(readFileSync(new URL("../src/instalar.jsx", import.meta.url), "utf8"), /import "\.\/(bento|style|identity|experience|responsive|dizimista)\.css"/);
});
