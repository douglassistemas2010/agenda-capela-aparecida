import { defineConfig } from "vite";
import { localRealData } from "./scripts/dados-reais-local.mjs";
// Site publicado: telas da equipe em pacotes separados (o fiel não baixa).
// Prévia em arquivo único (PREVIA-APP.html): tudo num pacote só, porque
// arquivos locais (file://) não carregam pacotes separados.
// Qualidade: pasta própria e variáveis vazias, para o pacote sair sem o endereço e as chaves do Supabase.
// Dados reais (npm run testar:reais): só servidor local em 127.0.0.1; gerar site nesse modo é proibido.
export default defineConfig(({ mode, command, isPreview }) => {
  const real = mode === "dados-reais";
  if (real && (command === "build" || isPreview)) throw Error("O modo com dados reais não pode gerar site.");
  return {
  base: "./",
  ...(real ? { plugins: [localRealData()], server: { host: "127.0.0.1", port: 4321, strictPort: true, open: "/?visao=pastoral", cors: false, fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/dados-privados/**"] } } } : {}),
  define:
    mode === "qualidade" || real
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
  };
});
