import { redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import Icone from "@/components/Icone";
import { cicloEscolhido } from "@/lib/ciclo";
import { sql } from "@/lib/db";
import { formatarMedia, ROTULO_NOTA } from "@/lib/escala";
import { ehAdmin, ehLeitura } from "@/lib/sessao";
import { nomeCurto } from "@/lib/texto";
import BotaoPdf from "../diagnostico/BotaoPdf";

export const dynamic = "force-dynamic";

type Linha = {
  exposicao_id: string; posicao: number; nome: string; questionarios: number; media: number | null;
  total: number; n1: number; n2: number; n3: number; n4: number; n5: number;
};

type Avaliacao = { media: number | null; notas: (number | null)[] };

/** Da nota mais alta para a mais baixa: Excelente, Bom, Regular, Ruim, Muito ruim. */
const NOTAS_ORDEM = [5, 4, 3, 2, 1] as const;
const COR_NOTA: Record<number, string> = { 5: "#2e8b3e", 4: "#8cc063", 3: "#e6c229", 2: "#e8832a", 1: "#c0392b" };

const n0 = (v: number) => v.toLocaleString("pt-BR");
const pct = (n: number, total: number) => (total > 0 ? (n / total) * 100 : 0);
const fmtPct = (v: number) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const fmtPp = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} p.p.`;
const qtd = (l: Linha, nota: number) => l[`n${nota}` as "n1" | "n2" | "n3" | "n4" | "n5"];

/**
 * Quantas notas de cada tipo (Excelente, Bom, Regular, Ruim, Muito ruim) cada exposição recebeu, em %,
 * e a diferença em pontos percentuais entre 1º e 2º e entre o penúltimo e o último colocado.
 */
export default async function NotasEmPorcentagem({ searchParams }: { searchParams: Promise<{ ciclo?: string; exp?: string }> }) {
  if (!(await ehLeitura())) redirect("/admin");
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

  const escolhida = linhas.find((l) => l.exposicao_id === params.exp) ?? null;
  const base = escolhida ?? geral;
  const tituloGrafico = escolhida ? nomeCurto(escolhida.nome) : "Todas as exposições (geral)";

  // Cada avaliação recebida pela exposição escolhida, sem identificar quem avaliou (iniciais + xxxx, sem ID)
  const avaliacoes = escolhida
    ? (await db<Avaliacao[]>`
        select a.media::float media,
               coalesce((select json_agg(r.nota order by q.ordem)
                         from perguntas q
                         left join respostas r on r.pergunta_id = q.id and r.produtor_id = a.produtor_id and r.exposicao_id = a.exposicao_id
                         where q.exposicao_id = a.exposicao_id), '[]') notas
        from avaliacoes a
        where a.exposicao_id = ${escolhida.exposicao_id}
        order by a.enviada_em, a.produtor_id`)
    : [];
  // Totais de presença: expositores da exposição escolhida (ou de todas) que vieram, quem avaliou e quem mandou representante
  const filtroExp = escolhida ? db`and e.id = ${escolhida.exposicao_id}` : db``;
  const [tot] = await db<{ participantes: number; presentes: number; representantes: number; votantes: number }[]>`
    select count(*)::int participantes,
           (count(*) filter (where pr.marcado_em is not null))::int presentes,
           (count(*) filter (where pr.marcado_em is not null and nullif(trim(pr.representante_nome), '') is not null))::int representantes,
           (count(*) filter (where exists (
              select 1 from avaliacoes a join exposicoes e2 on e2.id = a.exposicao_id
              where a.produtor_id = x.produtor_id and e2.ciclo_id = ${cid}
                ${escolhida ? db`and e2.id = ${escolhida.exposicao_id}` : db``})))::int votantes
    from (select distinct pa.produtor_id
          from participacoes pa join exposicoes e on e.id = pa.exposicao_id
          where e.ciclo_id = ${cid} ${filtroExp}) x
    left join presencas pr on pr.produtor_id = x.produtor_id and pr.ciclo_id = ${cid}`;
  const qtdPerguntas = avaliacoes.reduce((m, a) => Math.max(m, a.notas.length), 0);

  const primeiro = linhas[0];
  const segundo = linhas[1];
  const ultimo = linhas[linhas.length - 1];
  const penultimo = linhas.length >= 2 ? linhas[linhas.length - 2] : null;

  const comparacoes: { titulo: string; a: Linha; b: Linha }[] = [];
  if (segundo) comparacoes.push({ titulo: "1º e 2º colocado", a: primeiro, b: segundo });
  if (penultimo && linhas.length >= 3) comparacoes.push({ titulo: "Penúltimo e último colocado", a: penultimo, b: ultimo });

  const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" }).replace(",", " às");
  const arquivo = `Notas em % - ${escolhida ? nomeCurto(escolhida.nome) : "geral"} - ${ciclo?.nome ?? "Circuito"}`;

  return (
    <div className="notas-pdf">
      {/* Mantém as cores das barras no PDF (por padrão o navegador tira as cores de fundo ao imprimir). */}
      <style>{`@media print { .notas-pdf, .notas-pdf * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>
      <CabecalhoAdmin titulo="Notas em %" subtitulo="Quanto cada exposição recebeu de Excelente, Bom, Regular, Ruim e Muito ruim, e a diferença entre os colocados." />

      <div className="diag-pdfs nao-imprimir" style={{ marginBottom: 14 }}>
        <BotaoPdf rotulo={escolhida ? "PDF desta exposição e da tabela" : "Gerar PDF"} arquivo={arquivo} />
      </div>

      {/* Cabeçalho que só aparece no PDF, com as logos e a data de geração */}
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
          <strong>Notas em % das exposições</strong>
          <span>{ciclo?.nome ?? ""} · gerado em {quando}</span>
        </div>
      </div>

      <section className="bloco">
        <h2 className="bloco-titulo"><Icone nome="grafico" tamanho={22} /> Gráfico: {tituloGrafico}</h2>
        <form className="diag-escolha nao-imprimir" method="get">
          {params.ciclo && <input type="hidden" name="ciclo" value={params.ciclo} />}
          <label htmlFor="exp">Ver</label>
          <select id="exp" name="exp" defaultValue={escolhida ? escolhida.exposicao_id : ""}>
            <option value="">Todas as exposições (geral)</option>
            {linhas.map((l) => <option key={l.exposicao_id} value={l.exposicao_id}>{l.posicao}º · {nomeCurto(l.nome)}</option>)}
          </select>
          <button className="botao secundario pequeno">Ver</button>
        </form>
        <p className="suave" style={{ margin: "0 0 10px" }}>
          {base.total === 0 ? "Sem notas." : `${n0(base.total)} notas no total (${escolhida ? `${escolhida.questionarios} ${escolhida.questionarios === 1 ? "avaliação" : "avaliações"}` : `${linhas.reduce((t, l) => t + l.questionarios, 0)} avaliações em ${linhas.length} exposições`}).`}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, margin: "0 0 14px" }}>
          {[
            { rotulo: "Presentes", valor: tot.presentes, nota: `de ${tot.participantes} expositores` },
            { rotulo: "Votantes", valor: tot.votantes, nota: "avaliaram" },
            { rotulo: "Representantes", valor: tot.representantes, nota: "no lugar do expositor" },
          ].map((c) => (
            <div key={c.rotulo} style={{ border: "1.5px solid var(--borda)", borderRadius: 10, padding: "8px 12px", textAlign: "center", background: "#f7faf4" }}>
              <div className="suave" style={{ fontWeight: 700 }}>{c.rotulo}</div>
              <div style={{ fontSize: "1.6rem", fontWeight: 800, lineHeight: 1.2 }}>{n0(c.valor)}</div>
              <div className="suave" style={{ fontSize: "0.8rem" }}>{c.nota}</div>
            </div>
          ))}
        </div>
        <div role="img" aria-label="Notas em porcentagem" style={{ display: "flex", height: 34, borderRadius: 10, overflow: "hidden", border: "1.5px solid var(--borda)", marginBottom: 14 }}>
          {NOTAS_ORDEM.map((nt) => {
            const v = pct(qtd(base, nt), base.total);
            return v > 0 ? (
              <div key={nt} title={`${ROTULO_NOTA[nt]}: ${fmtPct(v)}`} style={{ width: `${v}%`, background: COR_NOTA[nt], color: nt === 3 ? "#333" : "#fff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: "0.85rem", minWidth: 0 }}>
                {v >= 6 ? `${Math.round(v)}%` : ""}
              </div>
            ) : null;
          })}
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          {NOTAS_ORDEM.map((nt) => {
            const v = pct(qtd(base, nt), base.total);
            return (
              <div key={nt} style={{ display: "grid", gridTemplateColumns: "110px 1fr 70px", alignItems: "center", gap: 10 }}>
                <span style={{ fontWeight: 700 }}>{ROTULO_NOTA[nt]}</span>
                <div style={{ background: "#eef3ea", borderRadius: 8, height: 22, overflow: "hidden" }}>
                  <div style={{ width: `${v}%`, height: "100%", background: COR_NOTA[nt], borderRadius: 8 }} />
                </div>
                <strong style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtPct(v)}</strong>
              </div>
            );
          })}
        </div>
      </section>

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

      {escolhida && (
        <section className="bloco">
          <h2 className="bloco-titulo"><Icone nome="usuarios" tamanho={22} /> Avaliações recebidas por {nomeCurto(escolhida.nome)}</h2>
          <p className="suave" style={{ marginTop: 0 }}>Cada linha é uma avaliação recebida. Quem avaliou não é identificado.</p>
          {avaliacoes.length === 0 ? (
            <p className="suave">Nenhuma avaliação recebida ainda.</p>
          ) : (
            <div className="tabela">
              <table className="tabela-simples diag-tabela">
                <thead>
                  <tr>
                    <th>#</th>
                    {Array.from({ length: qtdPerguntas }, (_, i) => <th key={i} className="num">P{i + 1}</th>)}
                    <th className="num">Média</th>
                  </tr>
                </thead>
                <tbody>
                  {avaliacoes.map((a, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      {Array.from({ length: qtdPerguntas }, (_, k) => <td key={k} className="num">{a.notas[k] ?? "—"}</td>)}
                      <td className="num"><strong>{a.media === null ? "—" : formatarMedia(a.media)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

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
    </div>
  );
}
