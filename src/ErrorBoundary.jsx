import React from "react";
import { RotateCw, TriangleAlert } from "lucide-react";
import { isStaleChunkError, reloadForNewVersion } from "./new-version";

// Se uma tela falhar, a pessoa vê o que fazer em vez de uma tela branca (19/12/2026).
export default class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    // App publicado de novo com a tela aberta: recarrega sozinho, uma vez.
    if (isStaleChunkError(error) && navigator.onLine !== false) reloadForNewVersion();
  }
  render() {
    if (!this.state.error) return this.props.children;
    const offline = navigator.onLine === false;
    return (
      <main className="app crash">
        <section className="welcome opening" role="alert">
          <TriangleAlert size={48} aria-hidden="true" />
          <h1>{offline ? "Sem internet" : "Algo deu errado"}</h1>
          <p>{offline ? "Confira a conexão e abra de novo." : "Esta tela não abriu direito. O que já foi salvo está guardado. Toque no botão para abrir de novo."}</p>
          <button type="button" className="primary big" onClick={() => window.location.reload()}><RotateCw size={19} aria-hidden="true" /> Abrir de novo</button>
          {!offline && <p><small>Se acontecer de novo, avise a equipe da capela.</small></p>}
        </section>
      </main>
    );
  }
}
