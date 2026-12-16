import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { lerVotacao, sql, tentar } from "./db";

const COOKIE_PRODUTOR = "produtor";
const COOKIE_ADMIN = "admin";
const COOKIE_GESTOR = "gestor";

export class FaltaSegredoError extends Error {
  constructor() {
    super("SESSION_SECRET não configurado no servidor (mínimo 16 caracteres)");
  }
}

/**
 * Segredo que assina os cookies. Usa SESSION_SECRET (ou SECRET_KEY) se existir; senão, é derivado da
 * conexão do banco, que também é secreta e só existe no servidor. Assim não é preciso configurar
 * uma variável a mais no Vercel. Null só quando nem o banco está configurado.
 */
function lerSegredo(): string | null {
  const s = process.env.SESSION_SECRET || process.env.SECRET_KEY;
  if (s && s.length >= 16) return s;
  const banco = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (banco) return createHash("sha256").update(`sessao-circuito|${banco}`).digest("base64url");
  return null;
}

export function segredoConfigurado() {
  return lerSegredo() !== null;
}

function assinar(valor: string) {
  const s = lerSegredo();
  if (!s) throw new FaltaSegredoError();
  const mac = createHmac("sha256", s).update(valor).digest("base64url");
  return `${valor}.${mac}`;
}

function verificar(token: string | undefined): string | null {
  // Sem segredo configurado nenhum cookie é válido (e a página não quebra).
  if (!token || !segredoConfigurado()) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const valor = token.slice(0, i);
  const esperado = Buffer.from(assinar(valor));
  const recebido = Buffer.from(token);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  return valor;
}

const base = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

/**
 * Sessão do produtor: vale enquanto o código do dia for o mesmo e alguma votação estiver aberta.
 * Assim, quem entrou para avaliar as exposições também pode votar nas cidades sem entrar de novo.
 */
export async function iniciarSessaoProdutor(produtorId: string, codigo: string) {
  (await cookies()).set(COOKIE_PRODUTOR, assinar(`${produtorId}|${codigo}`), { ...base, maxAge: 60 * 60 * 12 });
}

export async function lerSessaoProdutor(): Promise<{ produtorId: string; codigo: string } | null> {
  const v = verificar((await cookies()).get(COOKIE_PRODUTOR)?.value);
  if (!v) return null;
  const [produtorId, codigo] = v.split("|");
  return { produtorId, codigo };
}

/** Produtor logado, desde que alguma votação continue aberta com o mesmo código do dia do login. */
export async function produtorDaSessao() {
  const s = await lerSessaoProdutor();
  if (!s) return null;
  const v = await lerVotacao();
  if (!v.aberta || !v.codigo_do_dia || v.codigo_do_dia !== s.codigo) return null;
  return s;
}

export async function encerrarSessaoProdutor() {
  (await cookies()).delete(COOKIE_PRODUTOR);
}

export async function iniciarSessaoAdmin(adminId: string) {
  (await cookies()).set(COOKIE_ADMIN, assinar(`${adminId}|${Date.now()}`), { ...base, maxAge: 60 * 60 * 12 });
}

/** Administrador logado (e ainda ativo no banco), ou null. */
export async function adminLogado(): Promise<{ id: string; nome: string; usuario: string; perfil: string } | null> {
  const v = verificar((await cookies()).get(COOKIE_ADMIN)?.value);
  if (!v) return null;
  const [id, t] = v.split("|");
  if (Date.now() - Number(t) > 12 * 60 * 60 * 1000) return null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [a] = await tentar(() => sql()<{ id: string; nome: string; usuario: string; perfil: string }[]>`
    select id, nome, usuario, perfil from exposicao_cearense.administradores where id = ${id} and ativo`);
  return a ?? null;
}

/** Administrador com acesso total (perfil "admin"). O operador NÃO passa aqui. */
export async function ehAdmin() {
  return (await adminLogado())?.perfil === "admin";
}

/** Equipe que pode alterar dados: admin ou operador (Expositores, Presença e Relatórios). O gestor NÃO passa aqui. */
export async function ehEquipe() {
  const a = await adminLogado();
  return a?.perfil === "admin" || a?.perfil === "operador";
}

/** Coordenador: só vê a lista de credenciados, sem dados bancários e sem alterar nada. */
export async function ehCoordenador() {
  return (await adminLogado())?.perfil === "coordenador";
}

/** Só leitura: admin ou gestor logado. Use apenas em telas que mostram dados, sem alterar nem excluir nada. */
export async function ehLeitura() {
  const p = (await adminLogado())?.perfil;
  return p === "admin" || p === "gestor";
}

export async function sairAdmin() {
  (await cookies()).delete(COOKIE_ADMIN);
}

/** Gestor: só leitura dos contatos em /indicadores. Entra pelo link com a chave INDICADORES_CHAVE; vale 30 dias no aparelho. */
export async function iniciarSessaoGestor() {
  (await cookies()).set(COOKIE_GESTOR, assinar(`gestor|${Date.now()}`), { ...base, maxAge: 60 * 60 * 24 * 30 });
}

export async function ehGestor() {
  const v = verificar((await cookies()).get(COOKIE_GESTOR)?.value);
  if (!v || !v.startsWith("gestor|")) return false;
  return Date.now() - Number(v.split("|")[1]) < 30 * 24 * 60 * 60 * 1000;
}

export function chaveGestorValida(chave: string | null) {
  const certa = process.env.INDICADORES_CHAVE;
  if (!certa || certa.length < 8 || !chave) return false;
  const a = Buffer.from(chave);
  const b = Buffer.from(certa);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Segunda rodada da votação dos municípios: sessão própria (cookie à parte), para não mexer no login da votação normal.
 * Vale 3 horas e só é aceita enquanto a segunda rodada estiver aberta (isso é conferido na tela e no banco).
 */
const COOKIE_RODADA2 = "rodada2";

export async function iniciarSessaoRodada2(produtorId: string) {
  (await cookies()).set(COOKIE_RODADA2, assinar(`r2|${produtorId}|${Date.now()}`), { ...base, maxAge: 60 * 60 * 3 });
}

export async function produtorDaRodada2(): Promise<string | null> {
  const v = verificar((await cookies()).get(COOKIE_RODADA2)?.value);
  if (!v || !v.startsWith("r2|")) return null;
  const [, id, t] = v.split("|");
  if (!/^[0-9a-f-]{36}$/i.test(id) || Date.now() - Number(t) > 3 * 60 * 60 * 1000) return null;
  return id;
}

export async function encerrarSessaoRodada2() {
  (await cookies()).delete(COOKIE_RODADA2);
}
