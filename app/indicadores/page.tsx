import AtualizarSozinho from "@/components/AtualizarSozinho";
import Icone from "@/components/Icone";
import { cicloEscolhido } from "@/lib/ciclo";
import { anoCredenciamento, formatarTelefone } from "@/lib/credenciamento";
import { ehAdmin, ehGestor } from "@/lib/sessao";
import { formatarData } from "@/lib/texto";
import { cacheCurto, lerVotacaoCache, sql, tentar } from "@/lib/db";
import { formatarMedia } from "@/lib/escala";
import { dadosRankingCidades } from "@/lib/rankingCidades";
import { nomeCurto } from "@/lib/texto";
import ChipsMunicipios, { type DetalheMunicipio } from "./ChipsMunicipios";
import Compartilhar from "./Compartilhar";
import MapaCircuito, { type EtapaMapa } from "./MapaCircuito";
import { MAPA_CEARA } from "@/lib/mapaCeara";
import "./indicadores.css";

export const dynamic = "force-dynamic";

type Etapa = { exposicao_id: string; posicao: number; nome: string; questionarios: number; media_produtor: number | null };

type LinhaMapa = { id: string; nome: string; municipio: string; data_inicio: Date; data_fim: Date; posicao: number | null; media: number | null; avaliacoes: number; participantes: number };
const dm = (d: Date) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const iso = (d: Date) => new Date(d).toISOString().slice(0, 10);

const pts = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const votosTxt = (n: number) => `${n} ${n === 1 ? "voto" : "votos"}`;

/* eslint-disable @next/next/no-img-element */
const OndaVerde = () => (
  <svg className="ind-onda" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="ondaA" x1="0" x2="1"><stop offset="0" stopColor="#e3f3d6" /><stop offset="1" stopColor="#b9e08f" /></linearGradient>
      <linearGradient id="ondaB" x1="0" x2="1"><stop offset="0" stopColor="#f0f9e8" /><stop offset="1" stopColor="#a6d97a" /></linearGradient>
    </defs>
    <path d="M0 34 C70 8 140 8 210 30 C280 52 340 44 400 14 L400 60 L0 60 Z" fill="url(#ondaA)" />
    <path d="M0 46 C80 24 150 30 220 44 C290 58 350 52 400 34 L400 60 L0 60 Z" fill="url(#ondaB)" opacity="0.9" />
  </svg>
);

const Prancheta = () => <img className="ind-ilus" src="/marcas/ilus-prancheta.png" alt="" aria-hidden="true" />;
const Pavilhao = () => <img className="ind-ilus ind-ilus-larga" src="/marcas/ilus-pavilhao.png" alt="" aria-hidden="true" />;
const MapaFundo = () => (
  <svg className="ind-ilus ind-ilus-mapa" viewBox="0 0 1000 1154" aria-hidden="true"><path d={MAPA_CEARA.estado} fill="#dcefd0" stroke="#c9e2b8" strokeWidth="8" strokeLinejoin="round" /></svg>
);

