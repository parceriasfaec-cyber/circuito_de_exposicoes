import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __sql: ReturnType<typeof postgres> | undefined;
}

function criar() {
  const url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (!url) throw new Error("DATABASE_URL (ou SUPABASE_DB_URL) não configurada");
  return postgres(url, {
    prepare: false, // necessário no pooler de transação do Supabase
    max: 2, // cada servidor da Vercel usa poucas conexões: o pooler do Supabase atende muitos servidores ao mesmo tempo
    idle_timeout: 10, // devolve ao pooler a conexão ociosa logo, em vez de segurá-la
    max_lifetime: 300, // renova conexões velhas (evita ficar com uma pendurada)
    connect_timeout: 5,
    connection: { search_path: "exposicao_cearense" },
  });
}

/** Erros passageiros de conexão/tempo (pooler do Supabase): vale repetir a consulta uma vez. */
const PASSAGEIROS = new Set(["57014", "53300", "08000", "08001", "08003", "08006", "57P01", "CONNECT_TIMEOUT", "CONNECTION_CLOSED", "CONNECTION_ENDED", "CONNECTION_DESTROYED", "ECONNRESET", "ETIMEDOUT", "TEMPO_APP"]);

const _curto = new Map<string, { t: number; p: Promise<unknown> }>();

/**
 * Telas ao vivo (ranking, telão) são abertas em muitas abas ao mesmo tempo: em vez de cada aba consultar o banco, uma só
 * consulta vale por `ttlMs` para todas as que chegarem nesse servidor. Se a consulta falhar, não fica guardada.
 */
const _ultimo = new Map<string, unknown>();
export function cacheCurto<T>(chave: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const h = _curto.get(chave);
  if (h && Date.now() - h.t < ttlMs) return h.p as Promise<T>;
  // Se a consulta falhar e já houve uma boa antes, devolve a última boa (a tela do telão não cai).
  const p = fn().then(
    (v) => { _ultimo.set(chave, v); return v; },
    (e) => { if (_ultimo.has(chave)) { console.error("usando ultimo resultado bom de", chave); return _ultimo.get(chave) as T; } throw e; },
  );
  _curto.set(chave, { t: Date.now(), p });
  p.catch(() => { if (_curto.get(chave)?.p === p) _curto.delete(chave); });
  return p;
}

/** Abandona as conexões atuais (podem estar mortas depois de a função da Vercel ficar congelada); a próxima consulta abre novas. */
function descartarConexoes() {
  const velho = globalThis.__sql;
  globalThis.__sql = undefined;
  if (velho) velho.end({ timeout: 5 }).catch(() => {}); // espera até 5 s as consultas em andamento (não derruba as que estão boas)
}

export async function tentar<T>(fn: () => Promise<T>, limiteMs = 4000): Promise<T> {
  const uma = () =>
    new Promise<T>((ok, erro) => {
      // Uma consulta normal leva milissegundos; se passar do limite (4 s por padrão) a conexão travou (quase sempre é conexão velha, de servidor congelado): desiste e tenta de novo em outra.
      const relogio = setTimeout(() => erro(Object.assign(new Error("consulta parada"), { code: "TEMPO_APP" })), limiteMs);
      fn().then(
        (v) => { clearTimeout(relogio); ok(v); },
        (e) => { clearTimeout(relogio); erro(e); },
      );
    });
  try {
    return await uma();
  } catch (e) {
    const cod = String((e as { code?: unknown })?.code ?? "");
    if (!PASSAGEIROS.has(cod)) throw e;
    console.error("consulta falhou (" + cod + "), tentando de novo com conexões novas");
    descartarConexoes();
    await new Promise((r) => setTimeout(r, 250));
    return await uma();
  }
}

export function sql() {
  if (!globalThis.__sql) globalThis.__sql = criar();
  return globalThis.__sql;
}

