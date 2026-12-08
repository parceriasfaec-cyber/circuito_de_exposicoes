import { redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import Icone from "@/components/Icone";
import { cicloEscolhido } from "@/lib/ciclo";
import { sql } from "@/lib/db";
import { formatarMedia, ROTULO_NOTA } from "@/lib/escala";
import { ehAdmin } from "@/lib/sessao";
import { nomeCurto } from "@/lib/texto";

export const dynamic = "force-dynamic";

type Linha = {
  exposicao_id: string; posicao: number; nome: string; questionarios: number; media: number | null;
  total: number; n1: number; n2: number; n3: number; n4: number; n5: number;
};

/** Da nota mais alta para a mais baixa: Excelente, Bom, Regular, Ruim, Muito ruim. */
const NOTAS_ORDEM = [5, 4, 3, 2, 1] as const;

const pct = (n: number, total: number) => (total > 0 ? (n / total) * 100 : 0);
const fmtPct = (v: number) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const fmtPp = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} p.p.`;
const qtd = (l: Linha, nota: number) => l[`n${nota}` as "n1" | "n2" | "n3" | "n4" | "n5"];

/**
 * Quantas notas de cada tipo (Excelente, Bom, Regular, Ruim, Muito ruim) cada exposição recebeu, em %,
 * e a diferença em pontos percentuais entre 1º e 2º e entre o penúltimo e o último colocado.
 */
export default async function NotasEmPorcentagem({ searchParams }: { searchParams: Promise<{ ciclo?: string }> }) {
  if (!(await ehAdmin())) redirect("/admin");
  const params = await searchParams;
  const { ciclo } = await cicloEscolhido(params.ciclo);
  const cid = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";
  const db = sql();

  const linhas = await db<Linha[]>`
    select r.exposicao_id, r.posicao::int, r.nome, r.questionarios::int, r.media_produtor::float media,
           count(rp.nota)::int total,
           (count(*) filter (where rp.nota = 1))::int n1, (count(*) filter (where rp.nota = 2))::int n2,
           (count(*) filter (where rp.nota = 3))::int n3, (count(*) filter (where rp.nota = 4))::int n4,
           (count(*) filter (where rp.nota = 5))::int n5
    from v_ranking r
    left join respostas rp on rp.exposicao_id = r.exposicao_id
    where r.ciclo_id = ${cid} and r.questionarios > 0
    group by r.exposicao_id, r.posicao, r.nome, r.questionarios, r.media_produtor
    order by r.posicao, r.nome`;

  if (linhas.length === 0) {
    return (
      <>
        <CabecalhoAdmin titulo="Notas em %" subtitulo="Quanto cada exposição recebeu de Excelente, Bom, Regular, Ruim e Muito ruim." />
        <div className="cartao"><p style={{ margin: 0 }}>Nenhuma exposição recebeu avaliação ainda.</p></div>
      </>
    );
  }

  const geral = linhas.reduce((g, l) => ({ ...g, total: g.total + l.total, n1: g.n1 + l.n1, n2: g.n2 + l.n2, n3: g.n3 + l.n3, n4: g.n4 + l.n4, n5: g.n5 + l.n5 }), { total: 0, n1: 0, n2: 0, n3: 0, n4: 0, n5: 0 } as Linha);

  const primeiro = linhas[0];
  const segundo = linhas[1];
  const ultimo = linhas[linhas.length - 1];
  const penultimo = linhas.length >= 2 ? linhas[linhas.length - 2] : null;

  const comparacoes: { titulo: string; a: Linha; b: Linha }[] = [];
  if (segundo) comparacoes.push({ titulo: "1º e 2º colocado", a: primeiro, b: segundo });
  if (penultimo && linhas.length >= 3) comparacoes.push({ titulo: "Penúltimo e último colocado", a: penultimo, b: ultimo });

  return (
    <>
      <CabecalhoAdmin titulo="Notas em %" subtitulo="Quanto cada exposição recebeu de Excelente, Bom, Regular, Ruim e Muito ruim, e a diferença entre os colocados." />

      <section className="bloco">
        <h2 className="bloco-titulo"><Icone nome="grafico" tamanho={22} /> Notas recebidas, em %</h2>
        <div className="tabela">
          <table className="tabela-simples diag-tabela">
            <thead>
              <tr>
                <th>Posição</th>
                <th>Exposição</th>
                <th className="num">Avaliações</th>
                {NOTAS_ORDEM.map((n) => <th key={n} className="num">{ROTULO_NOTA[n]}</th>)}
                <th className="num">Média</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.exposicao_id}>
                  <td><strong>{l.posicao}º</strong></td>
                  <td>{nomeCurto(l.nome)}</td>
                  <td className="num">{l.questionarios}</td>
                  {NOTAS_ORDEM.map((n) => <td key={n} className="num">{fmtPct(pct(qtd(l, n), l.total))}</td>)}
                  <td className="num"><strong>{l.media === null ? "—" : formatarMedia(l.media)}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="diag-total">
                <td />
                <td>Todas as exposições</td>
                <td className="num">{linhas.reduce((s, l) => s + l.questionarios, 0)}</td>
                {NOTAS_ORDEM.map((n) => <td key={n} className="num"><strong>{fmtPct(pct(qtd(geral, n), geral.total))}</strong></td>)}
                <td className="num" />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="suave" style={{ margin: "10px 0 0" }}>
          Cada exposição recebe 10 notas por avaliação (uma por pergunta). A % é a parte dessas notas que foi Excelente (5), Bom (4), Regular (3), Ruim (2) ou Muito ruim (1).
        </p>
      </section>

      {comparacoes.map((c) => (
        <section key={c.titulo} className="bloco">
          <h2 className="bloco-titulo"><Icone nome="estrela" tamanho={22} /> Diferença entre {c.titulo}</h2>
          <p className="suave" style={{ marginTop: 0 }}>
            <strong>{c.a.posicao}º {nomeCurto(c.a.nome)}</strong> contra <strong>{c.b.posicao}º {nomeCurto(c.b.nome)}</strong>.
            A diferença é em pontos percentuais (p.p.), do colocado de cima menos o de baixo.
          </p>
          <div className="tabela">
            <table className="tabela-simples diag-tabela">
              <thead>
                <tr><th>Nota</th><th className="num">{nomeCurto(c.a.nome)}</th><th className="num">{nomeCurto(c.b.nome)}</th><th className="num">Diferença</th></tr>
              </thead>
              <tbody>
                {NOTAS_ORDEM.map((n) => {
                  const pa = pct(qtd(c.a, n), c.a.total);
                  const pb = pct(qtd(c.b, n), c.b.total);
                  return (
                    <tr key={n}>
                      <td>{ROTULO_NOTA[n]}</td>
                      <td className="num">{fmtPct(pa)}</td>
                      <td className="num">{fmtPct(pb)}</td>
                      <td className="num"><strong>{fmtPp(pa - pb)}</strong></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="diag-total">
                  <td>Média (de 10 a 50)</td>
                  <td className="num">{c.a.media === null ? "—" : formatarMedia(c.a.media)}</td>
                  <td className="num">{c.b.media === null ? "—" : formatarMedia(c.b.media)}</td>
                  <td className="num"><strong>{c.a.media === null || c.b.media === null ? "—" : `${c.a.media - c.b.media > 0 ? "+" : c.a.media - c.b.media < 0 ? "−" : ""}${formatarMedia(Math.abs(c.a.media - c.b.media))}`}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      ))}
      {linhas.length < 3 && <p className="suave">A comparação do penúltimo com o último aparece quando pelo menos 3 exposições tiverem avaliação.</p>}
    </>
  );
}
