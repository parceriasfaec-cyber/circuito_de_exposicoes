"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Icone from "@/components/Icone";

type Linha = {
  id: string;
  nome: string;
  presente: boolean;
  votou_cidades: boolean;
  total_exposicoes: number;
  avaliadas: number;
  representante_nome: string | null;
};

const ESTILO = `
.pdf-presenca { display: none; }
@media print {
  @page { size: A4; margin: 12mm; }
  body > *:not(.pdf-presenca) { display: none !important; }
  .pdf-presenca { display: block; color: #111; font-size: 10px; }
  .pdf-presenca h1 { margin: 0 0 2px; font-size: 17px; color: #1d5e2c; }
  .pdf-presenca p { margin: 0 0 8px; }
  .pdf-presenca table { width: 100%; border-collapse: collapse; }
  .pdf-presenca th, .pdf-presenca td { border: 1px solid #999; padding: 3px 6px; text-align: center; }
  .pdf-presenca th { background: #1d5e2c; color: #fff; }
  .pdf-presenca td.esq { text-align: left; }
  .pdf-presenca tr { break-inside: avoid; }
}
`;

/** PDF da tela de presença: sai com a lista inteira que está filtrada (todas as páginas), sem o ID. */
export default function BotaoPdfPresenca({ linhas, filtros }: { linhas: Linha[]; filtros: string }) {
  const [imprimindo, setImprimindo] = useState(false);

  useEffect(() => {
    if (!imprimindo) return;
    const antes = document.title;
    document.title = "Presença dos Expositores";
    const fim = () => setImprimindo(false);
    window.addEventListener("afterprint", fim);
    const t = setTimeout(() => window.print(), 100);
    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", fim);
      document.title = antes;
    };
  }, [imprimindo]);

  return (
    <>
      <button type="button" className="filtro" onClick={() => setImprimindo(true)} disabled={linhas.length === 0}>
        <Icone nome="documento" tamanho={18} /> PDF
      </button>
      {imprimindo && createPortal(
        <div className="pdf-presenca">
          <style>{ESTILO}</style>
          <h1>Presença dos Expositores</h1>
          <p>{filtros} · <b>{linhas.length}</b> expositor{linhas.length === 1 ? "" : "es"} · {linhas.filter((e) => e.presente).length} presente(s)</p>
          <table>
            <thead>
              <tr><th>Nº</th><th>Expositor</th><th>Exposições</th><th>Avaliação das Etapas</th><th>Votação Municípios</th><th>Presença</th></tr>
            </thead>
            <tbody>
              {linhas.map((e, i) => (
                <tr key={e.id}>
                  <td>{i + 1}</td>
                  <td className="esq">{e.nome}{e.representante_nome && <><br /><small>Representante: {e.representante_nome}</small></>}</td>
                  <td>{e.total_exposicoes}</td>
                  <td>{e.total_exposicoes > 0 && e.avaliadas >= e.total_exposicoes ? "Concluída" : "Pendente"}</td>
                  <td>{e.votou_cidades ? "Concluída" : "Não iniciada"}</td>
                  <td><b>{e.presente ? "Presente" : "Ausente"}</b></td>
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
