import Link from "next/link";
import { redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import { anoCredenciamento } from "@/lib/credenciamento";
import Icone from "@/components/Icone";
import { emojiEspecie, ESPECIES, nomeProprio } from "@/lib/credExpositores";
import { TIPOS_PIX } from "@/lib/dadosBancarios";
import { sql } from "@/lib/db";
import { ehAdmin, ehCoordenador } from "@/lib/sessao";
import { mascararDocumento, normalizar } from "@/lib/texto";
import BuscaAoDigitar from "./BuscaAoDigitar";
import BotaoPdfCredenciados from "./BotaoPdfCredenciados";
import { sair } from "@/app/admin/actions";
import FormConfirmar from "@/app/admin/FormConfirmar";
import { temVinculo } from "@/lib/vinculoExpositor";
import { excluirCredenciado } from "./excluir";
import TabelaPaginada from "./TabelaPaginada";
import "./credenciados.css";

export const dynamic = "force-dynamic";

/** Nome que aparece no ícone quando o coordenador adiciona a tela ao celular. */
export async function generateMetadata() {
  return (await ehCoordenador()) ? { title: "Cadastro de Expositores", appleWebApp: { title: "Cadastro" } } : {};
}

type Linha = {
  id: string; nome: string; cidade: string; estado: string; fazenda: string | null; telefone: string; email: string;
  endereco: string; cep: string; rebanho: string | null; banco: string | null; agencia: string | null; conta: string | null;
  pix_tipo: string | null; pix_chave: string | null; terceiro_nome: string | null; terceiro_parentesco: string | null;
  tipo_documento: string; documento: string; enviado_em: string;
  vinculado: boolean; bovino: boolean; ovino: boolean; caprino: boolean; equino: boolean; animais: string;
};

const n0 = (v: number) => v.toLocaleString("pt-BR");
const cpfFmt = (d: string) => (d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : d);
const fone = (t: string) => (t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t.length === 10 ? `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}` : t);

/** Expositores que se credenciaram para o ano. O administrador vê tudo; o coordenador só consulta, sem dados bancários. */
export default async function ExpositoresCredenciados({ searchParams }: { searchParams: Promise<{ q?: string; ano?: string }> }) {
  const soVer = await ehCoordenador();
  if (!soVer && !(await ehAdmin())) redirect("/admin");
  const params = await searchParams;
  const ano = /^\d{4}$/.test(params.ano ?? "") ? Number(params.ano) : await anoCredenciamento();
  const q = normalizar(params.q ?? "");

  const todos = await sql()<Linha[]>`
    select c.id, x.nome, x.cidade, x.estado, x.fazenda, x.telefone, x.email, x.tipo_documento, x.documento,
           x.endereco, x.cep, x.rebanho, c.banco, c.agencia, c.conta, c.pix_tipo, c.pix_chave,
           c.conta_terceiro_nome terceiro_nome, c.conta_terceiro_parentesco terceiro_parentesco,
           to_char(c.enviado_em at time zone 'America/Fortaleza', 'DD/MM/YYYY HH24:MI') enviado_em,
           ${temVinculo()} vinculado,
           exists (select 1 from expositores_previsao a where a.credenciamento_id = c.id and a.especie = 'BOVINO') bovino,
           exists (select 1 from expositores_previsao a where a.credenciamento_id = c.id and a.especie = 'OVINO') ovino,
           exists (select 1 from expositores_previsao a where a.credenciamento_id = c.id and a.especie = 'CAPRINO') caprino,
           exists (select 1 from expositores_previsao a where a.credenciamento_id = c.id and a.especie = 'EQUINO') equino,
           coalesce((select string_agg(x.esp || ': ' || x.racas, ' · ' order by x.esp)
                     from (select initcap(lower(a.especie)) esp, string_agg(distinct a.raca, ', ' order by a.raca) racas
                           from expositores_previsao a where a.credenciamento_id = c.id group by a.especie) x), '') animais
    from expositores_credenciamento c join expositores_cadastro x on x.id = c.expositor_id
    where c.ano = ${ano}
    order by x.nome`;
  const racasPorEspecie = await sql()<{ especie: string; racas: number }[]>`
    select p.especie, count(distinct lower(p.raca))::int racas
    from expositores_previsao p join expositores_credenciamento c on c.id = p.credenciamento_id
    where c.ano = ${ano} group by p.especie`;
  const racas = Object.fromEntries(racasPorEspecie.map((x) => [x.especie, x.racas])) as Record<string, number | undefined>;
  const linhas = q ? todos.filter((l) => normalizar(`${l.nome} ${l.cidade} ${l.fazenda ?? ""}`).includes(q)) : todos;
  const soma = (k: "bovino" | "ovino" | "caprino" | "equino") => todos.filter((l) => l[k]).length;
  const totais = { BOVINO: soma("bovino"), OVINO: soma("ovino"), CAPRINO: soma("caprino"), EQUINO: soma("equino") };

  return (
    <>
      {soVer && (
        <div className="cx-logos">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marcas/logo-circuito-oficial.png" alt="Circuito Cearense de Exposição" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marcas/sistema-cor.png" alt="Sistema FAEC, SENAR Ceará e Sindicato Rural" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marcas/sde-ceara.png" alt="Governo do Estado do Ceará, Secretaria do Desenvolvimento Econômico" />
        </div>
      )}
      {soVer && (
        <div className="cx-topo-coord">
          <p className="cx-ola">Olá, Coordenador!</p>
          <form action={sair}><button type="submit" className="cx-sair"><Icone nome="sair" tamanho={18} /> Sair</button></form>
        </div>
      )}
      <CabecalhoAdmin titulo={soVer ? `Cadastros dos Expositores ${ano}` : `Credenciamento dos expositores ${ano}`} subtitulo={soVer ? "Quem já se cadastrou no ano, com as espécies e raças que vai expor." : "Quem já se credenciou no ano, com as espécies e raças que vai expor. Toque em Ver para abrir os dados completos."} />

      <div className="cx-cartoes">
        <div className="cx-cartao cx-verde">
          <span className="cx-icone cx-check"><Icone nome="check" tamanho={26} /></span>
          <div><strong className="cx-titulo">{soVer ? "Cadastrados" : "Credenciados"}</strong><span className="cx-num">{n0(todos.length)}</span></div>
        </div>
        {ESPECIES.map((e) => (
          <div key={e.id} className={`cx-cartao cx-${e.id.toLowerCase()}`}>
            <span className="cx-icone" aria-hidden="true">{emojiEspecie(e.id)}</span>
            <div><strong className="cx-titulo">{e.rotulo}</strong><span className="cx-num">{n0(racas[e.id] ?? 0)}</span><small>{(racas[e.id] ?? 0) === 1 ? "raça" : "raças"} · {n0(totais[e.id])} {totais[e.id] === 1 ? "expositor" : "expositores"}</small></div>
          </div>
        ))}
      </div>

      <form method="get" className="cx-busca">
        {params.ano && <input type="hidden" name="ano" value={params.ano} />}
        <BuscaAoDigitar inicial={params.q ?? ""} />
        <a className="cx-botao-claro" href={`/admin/expositores-credenciados/excel?ano=${ano}${params.q ? `&q=${encodeURIComponent(params.q)}` : ""}`}><Icone nome="documento" tamanho={18} /> Excel</a>
        <BotaoPdfCredenciados
          titulo={soVer ? "Cadastros dos Expositores" : undefined}
          ano={ano}
          filtros={params.q ? `Busca: ${params.q}` : soVer ? "Todos os cadastrados" : "Todos os credenciados"}
          linhas={linhas.map((l) => ({
            id: l.id, nome: nomeProprio(l.nome), cpf: cpfFmt(l.documento), cidade: `${l.cidade}/${l.estado}`, contato: fone(l.telefone), email: l.email,
            endereco: l.endereco, cep: l.cep.length === 8 ? `${l.cep.slice(0, 5)}-${l.cep.slice(5)}` : l.cep, fazenda: l.fazenda ?? "", rebanho: l.rebanho ?? "",
            banco: l.banco ? `${l.banco} · Ag. ${l.agencia ?? ""} · Conta ${l.conta ?? ""}` : "",
            pix: l.pix_tipo === "NENHUMA" ? "Não possui chave PIX" : l.pix_chave ? `PIX (${TIPOS_PIX.find((t) => t.id === l.pix_tipo)?.rotulo ?? l.pix_tipo}): ${l.pix_chave}` : "",
            titular: l.terceiro_nome ? `Conta de terceiro: ${l.terceiro_nome} (${l.terceiro_parentesco ?? ""})` : "Conta do titular",
            animais: l.animais, enviado_em: l.enviado_em,
          }))}
        />
      </form>

      {linhas.length === 0 ? (
        <div className="cartao"><p style={{ margin: 0 }}>{todos.length === 0 ? soVer ? "Ninguém se cadastrou ainda." : "Ninguém se credenciou ainda." : "Nada encontrado para essa busca."}</p></div>
      ) : (
        <TabelaPaginada
          classe={soVer ? "cx-cartoes-celular" : ""}
          key={`${ano}-${q}`}
          cabecalho={
              <tr>
                <th><Icone nome="usuario" tamanho={18} /> Expositor</th><th><Icone nome="local" tamanho={18} /> Cidade</th><th><Icone nome="telefone" tamanho={18} /> Contato</th>
                <th><span aria-hidden="true">🐾</span> Espécies e raças</th>
                <th><Icone nome="escudo" tamanho={18} /> Dados bancários</th><th><Icone nome="lapis" tamanho={18} /> Ações</th>
              </tr>
          }
          linhas={linhas.map((l) => (
                <tr key={l.id}>
                  <td><strong>{nomeProprio(l.nome)}</strong>{l.fazenda ? <div className="suave">{l.fazenda}</div> : null}<div className="suave">{soVer ? `CPF: ${cpfFmt(l.documento)}` : mascararDocumento(l.tipo_documento, l.documento)}</div><div className="suave cx-ic cx-enviado"><Icone nome="relogio" tamanho={11} />Enviado em {l.enviado_em}</div></td>
                  <td><span className="cx-ic"><Icone nome="local" tamanho={16} />{l.cidade}/{l.estado}</span></td>
                  <td><span className="cx-ic"><Icone nome="telefone" tamanho={16} />{fone(l.telefone)}</span><div className="suave cx-email cx-ic"><Icone nome="email" tamanho={14} />{l.email}</div></td>
                  <td>{l.animais ? l.animais.split(" · ").map((g) => {
                    const [esp, racas] = g.split(": ");
                    const id = ESPECIES.find((e) => e.rotulo === esp)?.id ?? "";
                    return <div key={g} className="cx-ic"><span aria-hidden="true">{emojiEspecie(id)}</span><span><strong>{esp}:</strong> {racas}</span></div>;
                  }) : "—"}</td>
                  <td>{l.banco ? (
                    <>
                      <strong>{l.banco}</strong>
                      <div className="suave">Ag. {l.agencia} · Conta {l.conta}</div>
                      <div className="suave">{l.pix_tipo === "NENHUMA" || !l.pix_tipo ? "Sem chave PIX" : `PIX: ${TIPOS_PIX.find((t) => t.id === l.pix_tipo)?.rotulo ?? l.pix_tipo}`}{soVer && l.pix_chave && l.pix_tipo !== "NENHUMA" ? ` · ${l.pix_chave}` : ""}</div>
                      {soVer && l.terceiro_nome ? <div className="suave">Titular: {l.terceiro_nome} ({l.terceiro_parentesco})</div> : null}
                    </>
                  ) : "—"}</td>
                  <td className="cx-acoes">
                    <Link href={`/admin/expositores-credenciados/${l.id}${params.ano ? `?ano=${params.ano}` : ""}`} className="cx-icone-btn" title="Ver dados" aria-label="Ver dados"><Icone nome="olho" tamanho={18} /></Link>
                    {!soVer && (<>
                    <Link href={`/admin/expositores-credenciados/${l.id}/editar${params.ano ? `?ano=${params.ano}` : ""}`} className="cx-icone-btn" title="Editar dados" aria-label="Editar dados"><Icone nome="lapis" tamanho={18} /></Link>
                    {l.vinculado ? (
                      <button type="button" className="cx-icone-btn cx-excluir" disabled title="Não pode excluir: já tem presença, avaliação ou voto" aria-label="Não pode excluir"><Icone nome="lixeira" tamanho={18} /></button>
                    ) : (
                      <FormConfirmar action={excluirCredenciado} mensagem={`Excluir o credenciamento de ${nomeProprio(l.nome)}? Não dá para desfazer.`}>
                        <input type="hidden" name="id" value={l.id} />
                        <button className="cx-icone-btn cx-excluir" title="Excluir" aria-label="Excluir"><Icone nome="lixeira" tamanho={18} /></button>
                      </FormConfirmar>
                    )}
                    </>)}
                  </td>
                </tr>
              ))}
        />
      )}
    </>
  );
}
