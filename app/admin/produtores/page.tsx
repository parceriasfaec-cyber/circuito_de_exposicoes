import Link from "next/link";
import { redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import ChipsExposicoes from "@/components/ChipsExposicoes";
import Icone from "@/components/Icone";
import FormConfirmar from "@/app/admin/FormConfirmar";
import { excluirProdutor } from "@/app/admin/cadastros-actions";
import { cicloEscolhido } from "@/lib/ciclo";
import { sql } from "@/lib/db";
import { ehAdmin, ehEquipe } from "@/lib/sessao";
import { formatarTelefone } from "@/lib/credenciamento";
import { campoDaBusca, CAMPOS_BUSCA, casaBusca, documentoCompleto, normalizar } from "@/lib/texto";

export const dynamic = "force-dynamic";

type Linha = { id: string; codigo: string; nome: string; empresa: string | null; telefone: string | null; municipio: string; atividade: string | null; tipo_documento: string | null; documento: string | null; exposicoes: string[] | null; avaliou: number };
const POR_PAGINA = 25;

export default async function Produtores({ searchParams }: { searchParams: Promise<{ q?: string; pagina?: string; ok?: string; excluido?: string; ciclo?: string; total?: string; exp?: string; campo?: string }> }) {
  if (!(await ehEquipe())) redirect("/admin");
  const admin = await ehAdmin();
  const params = await searchParams;
  const busca = (params.q ?? "").trim();
  const { ciclo, ciclos } = await cicloEscolhido(params.ciclo);
  const cid = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";

  const todos = await sql()<Linha[]>`
    select (select count(*)::int from avaliacoes av where av.produtor_id = p.id) avaliou, p.id, p.codigo, p.nome, p.empresa, p.telefone, p.municipio, p.atividade, p.tipo_documento, p.documento,
           array_remove(array_agg(regexp_replace(e.nome, '^Exposição (Agropecuária )?(de|do|da) ', '') order by e.data_inicio), null) exposicoes
    from produtores p
    left join participacoes pa on pa.produtor_id = p.id
    left join exposicoes e on e.id = pa.exposicao_id and e.ciclo_id = ${cid}
    group by p.id order by p.nome, p.municipio`;
  const nomesExposicoes = (await sql()<{ nome: string }[]>`
    select regexp_replace(nome, '^Exposição (Agropecuária )?(de|do|da) ', '') nome
    from exposicoes where ciclo_id = ${cid} order by data_inicio, nome`).map((e) => e.nome);

  const q = normalizar(busca);
  const campo = campoDaBusca(params.campo);
  const achados = q ? todos.filter((l) => casaBusca(campo, busca, l, `${l.atividade ?? ""} ${(l.exposicoes ?? []).join(" ")}`)) : todos;
  const totalDe = (l: Linha) => l.exposicoes?.length ?? 0;
  // Filtro por exposição: quantos produtores (da busca) participaram de cada uma.
  const porExposicao = new Map<string, number>();
  for (const l of achados) for (const e of l.exposicoes ?? []) porExposicao.set(e, (porExposicao.get(e) ?? 0) + 1);
  const expEscolhida = params.exp && nomesExposicoes.includes(params.exp) ? params.exp : null;
  const naExposicao = expEscolhida ? achados.filter((l) => l.exposicoes?.includes(expEscolhida)) : achados;
  // Filtro pelo total de exposições: um botão para cada total que existe, com quantos produtores têm esse total.
  const porTotal = new Map<number, number>();
  for (const l of naExposicao) porTotal.set(totalDe(l), (porTotal.get(totalDe(l)) ?? 0) + 1);
  const totais = [...porTotal.keys()].sort((a, b) => a - b);
  const totalEscolhido = params.total !== undefined && /^\d+$/.test(params.total) ? Number(params.total) : null;
  const filtrados = totalEscolhido === null ? naExposicao : naExposicao.filter((l) => totalDe(l) === totalEscolhido);
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const pagina = Math.min(Math.max(1, Number(params.pagina) || 1), paginas);
  const visiveis = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const url = (n: number, total: number | null = totalEscolhido, exp: string | null = expEscolhida) =>
    `/admin/produtores?${new URLSearchParams({ ...(busca ? { q: busca } : {}), ...(campo !== "todos" ? { campo } : {}), ...(params.ciclo ? { ciclo: params.ciclo } : {}), ...(exp ? { exp } : {}), ...(total !== null ? { total: String(total) } : {}), ...(n > 1 ? { pagina: String(n) } : {}) })}`;

  const maiorTotal = Math.max(1, ...totais.map((t) => porTotal.get(t) ?? 0));
  return (
    <>
      <CabecalhoAdmin titulo="Expositores" subtitulo="Os expositores são os mesmos de um ano para o outro. Em cada ciclo, marque as exposições em que cada um esteve." ciclos={ciclos} ciclo={ciclo} />

      {params.ok && <div className="ok">Expositor salvo.</div>}
      {params.excluido && <div className="ok">Expositor excluído.</div>}

      <details className="prod-filtros-caixa" open={expEscolhida !== null || totalEscolhido !== null}>
        <summary>Filtros{expEscolhida !== null || totalEscolhido !== null ? " (ativos)" : ""}</summary>
      <nav className="filtros prod-filtro" aria-label="Filtrar por exposição">
        <span className="prod-filtro-rotulo"><Icone nome="local" tamanho={18} /> Total de Participantes por Exposição:</span>
        <Link href={url(1, null, null)} className={`filtro${expEscolhida === null ? " ativo" : ""}`}>Todas <span className="filtro-num">{achados.length}</span></Link>
        {nomesExposicoes.map((e) => (
          <Link key={e} href={url(1, null, e)} className={`filtro${expEscolhida === e ? " ativo" : ""}`} title={`Expositores que participaram de ${e}`}>
            {e} <span className="filtro-num">{porExposicao.get(e) ?? 0}</span>
          </Link>
        ))}
      </nav>

      <nav className="filtros prod-filtro prod-filtro-colunas" aria-label="Filtrar pelo total de exposições">
        <span className="prod-filtro-rotulo"><Icone nome="trofeu" tamanho={18} /> Participantes por Nº de Exposições:</span>
        <Link href={url(1, null)} className={`filtro filtro-col${totalEscolhido === null ? " ativo" : ""}`}>
          <span className="filtro-col-num">{naExposicao.length}</span>
          <span className="filtro-col-barra" style={{ height: 44 }} />
          <span className="filtro-col-rot">Todos</span>
        </Link>
        {totais.map((t) => (
          <Link key={t} href={url(1, t)} className={`filtro filtro-col${totalEscolhido === t ? " ativo" : ""}`} title={`Expositores com ${t} ${t === 1 ? "exposição" : "exposições"}`}>
            <span className="filtro-col-num">{porTotal.get(t)}</span>
            <span className="filtro-col-barra" style={{ height: Math.max(3, Math.round(((porTotal.get(t) ?? 0) / maiorTotal) * 44)) }} />
            <span className="filtro-col-rot">{t === 0 ? "Nenhuma" : t}</span>
          </Link>
        ))}
      </nav>

      </details>

      <div className="prod-quadro">
        <div className="prod-topo">
          <h2 className="prod-titulo"><Icone nome="usuarios" tamanho={28} /> Expositores Cadastrados</h2>
          <form className="prod-busca" action="/admin/produtores">
            {params.ciclo && <input type="hidden" name="ciclo" value={params.ciclo} />}
            {totalEscolhido !== null && <input type="hidden" name="total" value={totalEscolhido} />}
            {expEscolhida && <input type="hidden" name="exp" value={expEscolhida} />}
            {campo !== "todos" && <input type="hidden" name="campo" value={campo} />}
            <Icone nome="busca" tamanho={20} />
            <input key={busca} type="text" name="q" defaultValue={busca} placeholder="Pesquisar expositor ou exposição..." aria-label="Pesquisar por expositor ou exposição" />
            {busca && <Link href={`/admin/produtores${params.ciclo ? `?ciclo=${params.ciclo}` : ""}`} className="prod-limpar" title="Limpar busca">×</Link>}
          </form>
          <div className="campos-busca" role="group" aria-label="Buscar em">
            {CAMPOS_BUSCA.map((c) => (
              <Link key={c.id} href={`/admin/produtores?${new URLSearchParams({ ...(busca ? { q: busca } : {}), ...(c.id !== "todos" ? { campo: c.id } : {}), ...(params.ciclo ? { ciclo: params.ciclo } : {}), ...(expEscolhida ? { exp: expEscolhida } : {}), ...(totalEscolhido !== null ? { total: String(totalEscolhido) } : {}) })}`} className={`campo-busca${campo === c.id ? " ativo" : ""}`} aria-current={campo === c.id}>{c.rotulo}</Link>
            ))}
          </div>
          <a
            href={`/admin/produtores/excel?${new URLSearchParams({ ciclo: cid, ...(busca ? { q: busca } : {}), ...(expEscolhida ? { exp: expEscolhida } : {}), ...(totalEscolhido !== null ? { total: String(totalEscolhido) } : {}) })}`}
            className="botao secundario com-icone" download
            title={busca || expEscolhida || totalEscolhido !== null ? "Baixa só os expositores do filtro escolhido" : "Baixa todos os expositores"}
          ><Icone nome="documento" tamanho={18} /> Excel</a>
          <Link href={`/admin/produtores/novo?ciclo=${cid}`} className="botao com-icone"><span className="prod-mais">+</span> Novo Expositor</Link>
        </div>
        <table className="tabela-org prod-tabela">
          <thead>
            <tr>
              <th>Expositor</th>
              <th>ID</th>
              <th><span className="prod-th"><Icone nome="capelo" tamanho={22} /> Exposições</span></th>
              <th className="direita"><span className="prod-th"><Icone nome="engrenagem" tamanho={20} /> Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {visiveis.length === 0 && (
              <tr><td colSpan={4} className="suave" style={{ textAlign: "center", padding: 24 }}>Nenhum expositor encontrado.</td></tr>
            )}
            {visiveis.map((l) => {
              const exps = l.exposicoes ?? [];
              return (
                <tr key={l.id}>
                  <td className="c-produtor">
                    <div className="prod-pessoa">
                      <span className="prod-avatar" aria-hidden="true"><Icone nome="usuarioCheio" tamanho={16} /></span>
                      <div>
                        <div className="nome">{l.nome}</div>
                        <div className="doc">{documentoCompleto(l.tipo_documento, l.documento)}</div>
                        {l.telefone && (
                          <div className="doc" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <Icone nome="telefone" tamanho={14} />
                            <a href={`tel:${l.telefone}`}><strong>{formatarTelefone(l.telefone)}</strong></a>
                            <a href={`https://wa.me/55${l.telefone}`} target="_blank" rel="noreferrer">WhatsApp</a>
                          </div>
                        )}
                        {l.municipio !== "Não informado" && <div className="doc prod-mun" style={{ display: "flex", alignItems: "center", gap: 4 }}><Icone nome="local" tamanho={14} /> {l.municipio}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="c-id"><span className="prod-id">{l.codigo}</span></td>
                  <td className="c-exposicoes">
                    {exps.length > 0 ? (
                      <ChipsExposicoes exposicoes={exps} />
                    ) : <span className="suave">nenhuma neste ciclo</span>}
                  </td>
                  <td className="c-acoes">
                    <div className="prod-acoes">
                      {admin && (
                      <Link href={`/admin/avaliacoes/${l.id}?ciclo=${cid}`} className="botao-detalhes so-icone verde" title="Ver avaliação" aria-label={`Ver avaliação de ${l.nome}`}><Icone nome="olho" tamanho={15} /></Link>
                      )}
                      <Link href={`/admin/produtores/${l.id}?ciclo=${cid}`} className="botao-detalhes so-icone" title="Editar" aria-label={`Editar ${l.nome}`}><Icone nome="lapis" tamanho={15} /></Link>
                      {admin && (
                        <>
                      {l.avaliou > 0 ? (
                        <span className="botao-detalhes so-icone desativado" title="Não pode excluir: já enviou avaliação" aria-label="Exclusão indisponível"><Icone nome="lixeira" tamanho={15} /></span>
                      ) : (
                        <FormConfirmar action={excluirProdutor} mensagem={`Excluir o expositor ${l.nome}?`}>
                          <input type="hidden" name="id" value={l.id} />
                          <button className="botao-detalhes so-icone perigo" title="Excluir" aria-label={`Excluir ${l.nome}`}><Icone nome="lixeira" tamanho={15} /></button>
                        </FormConfirmar>
                      )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="rodape-tabela">
          <span className="total">{filtrados.length === 0 ? "Nenhum registro" : `Mostrando ${(pagina - 1) * POR_PAGINA + 1} a ${Math.min(pagina * POR_PAGINA, filtrados.length)} de ${filtrados.length} registros`}</span>
          <nav className="paginas" aria-label="Páginas">
            {pagina > 1 ? <Link href={url(pagina - 1)} aria-label="Página anterior"><Icone nome="esquerda" tamanho={14} /></Link> : <span className="desligado"><Icone nome="esquerda" tamanho={14} /></span>}
            {Array.from({ length: paginas }, (_, i) => i + 1).map((n) =>
              n === pagina ? <span key={n} className="atual">{n}</span> : <Link key={n} href={url(n)}>{n}</Link>,
            )}
            {pagina < paginas ? <Link href={url(pagina + 1)} aria-label="Próxima página"><Icone nome="direita" tamanho={14} /></Link> : <span className="desligado"><Icone nome="direita" tamanho={14} /></span>}
          </nav>
        </div>
      </div>
    </>
  );
}
