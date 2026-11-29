import { defineConfig } from "vite";
// Site publicado: telas da equipe em pacotes separados (o fiel não baixa).
// Prévia em arquivo único (PREVIA-APP.html): tudo num pacote só, porque
// arquivos locais (file://) não carregam pacotes separados.
export default defineConfig(({ mode }) => ({
  base: "./",
  build:
    mode === "preview-file"
      ? { outDir: "dist-preview", rollupOptions: { output: { inlineDynamicImports: true } } }
      : {},
}));
