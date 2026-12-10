import { redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import Icone from "@/components/Icone";
import { cicloEscolhido } from "@/lib/ciclo";
import { sql } from "@/lib/db";
import { ehAdmin } from "@/lib/sessao";
import BotaoPdf from "../diagnostico/BotaoPdf";

export const dynamic = "force-dynamic";

type Contagens = {
  avaliacoes: number; respostas: number; votos_cidades: number;
  presencas: number; representantes: number; procuracoes: number; dados_bancarios: number; expositores: number; credenciamentos: number;
  primeira_avaliacao: Date | null;
};

const n = (v: number) => v.toLocaleString("pt-BR");

/**
 * Comprovante de zeragem: conta, no momento em que a página é aberta, quantos registros de avaliação e votação existem no banco
 * e registra a data e a hora. Serve para imprimir (PDF) e guardar antes da votação oficial começar.
 */
export default async function Zeragem() {
  if (!(await ehAdmin())) redirect("/admin");
  const db = sql();
  const agora = new Date();

  const [c] = await db<Contagens[]>`
    select
      (select count(*) from avaliacoes)::int avaliacoes,
      (select count(*) from respostas)::int respostas,
      (select count(*) from votos_cidades)::int votos_cidades,
      (select count(*) from presencas)::int presencas,
      (select count(*) from presencas where representante_nome is not null)::int representantes,
      (select count(*) from presencas_procuracao)::int procuracoes,
      (select count(*) from produtores where dados_bancarios_em is not null)::int dados_bancarios,
      (select count(*) from produtores)::int expositores,
      (select count(*) from credenciamentos)::int credenciamentos,
      (select min(enviada_em) from avaliacoes) primeira_avaliacao`;

  const { ciclo } = await cicloEscolhido(undefined);
  const cicloAtual = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";
  const exposicoes = await db<{ id: string; nome: string }[]>`
    select id, nome from exposicoes where ciclo_id = ${cicloAtual} order by data_inicio, nome`;

  const itens = [
    { nome: "Avaliações das exposições enviadas", valor: c.avaliacoes },
    { nome: "Notas registradas (10 por avaliação)", valor: c.respostas },
    { nome: "Votos dos municípios", valor: c.votos_cidades },
  ];
  const zerado = itens.every((i) => i.valor === 0);
  const informativos = [
    { nome: "Expositores cadastrados", valor: c.expositores },
    { nome: "Municípios credenciados", valor: c.credenciamentos },
    { nome: "Presenças marcadas", valor: c.presencas },
    { nome: "Presenças com representante", valor: c.representantes },
    { nome: "Procurações anexadas", valor: c.procuracoes },
  ];

  const quando = agora.toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "full", timeStyle: "medium" });
  const ambiente = process.env.VERCEL_ENV === "production" ? "Produção (site oficial)" : process.env.VERCEL_ENV ? `Vercel (${process.env.VERCEL_ENV})` : "Computador local (desenvolvimento)";
  const arquivo = `Comprovante de zeragem - ${agora.toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" }).replaceAll("/", "-")}`;

  return (
    <>
      <CabecalhoAdmin titulo="Comprovante de zeragem" subtitulo="Confere no banco, agora, se as avaliações e a votação estão zeradas, e registra a data e a hora." />

      <div className="diag-pdfs nao-imprimir" style={{ marginBottom: 14 }}>
        <BotaoPdf rotulo="Gerar PDF do comprovante" arquivo={arquivo} />
      </div>

      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 8mm; }
          .zer-folha { zoom: 0.72; break-inside: avoid; page-break-inside: avoid; }
          .zer-topo { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: start; }
          .zer-folha .bloco { margin: 6px 0 !important; padding: 0 !important; break-inside: avoid; }
          .zer-folha .bloco-titulo { font-size: 14px !important; margin: 0 0 4px !important; }
          .zer-folha .diag-destaque { margin: 6px 0 !important; padding: 8px 12px !important; }
          .zer-folha .diag-destaque h2 { font-size: 16px !important; }
          .zer-folha .diag-impresso { margin-bottom: 6px !important; }
          .zer-folha .diag-impresso-logos img { max-height: 46px !important; width: auto !important; }
          .zer-folha table td, .zer-folha table th { padding: 4px 8px !important; }
          .zer-folha .suave { font-size: 13px !important; margin: 4px 0 0 !important; }
        }
      `}</style>
      <div className="zer-folha">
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
          <strong>Comprovante de zeragem do banco de dados</strong>
          <span>Gerado em {quando}</span>
        </div>
      </div>

      <div className="zer-topo">
        <div className="zer-col">
      <section className="diag-destaque" style={{ borderColor: zerado ? "#2e8b3e" : "#a3341b" }}>
        <div className="diag-destaque-corpo">
          <span className="diag-etiqueta">{zerado ? "Situação verificada" : "Atenção"}</span>
          <h2 style={{ color: zerado ? "#2e8b3e" : "#a3341b" }}>
            {zerado ? "TUDO ZERADO: nenhuma avaliação e nenhum voto no banco" : "NÃO ESTÁ ZERADO: ainda existem registros de avaliação ou votação"}
          </h2>
          <p style={{ margin: "6px 0 0" }}>
            <strong>Data e hora da verificação:</strong> {quando} (horário do Ceará)<br />
            <strong>Ambiente conferido:</strong> {ambiente}
          </p>
          {!zerado && c.primeira_avaliacao && (
            <p style={{ margin: "6px 0 0" }}>
              A primeira avaliação registrada é de {new Date(c.primeira_avaliacao).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" })}.
            </p>
          )}
        </div>
      </section>

      <section className="bloco">
        <h2 className="bloco-titulo"><Icone nome="check" tamanho={22} /> O que precisa estar zerado</h2>
        <div className="tabela">
          <table className="tabela-simples diag-tabela">
            <thead><tr><th>Registro</th><th className="num">Quantidade no banco</th><th>Situação</th></tr></thead>
            <tbody>
              {itens.map((i) => (
                <tr key={i.nome}>
                  <td>{i.nome}</td>
                  <td className="num"><strong>{n(i.valor)}</strong></td>
                  <td><strong className={i.valor === 0 ? "diag-pos" : "diag-neg"}>{i.valor === 0 ? "Zerado" : "Tem registros"}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

        </div>
        <div className="zer-col">
      <section className="bloco">
        <h2 className="bloco-titulo"><Icone nome="documento" tamanho={22} /> Informativo (não precisa estar zerado)</h2>
        <div className="tabela">
          <table className="tabela-simples diag-tabela">
            <thead><tr><th>Registro</th><th className="num">Quantidade no banco</th></tr></thead>
            <tbody>
              {informativos.map((i) => (
                <tr key={i.nome}><td>{i.nome}</td><td className="num">{n(i.valor)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="suave" style={{ margin: "10px 0 0" }}>
          Os números foram lidos do banco no instante em que esta página foi aberta. Para um comprovante novo, atualize a página e gere o PDF de novo.
        </p>
      </section>

        </div>
      </div>

      <section className="bloco">
        <h2 className="bloco-titulo"><Icone nome="usuarios" tamanho={22} /> Representantes das exposições</h2>
        <div className="tabela" style={{ overflow: "visible" }}>
          <table className="tabela-simples diag-tabela" style={{ width: "100%", tableLayout: "fixed", fontSize: 16 }}>
            <colgroup>
              <col style={{ width: "22%" }} />
              <col style={{ width: "13%" }} />
              <col style={{ width: "20%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "30%" }} />
            </colgroup>
            <thead><tr><th>Representante da exposição</th><th>Compareceu?</th><th>Nome completo</th><th>CPF</th><th>Assinatura</th></tr></thead>
            <tbody>
              {exposicoes.map((e) => (
                <tr key={e.id} style={{ breakInside: "avoid" }}>
                  <td style={{ wordBreak: "break-word" }}><strong>Representante {e.nome}</strong></td>
                  <td style={{ whiteSpace: "nowrap", fontSize: 17 }}>☐ Sim&nbsp;&nbsp;☐ Não</td>
                  <td style={{ height: 30 }} />
                  <td />
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="suave" style={{ margin: "10px 0 0" }}>Preencher à mão no dia da verificação: marcar Sim ou Não para o comparecimento e, se compareceu, nome completo, CPF e assinatura de quem representa a exposição.</p>
      </section>

      <section className="bloco" style={{ breakInside: "avoid", pageBreakInside: "avoid" }}>
        <h2 className="bloco-titulo"><Icone nome="check" tamanho={22} /> Testemunhas</h2>
        <div className="tabela" style={{ overflow: "visible" }}>
          <table className="tabela-simples diag-tabela" style={{ width: "100%", tableLayout: "fixed", fontSize: 16 }}>
            <colgroup>
              <col style={{ width: "16%" }} />
              <col style={{ width: "30%" }} />
              <col style={{ width: "18%" }} />
              <col style={{ width: "36%" }} />
            </colgroup>
            <thead><tr><th>Testemunha</th><th>Nome completo</th><th>CPF</th><th>Assinatura</th></tr></thead>
            <tbody>
              {[1, 2].map((k) => (
                <tr key={k} style={{ breakInside: "avoid" }}>
                  <td><strong>Testemunha {k}</strong></td>
                  <td style={{ height: 40 }} />
                  <td />
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="suave" style={{ margin: "8px 0 0" }}>
          Este comprovante registra a situação apresentada pelo sistema no momento da geração. As assinaturas atestam a conferência das informações acima.
        </p>
      </section>
      </div>
    </>
  );
}
