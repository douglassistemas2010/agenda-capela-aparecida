import { useEffect, useRef } from "react";
import { askConfirm } from "./ui";

// Janela com formulário: fechar sem querer (clique fora ou no X) não apaga o que foi digitado.
// Compara os campos de quando abriu com os de agora; se nada mudou, fecha sem perguntar.
// open: vazio quando não há formulário a proteger; muda quando outra janela abre. extra: valores que ficam fora do <form> (estado do React).
export function useFormGuard(open, extra = []) {
  const box = useRef(null);
  const start = useRef("");
  const snap = () => {
    const form = box.current?.querySelector("form");
    return JSON.stringify([form ? [...new FormData(form)] : [], extra]);
  };
  useEffect(() => {
    if (open) start.current = snap();
  }, [open]);
  async function guard(close) {
    if (!open || snap() === start.current || (await askConfirm({
      title: "Sair sem salvar?",
      text: "O que você preencheu aqui será perdido.",
      ok: "Sair sem salvar",
    }))) close();
  }
  return [box, guard];
}
