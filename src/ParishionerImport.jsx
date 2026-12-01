import { Upload } from "lucide-react";
import { CheckBox, Disclosure, FileButton } from "./ui";
import React, { useState } from "react";
import { parseImport } from "./parishioner-import";
import { readParishionerPdf } from './parishioner-pdf';

export default function ParishionerImport({
  db,
  demo,
  online,
  notify,
  onImported,
}) {
  const [rows, setRows] = useState([]),
    [source, setSource] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState(null),
    [warnings, setWarnings] = useState([]),
    [acceptMissing, setAcceptMissing] = useState(false),
    [updateExisting, setUpdateExisting] = useState(false);
  async function read(event) {
    const file = event.target.files[0];
    setRows([]);
    setError("");
    setResult(null);
    setSource("");
    setWarnings([]);
    setAcceptMissing(false);
    if (!file) return;
    try {
      setBusy(true);
      if (!/\.(csv|pdf)$/i.test(file.name)) throw Error('Selecione PDF no layout Cúria Online ou CSV.');
      if (file.size > 10 * 1024 * 1024) throw Error('O arquivo deve ter até 10 MB.');
      if (/\.pdf$/i.test(file.name)) {
        const parsed = await readParishionerPdf(file);
        setRows(parsed.rows);
        setWarnings(parsed.warnings);
      } else {
        if (file.size > 2 * 1024 * 1024) throw Error('CSV deve ter até 2 MB.');
        setRows(parseImport(await file.text()));
      }
      setSource(file.name.slice(0, 200));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (
      busy ||
      demo ||
      !db ||
      !online ||
      !rows.length ||
      (warnings.length > 0 && !acceptMissing) ||
      rows.some((r) => r.errors.length)
    )
      return;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await db.rpc("sync_parishioners", {
        source_name: source,
        records: rows.map((r) => r.record),
        update_existing: updateExisting,
      });
      if (error) throw error;
      setResult(data);
      setRows([]);
      notify(
        `${data.inserted} incluídos; ${data.updated || 0} atualizados; ${data.skipped} ignorados.`,
      );
      await onImported();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="white-card import-panel" aria-labelledby="import-title">
      <h3 id="import-title">Importar dizimistas</h3>
      <p>
        Confira os dados antes de confirmar. A atualização usa o código do dizimista.
        Não cria contas nem pagamentos e não exclui quem deixou de constar no PDF.
      </p>
      <p>
        Padrão: relatório PDF Cúria Online da comunidade Bairro União, A4 paisagem,
        até 10 MB e 1.000 cadastros. O arquivo é lido no seu dispositivo.
        CSV UTF-8 também é aceito, até 2 MB.
      </p>
      <p>
        Colunas: Nome (obrigatório), Código, E-mail, Telefone com DDD,
        Nascimento (DD/MM/AAAA), Observações. Preserve códigos e telefones como
        texto no Excel.
      </p>
      <FileButton accept=".pdf,application/pdf,.csv,text/csv" disabled={busy} onFile={(file) => read({ target: { files: [file], value: "" } })}>
        <Upload size={20} /> Selecionar PDF da matriz ou planilha
      </FileButton>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <p role="status">
          Concluído: {result.inserted} incluídos, {result.updated || 0} atualizados e {result.skipped} possíveis
          duplicados ignorados.
        </p>
      )}
      {rows.length > 0 && (
        <>
          <p role="status">
            {source}: {rows.length} cadastros;{" "}
            {rows.filter((r) => r.errors.length).length} com erros. Prévia das
            primeiras 20 linhas.
          </p>
          <div className="import-preview">
            {rows.slice(0, 20).map((r) => (
              <article key={r.line}>
                <b>
                  Código {r.record.external_code || 'sem código'}: {r.record.name || "Sem nome"}
                </b>
                <p>
                  {r.record.email} {r.record.phone}
                </p>
                <small>{r.record.birthday}</small>
                <p>{r.record.address} {r.record.city}</p>
                <small>{r.record.notes}</small>
                {r.errors.map((e) => (
                  <p className="form-error" key={e}>
                    {e}
                  </p>
                ))}
              </article>
            ))}
          </div>
          {rows.some((r) => r.errors.length) && (
            <p role="alert">
              Corrija as linhas{" "}
              {rows
                .filter((r) => r.errors.length)
                .map((r) => r.line)
                .join(", ")}{" "}
              no arquivo e selecione-o novamente.
            </p>
          )}
          <p>
            O banco identifica possíveis duplicados por código, e-mail ou nome
            com telefone/nascimento. Nomes iguais sem telefone e nascimento
            também são ignorados para revisão manual.
          </p>
          <CheckBox checked={updateExisting} onChange={setUpdateExisting}>
            Atualizar cadastros com o mesmo código. O que a equipe corrigiu aqui não é sobrescrito. Campos vazios no arquivo preservam dados existentes; contas vinculadas, observações e pagamentos são mantidos.
          </CheckBox>
          {warnings.length > 0 && <>
            <Disclosure summary={`${warnings.length} campos incompletos para revisão`}>
              {warnings.map((w,i)=><p key={i}>{w}</p>)}
            </Disclosure>
            <CheckBox checked={acceptMissing} onChange={setAcceptMissing}>
              Conferi e aceito importar sem as datas e contatos ausentes; os telefones incompletos ficam preservados como referência.
            </CheckBox>
          </>}
          <button
            className="primary"
            disabled={
              busy || demo || !online || (warnings.length > 0 && !acceptMissing) || rows.some((r) => r.errors.length)
            }
            onClick={save}
          >
            {busy ? "Importando…" : "Confirmar importação"}
          </button>
        </>
      )}
      {demo && (
        <p className="muted">
          Demonstração: é possível conferir o arquivo; a gravação está
          desabilitada.
        </p>
      )}
    </section>
  );
}
