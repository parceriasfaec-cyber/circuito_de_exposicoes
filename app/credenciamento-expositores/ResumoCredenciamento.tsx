"use client";

import Icone from "@/components/Icone";
import { emojiEspecie, rotuloEspecie, type ResumoCred } from "@/lib/credExpositores";

/** Comprovante do credenciamento. Usado depois de enviar e quando o expositor entra de novo com CPF e e-mail. */
export default function ResumoCredenciamento({ resumo, titulo, onCorrigir }: { resumo: ResumoCred; titulo: string; onCorrigir?: () => void }) {
  const porEspecie = new Map<string, string[]>();
  for (const a of resumo.animais) porEspecie.set(a.especie, [...(porEspecie.get(a.especie) ?? []), a.raca]);
  const exposicoes = [...new Set(resumo.animais.map((a) => a.exposicao).filter(Boolean))] as string[];

  return (
    <div className="exp-resumo">
      {/* Documento que sai na impressão (uma folha A4). Na tela ele fica escondido. */}
      <div className="comp">
        <header className="comp-marcas">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marcas/logo-circuito-oficial.png" alt="Circuito Cearense de Exposição" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marcas/sistema-cor.png" alt="Sistema FAEC, SENAR Ceará e Sindicato Rural" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marcas/sde-ceara.png" alt="Governo do Estado do Ceará, Secretaria do Desenvolvimento Econômico" />
        </header>
        <div className="comp-titulo">
          <h2>Comprovante de Credenciamento</h2>
          <p>Expositor · Circuito Cearense de Exposição {resumo.ano}</p>
        </div>
        <div className="comp-protocolo">
          <div><span>Protocolo</span><strong>{resumo.protocolo}</strong></div>
          <div><span>Data e hora do envio</span><strong>{resumo.enviadoEm}</strong></div>
          <div><span>Situação</span><strong>Recebido</strong></div>
        </div>
        <h3>Identificação do expositor</h3>
        <table><tbody>
          <tr><th>Nome</th><td>{resumo.nome}</td></tr>
          <tr><th>CPF</th><td>•••.•••.•••-{resumo.cpfFinal}</td></tr>
          <tr><th>Dados bancários</th><td>{resumo.banco ? "Informados" : "Não informados"}</td></tr>
          <tr><th>Chave PIX</th><td>{resumo.pix ? "Informada" : "Não possui"}</td></tr>
        </tbody></table>
        <h3>Animais para o Circuito {resumo.ano}</h3>
        <table><tbody>
          {[...porEspecie.entries()].map(([esp, racas]) => (
            <tr key={esp}><th>{rotuloEspecie(esp)}</th><td>{[...new Set(racas)].join(", ")}</td></tr>
          ))}
          {resumo.animais.length === 0 && <tr><td>Nenhum animal informado.</td></tr>}
          {exposicoes.length > 0 && <tr><th>Exposições</th><td>{exposicoes.join(", ")}</td></tr>}
        </tbody></table>
        <p className="comp-declara">Este comprovante atesta o recebimento das informações acima pela organização do Circuito Cearense de Exposição. Guarde o número do protocolo para eventuais consultas.</p>
        <footer>Documento gerado pelo sistema do Circuito Cearense de Exposição.</footer>
      </div>

      <div className="exp-resumo-ok" role="status">
        <span className="exp-resumo-check"><Icone nome="check" tamanho={20} /></span>
        <div>
          <strong>{titulo}</strong>
          <div className="exp-resumo-sub">Comprovante de credenciamento · Circuito Cearense de Exposição {resumo.ano}</div>
        </div>
      </div>

      <div className="exp-protocolo">
        <div><span>Protocolo</span><strong>{resumo.protocolo}</strong></div>
        <div><span>Data e hora do envio</span><strong>{resumo.enviadoEm}</strong></div>
      </div>

      <section className="exp-bloco">
        <h3>Identificação do expositor</h3>
        <dl className="exp-dl">
          <div><dt>Nome</dt><dd>{resumo.nome}</dd></div>
          <div><dt>CPF</dt><dd>•••.•••.•••-{resumo.cpfFinal}</dd></div>
          <div><dt>Dados bancários</dt><dd>{resumo.banco ? "Informados" : "Não informados"}</dd></div>
          <div><dt>Chave PIX</dt><dd>{resumo.pix ? "Informada" : "Não possui"}</dd></div>
        </dl>
      </section>

      <section className="exp-bloco">
        <h3>Animais para o Circuito {resumo.ano}</h3>
        {exposicoes.length > 0 && <p className="exp-resumo-linha"><Icone nome="calendario" tamanho={16} /> {exposicoes.join(" · ")}</p>}
        {resumo.animais.length === 0 && <p className="suave">Nenhum animal informado.</p>}
        {[...porEspecie.entries()].map(([esp, racas]) => (
          <div key={esp} className="exp-resumo-especie">
            <span className="exp-bicho">{emojiEspecie(esp)}</span>
            <div>
              <strong>{rotuloEspecie(esp)}</strong>
              <div className="exp-resumo-racas">{racas.join(" · ")}</div>
            </div>
          </div>
        ))}
        <div className="exp-resumo-total"><span>Total de raças informadas</span><strong>{resumo.animais.length}</strong></div>
      </section>

      <div className="exp-resumo-botoes">
        {onCorrigir && <button type="button" className="botao cheio" onClick={onCorrigir}><Icone nome="lapis" tamanho={18} /> Corrigir meus dados</button>}
        <button type="button" className="botao secundario cheio" onClick={() => window.print()}><Icone nome="documento" tamanho={18} /> Imprimir comprovante</button>
      </div>
      <p className="exp-resumo-declara">Este comprovante atesta o recebimento das informações acima pela organização do Circuito Cearense de Exposição. Guarde o número do protocolo para eventuais consultas.</p>
      <p className="exp-resumo-nota">Enquanto o credenciamento estiver aberto, é possível atualizar as informações. Basta acessar novamente com o mesmo CPF e e-mail.</p>
    </div>
  );
}