/** Painel de indicadores para o celular: página aberta, somente totais (sem nomes de participantes). */
export default async function Indicadores() {
  const ano = await anoCredenciamento();
  const votacao = await lerVotacaoCache();
  const { ciclo } = await cicloEscolhido(undefined);
  const cid = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";

  const [cidades, etapas, linhasMapa, [{ produtores }], [municipios], listaMunic, [{ avaliaram }]] = await Promise.all([
    dadosRankingCidades(ano, votacao),
    cacheCurto(`ind-etapas:${cid}`, 8000, () => tentar(() => sql()<Etapa[]>`
      select exposicao_id, posicao::int, nome, questionarios::int, media_produtor::float
      from v_ranking where ciclo_id = ${cid} order by posicao, nome`)),
    cacheCurto(`ind-mapa:${cid}`, 8000, () => tentar(() => sql()<LinhaMapa[]>`
      select e.id, e.nome, e.municipio, e.data_inicio, e.data_fim, r.posicao::int posicao, r.media_produtor::float media,
             coalesce(r.questionarios, 0)::int avaliacoes,
             (select count(*)::int from participacoes p where p.exposicao_id = e.id) participantes
      from exposicoes e left join v_ranking r on r.exposicao_id = e.id and r.ciclo_id = e.ciclo_id
      where e.ciclo_id = ${cid} order by e.data_inicio, e.nome`)),
    // Expositores distintos que participam de alguma etapa do circuito (cada um conta uma vez só).
    cacheCurto(`ind-prod:${cid}`, 8000, () => tentar(() => sql()<{ produtores: number }[]>`
      select count(distinct pa.produtor_id)::int produtores
      from participacoes pa join exposicoes e on e.id = pa.exposicao_id where e.ciclo_id = ${cid}`)),
    // Municípios credenciados para o próximo circuito e quantos já fizeram a apresentação.
    cacheCurto(`ind-munic:${ano}`, 8000, () => tentar(() => sql()<{ credenciados: number; apresentaram: number }[]>`
      select count(*)::int credenciados, (count(*) filter (where apresentou))::int apresentaram
      from credenciamentos where ano = ${ano}`)),
    // Nomes dos municípios credenciados (ordem alfabética).
    cacheCurto(`ind-nomes-munic:${ano}`, 8000, () => tentar(() => sql()<{ nome: string }[]>`
      select m.nome from credenciamentos c join municipios m on m.codigo = c.municipio_codigo
      where c.ano = ${ano} order by m.nome`)),
    // Expositores distintos que já avaliaram alguma etapa do circuito.
    cacheCurto(`ind-avaliaram:${cid}`, 8000, () => tentar(() => sql()<{ avaliaram: number }[]>`
      select count(distinct a.produtor_id)::int avaliaram
      from avaliacoes a join exposicoes e on e.id = a.exposicao_id where e.ciclo_id = ${cid}`)),
  ]);

  // Organizador logado: os chips dos municípios abrem os dados do credenciamento (contato do responsável).
  // Para o público (página aberta) esses dados nem saem do servidor.
  let detalhes: DetalheMunicipio[] | null = null;
  if ((await ehAdmin()) || (await ehGestor())) {
    const linhas = await tentar(() => sql()<{ nome: string; instituicao: string; responsavel: string; funcao: string; telefone: string | null; email: string; p1i: Date; p1f: Date; p2i: Date; p2f: Date; criado_em: Date; apresentou: boolean }[]>`
      select m.nome, c.instituicao, c.responsavel, c.funcao, c.telefone, c.email,
             c.periodo1_inicio p1i, c.periodo1_fim p1f, c.periodo2_inicio p2i, c.periodo2_fim p2f, c.criado_em, c.apresentou
      from credenciamentos c join municipios m on m.codigo = c.municipio_codigo
      where c.ano = ${ano} order by m.nome`);
    const per = (i: Date, f: Date) => `${formatarData(i)} a ${formatarData(f)}`;
    detalhes = linhas.map((l) => ({
      nome: l.nome, instituicao: l.instituicao, responsavel: l.responsavel, funcao: l.funcao,
      telefone: l.telefone ? formatarTelefone(l.telefone) : "", telefoneDigitos: l.telefone, email: l.email,
      periodo1: per(l.p1i, l.p1f), periodo2: per(l.p2i, l.p2f),
      enviado: l.criado_em.toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "short" }),
      apresentou: l.apresentou,
    }));
  }

  // Etapa "atual": a que está acontecendo hoje; se nenhuma, a última que já terminou.
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Fortaleza" });
  const emCurso = linhasMapa.findIndex((l) => iso(l.data_inicio) <= hoje && hoje <= iso(l.data_fim));
  const ultima = linhasMapa.reduce((a, l, i) => (iso(l.data_fim) < hoje ? i : a), -1);
  const iAtual = emCurso >= 0 ? emCurso : ultima;
  const mapa: EtapaMapa[] = linhasMapa.map((l, i) => ({
    id: l.id, nome: nomeCurto(l.nome), municipio: l.municipio,
    periodo: iso(l.data_inicio) === iso(l.data_fim) ? dm(l.data_inicio) : `${dm(l.data_inicio)} a ${dm(l.data_fim)}`,
    posicao: l.media === null ? null : l.posicao, media: l.media === null ? null : formatarMedia(l.media),
    avaliacoes: l.avaliacoes, participantes: l.participantes, atual: i === iAtual,
  }));

  // Notas de cada etapa: quanto foi Excelente (5), Bom (4), Regular (3), Ruim (2) e Muito ruim (1)
  const notasLinhas = await cacheCurto(`ind-notas:${cid}`, 8000, () => tentar(() => sql()<{ exposicao_id: string; nota: number; n: number }[]>`
    select rp.exposicao_id, rp.nota::int nota, count(*)::int n
    from respostas rp join exposicoes e on e.id = rp.exposicao_id
    where e.ciclo_id = ${cid} group by rp.exposicao_id, rp.nota`));
  const notasPorEtapa = new Map<string, Record<number, number>>();
  for (const l of notasLinhas) {
    const m = notasPorEtapa.get(l.exposicao_id) ?? {};
    m[l.nota] = l.n;
    notasPorEtapa.set(l.exposicao_id, m);
  }
  const NOTAS = [
    { nota: 5, rotulo: "Excelente", cor: "#2e8b3e" },
    { nota: 4, rotulo: "Bom", cor: "#8cc063" },
    { nota: 3, rotulo: "Regular", cor: "#e6c229" },
    { nota: 2, rotulo: "Ruim", cor: "#e8832a" },
    { nota: 1, rotulo: "Muito ruim", cor: "#c0392b" },
  ];
  const itemEtapa = (e: (typeof etapas)[number], sub: string) => {
    const m = notasPorEtapa.get(e.exposicao_id);
    const total = m ? Object.values(m).reduce((a, b) => a + b, 0) : 0;
    const topo = (
      <>
        <div className="ind-linha"><strong>{nomeCurto(e.nome)} {inscritos(e.exposicao_id)}</strong><span>{formatarMedia(e.media_produtor)}</span></div>
        <small className="ind-sub">{sub}</small>
      </>
    );
    if (!m || total === 0) return <div className="ind-item">{topo}</div>;
    const pct = (n: number) => Math.round((n / total) * 1000) / 10;
    const fmt = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
    return (
      <details className="ind-item ind-notas-det">
        <summary>{topo}</summary>
        <div className="ind-notas">
          <div className="ind-notas-barra" role="img" aria-label="Distribuição das notas">
            {NOTAS.map((x) => (m[x.nota] ?? 0) > 0 && <span key={x.nota} style={{ width: `${pct(m[x.nota])}%`, background: x.cor }} />)}
          </div>
          <ul className="ind-notas-leg">
            {NOTAS.map((x) => (m[x.nota] ?? 0) > 0 && <li key={x.nota}><i style={{ background: x.cor }} />{x.rotulo} <b>{fmt(pct(m[x.nota]))}</b></li>)}
          </ul>
        </div>
      </details>
    );
  };

  const { ranking, vagas, votantes, totalVotos, elegiveis, presentes } = cidades;
  const pct = elegiveis > 0 ? Math.min(100, (votantes / elegiveis) * 100) : 0;
  const nVagas = Math.min(3, Math.max(1, vagas ?? 2));
  const podio = ranking.filter((r) => r.votos > 0).slice(0, nVagas);
  const maxVotos = Math.max(1, ...podio.map((r) => r.votos));
  const avaliadas = etapas.filter((e) => e.media_produtor !== null).slice(0, 3);
  const partPorEtapa = new Map(linhasMapa.map((l) => [l.id, l.participantes]));
  const inscritos = (id: string) => <span className="ind-insc"><Icone nome="usuarios" tamanho={13} /><b>{partPorEtapa.get(id) ?? 0}</b> {(partPorEtapa.get(id) ?? 0) === 1 ? "expositor" : "expositores"}</span>;
  const totalAval = etapas.reduce((s, e) => s + e.questionarios, 0);
  const anoCircuito = ciclo?.ano ?? ano - 1; // ano do circuito em andamento (o "ano" acima é o do próximo circuito)
  const horaAgora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });
  // Próxima etapa: a que ainda não começou (a mais próxima); mostra quantos dias faltam.
  const proxima = linhasMapa.find((l) => iso(l.data_inicio) > hoje);
  const diasFaltam = proxima ? Math.round((Date.parse(iso(proxima.data_inicio)) - Date.parse(hoje)) / 86400000) : 0;
  // Linha de corte: diferença entre o último classificado e o primeiro fora.
  const ultimoClass = podio[podio.length - 1];
  const primeiroFora = ranking.find((r) => !podio.includes(r));
  const dif = ultimoClass && primeiroFora ? ultimoClass.votos - primeiroFora.votos : null;
  const medalha = ["ouro", "prata", "bronze"];

  return (
    <div className="ind">
      <AtualizarSozinho segundos={20} />
      {/* Logo e selo dentro da foto, no meio, no espaço de céu entre a cabra e o boi. */}
      <header className="ind-capa">
        <div className="ind-marca">
          <h1>
            <img src="/marcas/logo-circuito-oficial.png" alt="Circuito Cearense de Exposição" width={951} height={578} />
            <span>{anoCircuito}</span>
          </h1>
          <span className="ind-selo">Painel ao vivo</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ind-sde" src="/marcas/sde-ceara.png" alt="Governo do Estado do Ceará, Secretaria do Desenvolvimento Econômico" width={1684} height={648} />
        </div>
      </header>

      <main className="ind-corpo">
        <section className="ind-kpis ind-kpis-2 ind-kpis-m ind-kpis-top" aria-label="Participantes das etapas e municípios credenciados">
          <div className="ind-kpi"><span className="ind-ic"><Icone nome="usuarios" tamanho={20} /></span><strong>{produtores}</strong><small>Participantes das etapas</small><OndaVerde /></div>
          <details className="ind-kpi ind-kpi-det">
            <summary>
              <MapaFundo />
              <span className="ind-ic"><Icone nome="local" tamanho={20} /></span>
              <strong>{municipios?.credenciados ?? 0}</strong>
              <small>Total de municípios credenciados</small>
              {listaMunic.length > 0 && <em className="ind-ver">Ver quais são</em>}
            </summary>
            {listaMunic.length > 0 && <ChipsMunicipios nomes={listaMunic.map((m) => m.nome)} detalhes={detalhes} />}
          </details>
          <div className="ind-kpi"><span className="ind-ic"><Icone nome="estrela" tamanho={20} /></span><strong>{presentes}</strong><small>Expositores presentes no evento</small><Pavilhao /></div>
          <div className="ind-kpi"><span className="ind-ic"><Icone nome="checkCirculo" tamanho={20} /></span><strong>{avaliaram}</strong><small>Expositores que avaliaram as etapas</small><Prancheta /></div>
        </section>
        {proxima && (
          <section className="ind-prox">
            <div className="ind-prox-dias"><strong>{diasFaltam}</strong><small>{diasFaltam === 1 ? "dia" : "dias"}</small></div>
            <div className="ind-prox-txt">
              <small>Próxima etapa</small>
              <strong>{nomeCurto(proxima.nome)}</strong>
              <span>{proxima.municipio} · {iso(proxima.data_inicio) === iso(proxima.data_fim) ? dm(proxima.data_inicio) : `${dm(proxima.data_inicio)} a ${dm(proxima.data_fim)}`}</span>
            </div>
          </section>
        )}

        <div className="ind-bloco">
          <span className="ind-bloco-ic ouro"><Icone nome="trofeu" tamanho={38} /></span>
          <div><small>Circuito {anoCircuito}</small><h2>Avaliação das etapas</h2></div>
        </div>
        <section className="ind-kpis ind-kpis-aval" style={{ gridTemplateColumns: "1fr" }} aria-label="Indicadores da avaliação das etapas">
          <div className="ind-kpi"><span className="ind-ic"><Icone nome="checkCirculo" tamanho={20} /></span><small>Avaliações enviadas</small><strong>{totalAval}</strong>
            <Prancheta /></div>
        </section>
        <section className="ind-card">
          <h2><span className="ind-ic p"><Icone nome="trofeu" tamanho={16} /></span>Etapas mais bem avaliadas</h2>
          {avaliadas.length === 0 && <p className="ind-vazio">Aguardando avaliações.</p>}
          <ol className="ind-lista">
            {avaliadas.map((e, i) => (
              <li key={e.exposicao_id}>
                <span className={`ind-medalha ${medalha[i]}`}>{e.posicao}º</span>
                {itemEtapa(e, `${e.questionarios} ${e.questionarios === 1 ? "avaliação" : "avaliações"}`)}
              </li>
            ))}
          </ol>
          {etapas.length > avaliadas.length && (
            <details className="ind-mais">
              <summary>Ver demais etapas ({etapas.length - avaliadas.length})</summary>
              <ol className="ind-lista">
                {etapas.filter((e) => !avaliadas.includes(e)).map((e) => (
                  <li key={e.exposicao_id}>
                    <span className="ind-medalha">{e.media_produtor === null ? "–" : `${e.posicao}º`}</span>
                    {itemEtapa(e, e.media_produtor === null ? "Aguardando avaliações" : `${e.questionarios} ${e.questionarios === 1 ? "avaliação" : "avaliações"}`)}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </section>

        <section className="ind-card ind-card-mapa">
          <h2><span className="ind-ic p"><Icone nome="local" tamanho={16} /></span>Mapa das etapas</h2>
          <MapaCircuito etapas={mapa} />
          <p className="ind-dica">Toque num marcador para ver os dados da etapa. Use dois dedos para aproximar.</p>
        </section>

        <div className="ind-bloco ind-bloco-2">
          <span className="ind-bloco-ic"><Icone nome="trofeu" tamanho={22} /></span>
          <div><small>Circuito {ano}</small><h2>Votação dos municípios</h2></div>
        </div>
        <div className={`ind-status ind-status-disc ${votacao.cidades_aberta ? "aberta" : "fechada"}`}>
          <i aria-hidden="true" />
          <strong>{votacao.cidades_aberta ? "Votação dos municípios aberta" : "Votação dos municípios encerrada"}</strong>
          <span className="ind-hora"><Icone nome="relogio" tamanho={16} />Atualizado às {horaAgora}</span>
        </div>
        <section className="ind-kpis ind-kpis-2 ind-kpis-m" aria-label="Indicadores da votação dos municípios">
          <div className="ind-kpi"><span className="ind-ic"><Icone nome="checkCirculo" tamanho={20} /></span><strong>{votantes}</strong><small>Já votaram</small></div>
          <div className="ind-kpi"><span className="ind-ic"><Icone nome="trofeu" tamanho={20} /></span><strong>{totalVotos}</strong><small>Votos registrados</small></div>
        </section>
        <section className="ind-card">
          <h2><span className="ind-ic p"><Icone nome="checkCirculo" tamanho={16} /></span>Adesão à votação</h2>
          <div className="ind-meta"><strong>{pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</strong><span>{votantes} de {elegiveis} expositores aptos já votaram</span></div>
          <div className="ind-trilho"><div className="ind-preench" style={{ width: `${pct}%` }} /></div>
        </section>

        <section className="ind-card">
          <h2><span className="ind-ic p"><Icone nome="trofeu" tamanho={16} /></span>Municípios classificados</h2>
          {podio.length === 0 && <p className="ind-vazio">Ainda não há votos.</p>}
          <ol className="ind-lista">
            {podio.map((r, i) => (
              <li key={r.credenciamento_id}>
                <span className={`ind-medalha ${medalha[i]}`}>{r.posicao}º</span>
                <div className="ind-item">
                  <div className="ind-linha"><strong>{r.municipio}</strong><span>{votosTxt(r.votos)} <small>({pts(r.pontos)} pts)</small></span></div>
                  <div className={`ind-barra ${medalha[i]}`}><i style={{ width: `${(r.votos / maxVotos) * 100}%` }} /></div>
                </div>
              </li>
            ))}
          </ol>
          {podio.length > 0 && (
            <div className="ind-corte"><span>Linha de corte · Circuito {ano}</span></div>
          )}
          {dif !== null && ultimoClass && primeiroFora && (
            <p className="ind-corte-nota">
              {dif > 0
                ? <>{ultimoClass.municipio} está <b>{dif} {dif === 1 ? "voto" : "votos"}</b> à frente de {primeiroFora.municipio}, o primeiro fora da linha.</>
                : <>{ultimoClass.municipio} e {primeiroFora.municipio} estão <b>empatados em votos</b>; o desempate considera os pontos.</>}
            </p>
          )}
          {ranking.length > podio.length && (
            <details className="ind-mais">
              <summary>Ver demais municípios ({ranking.length - podio.length})</summary>
              <ol className="ind-lista" start={podio.length + 1}>
                {ranking.filter((r) => !podio.includes(r)).map((r) => (
                  <li key={r.credenciamento_id}>
                    <span className="ind-medalha">{r.posicao}º</span>
                    <div className="ind-item">
                      <div className="ind-linha"><strong>{r.municipio}</strong><span>{votosTxt(r.votos)} <small>({pts(r.pontos)} pts)</small></span></div>
                      <div className="ind-barra"><i style={{ width: `${(r.votos / maxVotos) * 100}%` }} /></div>
                    </div>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </section>

        <Compartilhar titulo={`Circuito Cearense de Exposição ${anoCircuito}`} />

        <footer className="ind-rodape">Sistema FAEC/SENAR · Atualiza automaticamente</footer>
      </main>
    </div>
  );
}
