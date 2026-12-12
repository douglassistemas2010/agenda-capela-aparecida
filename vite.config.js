import { defineConfig } from "vite";
// Site publicado: telas da equipe em pacotes separados (o fiel não baixa).
// Prévia em arquivo único (PREVIA-APP.html): tudo num pacote só, porque
// arquivos locais (file://) não carregam pacotes separados.
// Qualidade: pasta própria e variáveis vazias, para o pacote sair sem o endereço e as chaves do Supabase.
export default defineConfig(({ mode }) => ({
  base: "./",
  define:
    mode === "qualidade"
      ? {
          "import.meta.env.VITE_SUPABASE_URL": '""',
          "import.meta.env.VITE_SUPABASE_ANON_KEY": '""',
          "import.meta.env.VITE_VAPID_PUBLIC_KEY": '""',
        }
      : {},
  build:
    mode === "preview-file"
      ? { outDir: "dist-preview", rollupOptions: { output: { inlineDynamicImports: true } } }
      : mode === "qualidade"
        ? { outDir: "dist-qualidade" }
        : {},
}));
