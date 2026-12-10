import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import Icone from "@/components/Icone";
import { cicloEscolhido } from "@/lib/ciclo";
import { sql } from "@/lib/db";
import { ehAdmin, ehLeitura } from "@/lib/sessao";
import { formatarData, documentoCompleto } from "@/lib/texto";

export const dynamic = "force-dynamic";

type Exp = {
  id: string;
  nome: string;
  data_inicio: Date;
  data_fim: Date;
  pontos: number | null;
  enviada_em: Date | null;
  respostas: { ordem: number; texto: string; nota: number | null }[];
};

const classeNota = (n: number) => (n <= 2 ? "baixa" : n === 3 ? "media" : "");

export default async function DetalheProdutor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ciclo?: string }> }) {
  if (!(await ehLeitura())) redirect("/admin");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { ciclo, ciclos } = await cicloEscolhido((await searchParams).ciclo);
  const cid = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";

  const db = sql();
  const [p] = await db<{ nome: string; municipio: string; atividade: string | null; tipo_documento: string | null; documento: string | null }[]>`
    select nome, municipio, atividade, tipo_documento, documento from produtores where id = ${id}`;
  if (!p) notFound();

  const exposicoes = await db<Exp[]>`
    select e.id, e.nome, e.data_inicio, e.data_fim, round(a.media * 10)::int pontos, a.enviada_em,
           coalesce((
             select json_agg(json_build_object('ordem', q.ordem, 'texto', q.texto, 'nota', r.nota) order by q.ordem)
             from perguntas q
             left join respostas r on r.pergunta_id = q.id and r.produtor_id = pa.produtor_id and r.exposicao_id = e.id
             where q.exposicao_id = e.id
           ), '[]') respostas
    from participacoes pa
    join exposicoes e on e.id = pa.exposicao_id and e.ciclo_id = ${cid}
    left join avaliacoes a on a.produtor_id = pa.produtor_id and a.exposicao_id = pa.exposicao_id
    where pa.produtor_id = ${id}
    order by e.data_inicio`;

  const avaliou = exposicoes.some((e) => e.pontos !== null);
  const enviada = exposicoes.find((e) => e.enviada_em)?.enviada_em ?? null;

  return (
    <>
      <CabecalhoAdmin titulo={p.nome} subtitulo="Detalhes da avaliação do expositor." ciclos={ciclos} ciclo={ciclo} />

      <div className="barra">
        <Link href={`/admin/presenca?ciclo=${cid}`} className="acao-link"><Icone nome="voltar" tamanho={18} /> Voltar para Presença e avaliação</Link>
      </div>

      <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <div className="kpi">
          <span className="kpi-icone"><Icone nome="usuario" tamanho={28} /></span>
          <div className="kpi-corpo">
            <div className="kpi-rotulo">Expositor</div>
            <div className="kpi-valor menor">{p.nome}</div>
            <div className="kpi-nota">{documentoCompleto(p.tipo_documento, p.documento)}{p.atividade ? ` · ${p.atividade}` : ""}</div>
          </div>
        </div>
        <div className="kpi">
          <span className="kpi-icone claro"><Icone nome="local" tamanho={28} /></span>
          <div className="kpi-corpo">
            <div className="kpi-rotulo">Município</div>
            <div className="kpi-valor menor">{p.municipio}</div>
          </div>
        </div>
        <div className={`kpi${avaliou ? " destaque" : ""}`}>
          <span className="kpi-icone"><Icone nome={avaliou ? "checkCirculo" : "alerta"} tamanho={28} /></span>
          <div className="kpi-corpo">
            <div className="kpi-rotulo">Situação</div>
            <div className={`kpi-valor menor ${avaliou ? "status-aberta" : "status-fechada"}`}>{avaliou ? "Concluído" : "Não avaliou"}</div>
            <div className="kpi-nota">
              {avaliou && enviada
                ? `Enviada em ${enviada.toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" })}`
                : `${exposicoes.length} ${exposicoes.length === 1 ? "exposição" : "exposições"} para avaliar`}
            </div>
          </div>
        </div>
      </div>

      {exposicoes.map((e) => (
        <section key={e.id} className="bloco">
          <h2 className="bloco-titulo">
            <Icone nome="trofeu" tamanho={22} /> {e.nome}
            <span style={{ marginLeft: "auto", fontWeight: 700, fontSize: "0.95rem" }}>
              {e.pontos !== null ? `${e.pontos} de 50 pontos` : "Pendente"}
            </span>
          </h2>
          <p className="suave" style={{ margin: "0 0 8px" }}>{formatarData(e.data_inicio)} a {formatarData(e.data_fim)}</p>
          <div className="tabela">
            <table className="tabela-simples notas-tabela">
              <thead>
                <tr><th style={{ width: 40 }}>#</th><th>Pergunta</th><th style={{ width: 90, textAlign: "center" }}>Nota</th></tr>
              </thead>
              <tbody>
                {e.respostas.map((r) => (
                  <tr key={r.ordem}>
                    <td>{r.ordem}</td>
                    <td>{r.texto}</td>
                    <td className="nota">
                      {r.nota !== null ? <span className={`nota-pill ${classeNota(r.nota)}`}>{r.nota}</span> : <span className="suave">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}