export type Votacao = {
  /** Alguma das duas está aberta (avaliação das exposições ou votação das cidades). */
  aberta: boolean;
  exposicoes_aberta: boolean;
  cidades_aberta: boolean;
  /** Mesmo código para as duas; só muda quando muda a data. */
  codigo_do_dia: string | null;
  /** Última vez que alguma das duas foi liberada (o código do dia vale para essa data). */
  aberta_em: Date | null;
  /** Quando cada uma começou (a última vez que passou de fechada para aberta). */
  exposicoes_aberta_em: Date | null;
  cidades_aberta_em: Date | null;
  /** Programado no Painel: a avaliação das exposições abre / fecha sozinha nestes horários. */
  exposicoes_abrir_em: Date | null;
  exposicoes_fechar_em: Date | null;
  exposicoes_fechada_em: Date | null;
  cidades_fechada_em: Date | null;
  /** Na votação das cidades: todos os produtores ou só quem avaliou alguma exposição do ciclo ativo. */
  cidades_quem: "todos" | "avaliaram";
  /** Avaliação das exposições só para quem teve a presença marcada no evento (ciclo ativo). */
  exposicoes_so_presentes: boolean;
  /** Votação das cidades só para quem teve a presença marcada (soma com cidades_quem). */
  cidades_so_presentes: boolean;
};

export async function lerVotacao(): Promise<Votacao> {
  // Abre ou fecha a avaliação se chegou um horário programado no Painel.
  // Só chama a função (que faz UPDATE na linha única da votação) quando há horário vencido; um SELECT simples nunca
  // espera trava de linha. Se mesmo assim falhar (ex.: tempo esgotado), a página abre com o estado atual.
  try {
    const [d] = await sql()<{ n: number }[]>`
      select count(*)::int n from exposicao_cearense.votacao
      where id = 1 and ((exposicoes_fechar_em is not null and now() >= exposicoes_fechar_em)
                     or (exposicoes_abrir_em is not null and now() >= exposicoes_abrir_em))`;
    if (d?.n) await sql()`select exposicao_cearense.aplicar_horarios()`;
  } catch (e) {
    console.error("aplicar_horarios falhou (seguindo com o estado atual):", e);
  }
  const [v] = await tentar(() => sql()<Votacao[]>`
    select (exposicoes_aberta or cidades_aberta) aberta, exposicoes_aberta, cidades_aberta, codigo_do_dia, aberta_em,
           exposicoes_aberta_em, cidades_aberta_em, exposicoes_abrir_em, exposicoes_fechar_em, exposicoes_fechada_em, cidades_fechada_em, cidades_quem, exposicoes_so_presentes, cidades_so_presentes
    from exposicao_cearense.votacao where id = 1`);
  return (
    v ?? {
      aberta: false, exposicoes_aberta: false, cidades_aberta: false, codigo_do_dia: null, aberta_em: null,
      exposicoes_aberta_em: null, cidades_aberta_em: null, exposicoes_abrir_em: null, exposicoes_fechar_em: null, exposicoes_fechada_em: null, cidades_fechada_em: null, cidades_quem: "todos", exposicoes_so_presentes: false, cidades_so_presentes: false,
    }
  );
}

/** O expositor teve a presença marcada no evento do ciclo ativo? */
export async function estaPresente(produtorId: string): Promise<boolean> {
  const [{ n }] = await sql()<{ n: number }[]>`
    select count(*)::int n from exposicao_cearense.presencas pr
    join exposicao_cearense.ciclos c on c.id = pr.ciclo_id and c.ativo
    where pr.produtor_id = ${produtorId}`;
  return n > 0;
}

/**
 * Quem está presente precisa preencher os dados de pagamento antes de avaliar e votar.
 * Devolve o ID (código) do expositor se faltam os dados; null se não precisa ou já preencheu.
 */
export async function codigoSeFaltaPagamento(produtorId: string): Promise<string | null> {
  if (!(await estaPresente(produtorId))) return null;
  type Linha = { codigo: string; ok: boolean; exigir: boolean | null };
  let p: Linha | undefined;
  try {
    // Uma consulta só: já traz também a chave "exigir dados bancários" do Painel de Votação.
    [p] = await sql()<Linha[]>`
      select codigo, (banco is not null and agencia is not null and conta is not null) ok,
             (select exigir_dados_pagamento from exposicao_cearense.votacao where id = 1) exigir
      from exposicao_cearense.produtores where id = ${produtorId}`;
  } catch {
    // Se o SQL da chave ainda não foi rodado, segue como sempre: dados bancários obrigatórios.
    [p] = await sql()<Linha[]>`
      select codigo, (banco is not null and agencia is not null and conta is not null) ok, true as exigir
      from exposicao_cearense.produtores where id = ${produtorId}`;
  }
  if (p?.exigir === false) return null;
  return p && !p.ok ? p.codigo : null;
}

