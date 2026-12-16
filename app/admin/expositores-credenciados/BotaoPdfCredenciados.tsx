"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Icone from "@/components/Icone";

type Linha = {
  id: string; nome: string; cpf: string; cidade: string; contato: string; email: string; endereco: string; cep: string; fazenda: string; rebanho: string;
  banco: string; pix: string; titular: string; animais: string; enviado_em: string;
};

const ESTILO = `
.pdf-cred { display: none; }
@media print {
  @page { size: A4 landscape; margin: 12mm; }
  body > *:not(.pdf-cred) { display: none !important; }
  .pdf-cred { display: block; color: #111; font-size: 10px; }
  .pdf-cred, .pdf-cred * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .pdf-cred table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .pdf-cred th:first-child, .pdf-cred td:first-child { width: 24px; }
  .pdf-cred td { word-break: break-word; overflow-wrap: anywhere; }
  .pdf-cred th, .pdf-cred td { border: 1px solid #999; padding: 3px 6px; text-align: left; vertical-align: top; }
  .pdf-cred th { background: #1d5e2c; color: #fff; }
  .pdf-cred tr { break-inside: avoid; }
}
`;

/** PDF da lista de credenciados: sai com a lista inteira que está filtrada e com todos os dados de cada expositor (só o administrador vê). */
export default function BotaoPdfCredenciados({ linhas, ano, filtros, titulo = "Expositores credenciados" }: { linhas: Linha[]; ano: number; filtros: string; titulo?: string }) {
  const [imprimindo, setImprimindo] = useState(false);

  useEffect(() => {
    if (!imprimindo) return;
    const antes = document.title;
    document.title = `${titulo} ${ano}`;
    const fim = () => setImprimindo(false);
    window.addEventListener("afterprint", fim);
    const t = setTimeout(() => window.print(), 100);
    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", fim);
      document.title = antes;
    };
  }, [imprimindo, ano]);

  return (
    <>
      <button type="button" className="cx-botao-claro" onClick={() => setImprimindo(true)} disabled={linhas.length === 0}>
        <Icone nome="documento" tamanho={18} /> PDF
      </button>
      {imprimindo && createPortal(
        <div className="pdf-cred">
          <style>{ESTILO}</style>
          <div className="diag-impresso so-imprimir">
            <div className="diag-impresso-logos">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marcas/sistema-cor.png" alt="Sistema FAEC, SENAR Ceará e Sindicato Rural" width={900} height={331} />
              <span className="diag-impresso-sep" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marcas/logo-circuito-oficial.png" alt="Circuito Cearense de Exposição" width={951} height={578} />
              <span className="diag-impresso-sep" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marcas/sde-ceara.png" alt="Governo do Estado do Ceará, Secretaria do Desenvolvimento Econômico" width={1684} height={648} />
            </div>
            <div className="diag-impresso-texto">
              <strong>{titulo} {ano}</strong>
              <span>{filtros} · {linhas.length} expositor{linhas.length === 1 ? "" : "es"} · gerado em {new Date().toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" })}</span>
            </div>
          </div>
          <table>
            <thead><tr><th>Nº</th><th>Expositor</th><th>Contato</th><th>Endereço</th><th>Dados bancários</th><th>Espécies e raças</th></tr></thead>
            <tbody>
              {linhas.map((e, i) => (
                <tr key={e.id}>
                  <td>{i + 1}</td>
                  <td><b>{e.nome}</b><br />CPF: {e.cpf}<br />Enviado em {e.enviado_em}</td>
                  <td>{e.contato}<br />{e.email}</td>
                  <td>{e.endereco}<br />CEP {e.cep} · {e.cidade}{e.fazenda && <><br />Fazenda: {e.fazenda}</>}{e.rebanho && <><br />Rebanho: {e.rebanho}</>}</td>
                  <td>{e.banco || "—"}<br />{e.pix}<br />{e.titular}</td>
                  <td>{e.animais ? e.animais.split(" · ").map((g) => <div key={g}>{g}</div>) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
        document.body,
      )}
    </>
  );
}
