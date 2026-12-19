// Leitura em voz alta (Evangelho do dia), com a voz em português do próprio celular.
// Sem servidor e sem custo: usa a síntese de voz do aparelho (Android, iPhone e computador).
// O texto vai em trechos curtos porque alguns celulares cortam leituras longas no meio.
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

export function speechChunks(text, max = 180) {
  const sentences = String(text || "").replace(/\s+/g, " ").trim().match(/[^.!?;:]+[.!?;:]*["”»]?\s*/g) || [];
  const out = [];
  let cur = "";
  for (const s of sentences) {
    if ((cur + s).length > max && cur) { out.push(cur.trim()); cur = ""; }
    if (s.length > max) { for (const part of s.match(new RegExp(`.{1,${max}}(\\s|$)`, "g")) || [s]) out.push(part.trim()); continue; }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

function ptVoice() {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => /pt[-_]BR/i.test(v.lang)) || voices.find((v) => /^pt/i.test(v.lang)) || null;
}

// Fala o texto; onEnd é chamado ao terminar ou ao parar. Devolve a função que para a leitura.
export function speak(text, onEnd = () => {}) {
  if (!canSpeak()) { onEnd(); return () => {}; }
  const synth = window.speechSynthesis;
  synth.cancel();
  const parts = speechChunks(text);
  let stopped = false;
  const voice = ptVoice();
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p);
    u.lang = "pt-BR";
    if (voice) u.voice = voice;
    u.rate = 0.92; // um pouco mais devagar: público idoso
    if (i === parts.length - 1) u.onend = () => !stopped && onEnd();
    u.onerror = () => { if (!stopped) { stopped = true; onEnd(); } };
    synth.speak(u);
  });
  return () => { stopped = true; synth.cancel(); onEnd(); };
}
