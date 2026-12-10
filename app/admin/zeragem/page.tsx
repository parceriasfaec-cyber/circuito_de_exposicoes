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

  type LinhaExp = { nome: string; empresa: string | null; tipo: string | null; documento: string | null; representante: string | null; representante_cpf: string | null; presente: boolean };
  const { ciclo } = await cicloEscolhido(undefined);
  const cicloAtual = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";
  const lista = await db<LinhaExp[]>`
    select p.nome, p.empresa, p.tipo_documento tipo, p.documento,
           pr.representante_nome representante, pr.representante_cpf, (pr.produtor_id is not null) presente
    from produtores p
    left join lateral (
      select produtor_id, representante_nome, representante_cpf from presencas x
      where x.produtor_id = p.id and x.ciclo_id = ${cicloAtual}
      order by x.marcado_em desc limit 1
    ) pr on true
    order by p.nome`;
  const formatarDoc = (tipo: string | null, v: string | null) => {
    const d = (v ?? "").replace(/\D/g, "");
    if (tipo === "CNPJ" && d.length === 14) return `CNPJ ${d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}`;
    if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    return v ?? "";
  };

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

      <section className="bloco">
        <h2 className="bloco-titulo"><Icone nome="usuarios" tamanho={22} /> Expositores cadastrados (ordem alfabética)</h2>
        <div className="tabela">
          <table className="tabela-simples diag-tabela">
            <thead><tr><th>Expositor</th><th>Representante</th><th>CPF</th><th style={{ width: "30%" }}>Assinatura</th></tr></thead>
            <tbody>
              {lista.map((x, i) => (
                <tr key={i} style={{ breakInside: "avoid" }}>
                  <td>{x.nome}{x.empresa && <small> · {x.empresa}</small>}</td>
                  <td>{x.representante ?? "—"}</td>
                  <td>{x.representante ? formatarDoc("CPF", x.representante_cpf) || "—" : formatarDoc(x.tipo, x.documento) || "—"}</td>
                  <td style={x.presente ? { height: 38, borderBottom: "1px solid #555" } : { fontStyle: "italic", color: "#777" }}>{x.presente ? "" : "Não compareceu"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="suave" style={{ margin: "10px 0 0" }}>
          {lista.length} expositores. Assinam os expositores presentes; quem não marcou presença aparece como "Não compareceu". Quando há representante, o CPF mostrado é o do representante; sem representante, é o do próprio expositor.
        </p>
      </section>

      <section className="bloco" style={{ breakInside: "avoid", pageBreakInside: "avoid" }}>
        <h2 className="bloco-titulo"><Icone nome="check" tamanho={22} /> Testemunhas</h2>
        <p className="suave" style={{ margin: "0 0 18px" }}>
          As testemunhas abaixo conferiram a verificação e assinam este comprovante.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "36px 40px" }}>
          {[1, 2].map((k) => (
            <div key={k} style={{ breakInside: "avoid" }}>
              <div style={{ borderBottom: "1.5px solid #333", height: 48 }} />
              <p style={{ margin: "6px 0 0", fontWeight: 700 }}>Testemunha {k}: assinatura</p>
              <div style={{ borderBottom: "1px solid #888", height: 30, marginTop: 14 }} />
              <p style={{ margin: "4px 0 0" }}>Nome completo</p>
              <div style={{ borderBottom: "1px solid #888", height: 30, marginTop: 14 }} />
              <p style={{ margin: "4px 0 0" }}>CPF</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
