// Contato da capela para salvar na agenda do celular (o WhatsApp lê da agenda).
export const CONTACT_NAME = "Dizimo Capela Nossa Senhora Aparecida";

// waDigits: 55 + DDD + número (como fica em community_settings.whatsapp).
export function vcard(waDigits, name = CONTACT_NAME) {
  const d = String(waDigits || "").replace(/\D/g, "");
  if (!/^55\d{10,11}$/.test(d)) return null;
  const tel = `+55 ${d.slice(2, 4)} ${d.slice(4, -4)}-${d.slice(-4)}`;
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:;${name};;;`,
    `FN:${name}`,
    "ORG:Capela Nossa Senhora Aparecida",
    `TEL;TYPE=CELL:${tel}`,
    "END:VCARD",
    "",
  ].join("\r\n");
}

// Abre o cartão de contato no celular: iPhone mostra "Criar contato", Android oferece importar.
export async function saveContact(waDigits) {
  const text = vcard(waDigits);
  if (!text) return "sem-numero";
  const file = new File([text], CONTACT_NAME + ".vcf", { type: "text/vcard" });
  const standaloneIos = window.navigator.standalone === true;
  if (standaloneIos && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: CONTACT_NAME });
      return "ok";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelado";
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "ok";
}