/** Pode avaliar as exposições? Sempre, a não ser que o painel exija presença e ela não esteja marcada. */
export async function podeAvaliarPorPresenca(produtorId: string, votacao: Votacao): Promise<boolean> {
  return !votacao.exposicoes_so_presentes || (await estaPresente(produtorId));
}

export const AVISO_AVALIACAO_FECHADA =
  "A avaliação está fechada. Só é possível avaliar quando a organização liberar e para quem está com a presença marcada no evento.";

/**
 * Regras da votação das cidades (podem valer juntas): só quem avaliou e/ou só quem está presente.
 * Devolve o motivo de não poder votar, ou null se pode.
 */
export async function motivoSemVotoCidades(produtorId: string, votacao: Votacao): Promise<string | null> {
  if (votacao.cidades_quem === "avaliaram" && !(await avaliouAlgumaExposicao(produtorId))) {
    if (!votacao.exposicoes_aberta) {
      return AVISO_AVALIACAO_FECHADA;
    }
    if (!(await podeAvaliarPorPresenca(produtorId, votacao))) {
      return "Para votar, é preciso avaliar uma exposição deste ano, e só avalia quem está com a presença marcada no evento. Procure a organização.";
    }
    return "Para votar, avalie primeiro as exposições deste ano. Depois volte para votar.";
  }
  if (votacao.cidades_so_presentes && !(await estaPresente(produtorId))) {
    return "Para votar, a sua presença precisa estar marcada no evento. Procure a organização.";
  }
  return null;
}

export const AVISO_SO_PRESENTES = "Para avaliar, a sua presença precisa estar marcada no evento. Procure a organização.";

/** O produtor fez a avaliação de pelo menos uma exposição do ciclo ativo? */
export async function avaliouAlgumaExposicao(produtorId: string): Promise<boolean> {
  const [{ n }] = await sql()<{ n: number }[]>`
    select count(*)::int n from exposicao_cearense.avaliacoes a
    join exposicao_cearense.exposicoes e on e.id = a.exposicao_id
    join exposicao_cearense.ciclos c on c.id = e.ciclo_id and c.ativo
    where a.produtor_id = ${produtorId}`;
  return n > 0;
}

/** Igual a lerVotacao, mas telas ao vivo (ranking, telão) compartilham o resultado por 3 s em vez de cada aba consultar o banco. */
export const lerVotacaoCache = () => cacheCurto("votacao", 3000, lerVotacao);

/** O que o produtor já fez: se votou nos municípios do ano e se concluiu a avaliação das exposições do ciclo ativo. */
export async function situacaoDoProdutor(produtorId: string, ano: number): Promise<{ votou: boolean; avaliou: boolean }> {
  const [r] = await sql()<{ votos: number; avaliadas: number; pendentes: number }[]>`
    select (select count(*)::int from votos_cidades where produtor_id = ${produtorId} and ano = ${ano}) votos,
           count(a.produtor_id)::int avaliadas,
           (count(*) filter (where a.produtor_id is null))::int pendentes
    from participacoes pa
    join exposicoes e on e.id = pa.exposicao_id
    join ciclos c on c.id = e.ciclo_id and c.ativo
    left join avaliacoes a on a.produtor_id = pa.produtor_id and a.exposicao_id = pa.exposicao_id
    where pa.produtor_id = ${produtorId}`;
  return { votou: r.votos > 0, avaliou: r.avaliadas > 0 && r.pendentes === 0 };
}

/** A organização exige os dados bancários na entrada? (Painel de Votação). Se a chave não existir no banco, exige. */
export async function exigirDadosPagamento(): Promise<boolean> {
  try {
    const [v] = await sql()<{ e: boolean }[]>`select exigir_dados_pagamento e from exposicao_cearense.votacao where id = 1`;
    return v?.e !== false;
  } catch {
    return true;
  }
}
