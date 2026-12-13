import { defineConfig } from "vite";
// Site publicado: telas da equipe em pacotes separados (o fiel não baixa).
// Prévia em arquivo único (PREVIA-APP.html): tudo num pacote só, porque
// arquivos locais (file://) não carregam pacotes separados.
// Qualidade: pasta própria, mesmo banco da produção, entrada com login.
// Fictício: exemplo sem banco (variáveis vazias), só para teste de tela local; não é publicado.
// instalar.html = página pública do QR Code (cartaz e cartões); fora da prévia em arquivo único.
const pages = ["index.html", "instalar.html"];
export default defineConfig(({ mode }) => ({
  base: "./",
  define:
    mode === "ficticio"
      ? {
          "import.meta.env.VITE_SUPABASE_URL": '""',
          "import.meta.env.VITE_SUPABASE_ANON_KEY": '""',
          "import.meta.env.VITE_VAPID_PUBLIC_KEY": '""',
        }
      : {},
  build:
    mode === "preview-file"
      ? { outDir: "dist-preview", rollupOptions: { output: { inlineDynamicImports: true } } }
      : mode === "qualidade" || mode === "ficticio"
        ? { outDir: "dist-" + mode, rollupOptions: { input: pages } }
        : { rollupOptions: { input: pages } },
}));
