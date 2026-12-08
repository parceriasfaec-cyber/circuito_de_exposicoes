import Link from "next/link";
import { redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import { cicloEscolhido } from "@/lib/ciclo";
import { anoCredenciamento } from "@/lib/credenciamento";
import { sql, tentar } from "@/lib/db";
import { ehEquipe } from "@/lib/sessao";
import BotaoPdf from "../diagnostico/BotaoPdf";
import Icone from "@/components/Icone";
import SeletorExposicao from "./SeletorExposicao";

export const dynamic = "force-dynamic";

type Expo = { id: string; nome: string; municipio: string; data: string | null; data_fim: string | null; responsavel: string | null };
type Linha = {
  exposicao_id: string; codigo: string; nome: string; empresa: string | null; municipio: string;
  presente: boolean; hora: string | null; representante_nome: string | null; avaliou: boolean; votou: boolean;
};

function Etiqueta({ sim, hora }: { sim: boolean; hora?: string | null }) {
  return (
    <span className={`rel-pill ${sim ? "sim" : "nao"}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="currentColor" />
        {sim ? <path d="m7 12.5 3.5 3.5L17 9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /> : <path d="m8.5 8.5 7 7m0-7-7 7" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />}
      </svg>
      {sim ? "Sim" : "Não"}
      {sim && hora ? <small>{hora}</small> : null}
    </span>
  );
}

const pct = (n: number, t: number) => (t ? `${Math.round((n / t) * 100)}%` : "0%");

/** Relatório para imprimir: por exposição, quem participa, quem está presente e quem já avaliou. */
export default async function Relatorios({ searchParams }: { searchParams: Promise<{ ciclo?: string; expo?: string; visao?: string }> }) {
  if (!(await ehEquipe())) redirect("/admin");
  const params = await searchParams;
  const { ciclo, ciclos } = await cicloEscolhido(params.ciclo);
  const cid = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";
  const ano = await anoCredenciamento();

  const expos = await tentar(() => sql()<Expo[]>`
    select e.id, e.nome, e.municipio, to_char(e.data_inicio::date, 'DD/MM/YYYY') data, to_char(e.data_fim::date, 'DD/MM/YYYY') data_fim, e.responsavel
    from exposicoes e where e.ciclo_id = ${cid} order by e.data_inicio, e.nome`);

  const consulta = (comRepresentante: boolean) => tentar(() => sql()<Linha[]>`
    select e.id exposicao_id, p.codigo, p.nome, p.empresa, p.municipio,
           (pr.produtor_id is not null) presente,
           to_char(pr.marcado_em at time zone 'America/Fortaleza', 'DD/MM HH24:MI') hora,
           ${comRepresentante ? sql()`pr.representante_nome` : sql()`null::text`} representante_nome,
           exists (select 1 from avaliacoes a where a.produtor_id = p.id and a.exposicao_id = e.id) avaliou,
           exists (select 1 from votos_cidades v where v.produtor_id = p.id and v.ano = ${ano}) votou
    from exposicoes e
    join participacoes pa on pa.exposicao_id = e.id
    join produtores p on p.id = pa.produtor_id
    left join presencas pr on pr.produtor_id = p.id and pr.ciclo_id = e.ciclo_id
    where e.ciclo_id = ${cid}
    order by p.nome`, 15000);
  let linhas: Linha[];
  try { linhas = await consulta(true); } catch { linhas = await consulta(false); }

  const escolhida = params.expo ? expos.find((e) => e.id === params.expo) : null;
  const mostrar = escolhida ? [escolhida] : expos;
  const porExpositor = params.visao === "expositores";
  // Todos os expositores do ano, cada um com as exposições em que participou
  const nomeExpo = new Map(expos.map((e) => [e.id, e]));
  const expositores = new Map<string, { codigo: string; nome: string; empresa: string | null; municipio: string; exposicoes: string[] }>();
  for (const l of linhas) {
    const x = expositores.get(l.codigo) ?? { codigo: l.codigo, nome: l.nome, empresa: l.empresa, municipio: l.municipio, exposicoes: [] };
    const e = nomeExpo.get(l.exposicao_id);
    if (e) x.exposicoes.push(e.nome);
    expositores.set(l.codigo, x);
  }
  const listaExpositores = [...expositores.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const qsVisao = (visao?: string) => {
    const sp = new URLSearchParams();
    if (ciclo) sp.set("ciclo", ciclo.id);
    if (visao) sp.set("visao", visao);
    const s = sp.toString();
    return `/admin/relatorios${s ? `?${s}` : ""}`;
  };
  const qs = (expo?: string) => {
    const sp = new URLSearchParams();
    if (ciclo) sp.set("ciclo", ciclo.id);
    if (expo) sp.set("expo", expo);
    const s = sp.toString();
    return `/admin/relatorios${s ? `?${s}` : ""}`;
  };
  const qsExcel = () => {
    const sp = new URLSearchParams();
    if (ciclo) sp.set("ciclo", ciclo.id);
    if (porExpositor) sp.set("visao", "expositores");
    else if (escolhida) sp.set("expo", escolhida.id);
    return `/admin/relatorios/excel?${sp.toString()}`;
  };
  const gerado = new Date().toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" }).replace(",", " às");

  return (
    <>
      <CabecalhoAdmin
        titulo="Relatórios"
        subtitulo="Por exposição: quem participa, quem está presente e quem já avaliou. Escolha uma etapa ou todas e toque em imprimir."
        ciclos={ciclos}
        ciclo={ciclo}
      />

      {/* Tudo numa linha só: o que ver, qual exposição e imprimir */}
      <div className="rel-barra nao-imprimir" style={{ alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div className="campos-busca" role="group" aria-label="O que mostrar" style={{ margin: 0 }}>
          <Link href={qsVisao()} className={`campo-busca${!porExpositor ? " ativo" : ""}`} aria-current={!porExpositor}>Por exposição</Link>
          <Link href={qsVisao("expositores")} className={`campo-busca${porExpositor ? " ativo" : ""}`} aria-current={porExpositor}>Todos os expositores</Link>
        </div>
        {!porExpositor && (
          <SeletorExposicao
            opcoes={[
              { href: qs(), rotulo: "Todas as exposições", detalhe: `${expos.length} exposições`, ativo: !escolhida },
              ...expos.map((e) => ({ href: qs(e.id), rotulo: e.nome, detalhe: e.data ?? undefined, ativo: escolhida?.id === e.id })),
            ]}
          />
        )}
        <span style={{ flex: 1 }} />
        <a
          href={qsExcel()}
          className="botao secundario com-icone pequeno nao-imprimir" download
          title={porExpositor ? "Baixa a lista de todos os expositores em Excel" : escolhida ? `Baixa o relatório de ${escolhida.nome} em Excel` : "Baixa o resumo e uma aba para cada exposição"}
        ><Icone nome="documento" tamanho={18} /> {porExpositor ? "Excel de todos os expositores" : escolhida ? "Excel desta exposição" : "Excel (uma aba por exposição)"}</a>
        <BotaoPdf arquivo={porExpositor ? "Relatorio todos os expositores" : `Relatorio ${escolhida ? escolhida.nome : "todas as exposicoes"}`} rotulo="Imprimir / salvar PDF" />
      </div>
      <p className="suave nao-imprimir" style={{ margin: "0 0 14px" }}>
        {porExpositor
          ? "Lista de todos os expositores do ano, cada um com as exposições em que participou."
          : "Para cada exposição: quem participa, quem está presente e quem já avaliou. Escolha uma exposição ou veja todas."}
      </p>

      {porExpositor && (
        <section className="rel-secao">
          <h2 className="rel-titulo">Todos os expositores <small>{listaExpositores.length} expositores · {ciclo?.nome} · gerado em {gerado}</small></h2>
          <div className="rel-resumo">
            <div><Icone nome="usuarios" tamanho={40} /><p><b>{listaExpositores.length}</b><span>expositores no total</span></p></div>
            {expos.map((e) => (
              <div key={e.id}><Icone nome="calendario" tamanho={40} /><p><b>{linhas.filter((l) => l.exposicao_id === e.id).length}</b><span>{e.nome}</span></p></div>
            ))}
          </div>
          <div className="rel-quadro">
            <table className="rel-tabela">
              <thead><tr><th>ID</th><th>Expositor</th><th className="centro">Qtd.</th><th>Exposições em que participou</th></tr></thead>
              <tbody>
                {listaExpositores.map((x) => (
                  <tr key={x.codigo}>
                    <td>{x.codigo}</td>
                    <td>{x.nome}{x.empresa && <small> · {x.empresa}</small>}</td>
                    <td className="centro">{x.exposicoes.length}</td>
                    <td>{x.exposicoes.join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!porExpositor && mostrar.length === 0 && <p className="suave">Nenhuma exposição neste ano.</p>}

      {!porExpositor && mostrar.map((e, i) => {
        const lista = linhas.filter((l) => l.exposicao_id === e.id);
        const presentes = lista.filter((l) => l.presente).length;
        const avaliaram = lista.filter((l) => l.avaliou).length;
        const votaram = lista.filter((l) => l.votou).length;
        const presentesSem = lista.filter((l) => l.presente && !l.avaliou).length;
        return (
          <section key={e.id} className={`rel-secao${i > 0 ? " rel-nova-pagina" : ""}`}>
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
                <strong>Relatório de participação</strong>
                <span>{ciclo?.nome} · gerado em {gerado}</span>
              </div>
            </div>

            <h2 className="rel-titulo">{e.nome} <small>{e.data ? `${e.data}${e.data_fim && e.data_fim !== e.data ? ` a ${e.data_fim}` : ""}` : ""}</small></h2>
            {e.responsavel && <p className="rel-resp">Responsável: <b>{e.responsavel}</b></p>}
            <div className="rel-resumo">
              <div><Icone nome="usuarios" tamanho={40} /><p><b>{lista.length}</b><span>participantes</span></p></div>
              <div><Icone nome="calendario" tamanho={40} /><p><b>{presentes}</b><span>presentes ({pct(presentes, lista.length)})</span></p></div>
              <div><Icone nome="apresentacao" tamanho={40} /><p><b>{avaliaram}</b><span>avaliaram as exposições ({pct(avaliaram, lista.length)})</span></p></div>
              <div><Icone nome="check" tamanho={40} /><p><b>{votaram}</b><span>votaram nos municípios ({pct(votaram, lista.length)})</span></p></div>
              <div><Icone nome="estrela" tamanho={40} /><p><b>{presentesSem}</b><span>presentes que não avaliaram</span></p></div>
            </div>

            {lista.length === 0 ? (
              <p className="suave">Nenhum participante cadastrado nesta exposição.</p>
            ) : (
              <div className="rel-quadro">
              <table className="rel-tabela">
                <thead>
                  <tr><th>ID</th><th>Expositor</th><th className="centro">Presente</th><th className="centro">Avaliou exposições</th><th className="centro">Votou nos municípios</th></tr>
                </thead>
                <tbody>
                  {lista.map((l) => (
                    <tr key={l.codigo}>
                      <td>{l.codigo}</td>
                      <td>
                        {l.nome}
                        {l.empresa && <small> · {l.empresa}</small>}
                        {l.representante_nome && <small className="rel-repr">Representante: {l.representante_nome}</small>}
                      </td>
                      <td className="centro"><Etiqueta sim={l.presente} hora={l.hora} /></td>
                      <td className="centro"><Etiqueta sim={l.avaliou} /></td>
                      <td className="centro"><Etiqueta sim={l.votou} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
