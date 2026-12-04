"use client";

import { useState } from "react";
import Icone from "@/components/Icone";

export type DetalheMunicipio = {
  nome: string;
  instituicao: string;
  responsavel: string;
  funcao: string;
  telefone: string;
  telefoneDigitos: string | null;
  email: string;
  periodo1: string;
  periodo2: string;
  enviado: string;
  apresentou: boolean;
};

/**
 * Municípios credenciados. Para o público são só chips com os nomes. Para o organizador logado
 * (quando `detalhes` vem preenchido) vira uma lista: cada município é uma linha com o responsável e
 * botões de ligar e WhatsApp; tocando na linha abre o resto dos dados. Os dados de contato só chegam
 * aqui se o servidor confirmou o login do organizador.
 */
export default function ChipsMunicipios({ nomes, detalhes }: { nomes: string[]; detalhes: DetalheMunicipio[] | null }) {
  const [aberto, setAberto] = useState<string | null>(null);

  if (!detalhes) {
    return (
      <>
        <div className="ind-chips">{nomes.map((n) => <span key={n}>{n}</span>)}</div>
        <p className="ind-org"><a href="/admin">Sou da organização: entrar para ver os contatos</a></p>
      </>
    );
  }

  return (
    <ul className="ind-lc">
      {detalhes.map((d) => {
        const sim = aberto === d.nome;
        const zap = d.telefoneDigitos ? `https://wa.me/55${d.telefoneDigitos.replace(/\D/g, "")}` : null;
        return (
          <li key={d.nome} className={`ind-lc-item${sim ? " aberto" : ""}`}>
            <div className="ind-lc-linha">
              <button type="button" className="ind-lc-toque" onClick={() => setAberto(sim ? null : d.nome)} aria-expanded={sim}>
                <span className="ind-lc-ini">{d.nome.charAt(0)}</span>
                <span className="ind-lc-txt">
                  <span className="ind-lc-nome">{d.nome}</span>
                  <span className="ind-lc-resp">{d.responsavel}{d.funcao ? ` · ${d.funcao}` : ""}</span>
                </span>
                <span className="ind-lc-seta" aria-hidden="true">{sim ? "▴" : "▾"}</span>
              </button>
              {d.telefoneDigitos && (
                <span className="ind-lc-acoes">
                  <a className="ind-lc-bt lig" href={`tel:${d.telefoneDigitos}`} aria-label={`Ligar para ${d.nome}`}><Icone nome="telefone" tamanho={18} /></a>
                  {zap && <a className="ind-lc-bt zap" href={zap} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${d.nome}`}>W</a>}
                </span>
              )}
            </div>
            {sim && (
              <dl className="ind-lc-det">
                <div><dt>Instituição</dt><dd>{d.instituicao}</dd></div>
                <div><dt>Telefone</dt><dd>{d.telefone || "Não informado"}</dd></div>
                <div><dt>E-mail</dt><dd><a href={`mailto:${d.email}`}>{d.email}</a></dd></div>
                <div className="duas">
                  <div><dt>1º período</dt><dd>{d.periodo1}</dd></div>
                  <div><dt>2º período</dt><dd>{d.periodo2}</dd></div>
                </div>
                <div className="rod">
                  <span>Credenciado em {d.enviado}</span>
                  <span className={d.apresentou ? "sim" : "nao"}>{d.apresentou ? "Apresentou" : "Não apresentou"}</span>
                </div>
              </dl>
            )}
          </li>
        );
      })}
    </ul>
  );
}
