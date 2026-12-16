import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import { nomeProprio, rotuloEspecie } from "@/lib/credExpositores";
import { sql } from "@/lib/db";
import { ehAdmin, ehCoordenador } from "@/lib/sessao";
import { TIPOS_PIX } from "@/lib/dadosBancarios";
import "../credenciados.css";

export const dynamic = "force-dynamic";

type Dados = {
  ano: number; nome: string; tipo_documento: string; documento: string; email: string; telefone: string; endereco: string; cep: string;
  cidade: string; estado: string; fazenda: string | null; rebanho: string | null;
  banco: string; agencia: string; conta: string; pix_tipo: string | null; pix_chave: string | null;
  conta_terceiro_nome: string | null; conta_terceiro_parentesco: string | null; enviado_em: string;
};
type Animal = { especie: string; raca: string; exposicao: string | null };

const doc = (tipo: string, d: string) =>
  tipo === "CPF" ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

/** Dados completos de um credenciado, com banco e PIX. Abre para o administrador e o coordenador (que só consulta). */
export default async function Credenciado({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ano?: string }> }) {
  const soVer = await ehCoordenador();
  if (!soVer && !(await ehAdmin())) redirect("/admin");
  const { id } = await params;
  const { ano } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [d] = await sql()<Dados[]>`
    select c.ano, x.nome, x.tipo_documento, x.documento, x.email, x.telefone, x.endereco, x.cep, x.cidade, x.estado, x.fazenda, x.rebanho,
           c.banco, c.agencia, c.conta, c.pix_tipo, c.pix_chave, c.conta_terceiro_nome, c.conta_terceiro_parentesco,
           to_char(c.enviado_em at time zone 'America/Fortaleza', 'DD/MM/YYYY HH24:MI') enviado_em
    from expositores_credenciamento c join expositores_cadastro x on x.id = c.expositor_id where c.id = ${id}`;
  if (!d) notFound();
  const animais = await sql()<Animal[]>`
    select a.especie, a.raca, e.nome exposicao
    from expositores_previsao a left join exposicoes e on e.id = a.exposicao_id
    where a.credenciamento_id = ${id} order by a.especie, a.raca`;

  const pixTipo = d.pix_tipo ? (TIPOS_PIX.find((t) => t.id === d.pix_tipo)?.rotulo ?? d.pix_tipo) : "Não possui";
  const linha = (r: string, v: string | null) => (
    <tr><td style={{ fontWeight: 700, width: 220 }}>{r}</td><td>{v || "—"}</td></tr>
  );

  return (
    <>
      {soVer && <span className="cx-coord" hidden />}
      <CabecalhoAdmin titulo={nomeProprio(d.nome)} subtitulo={`${soVer ? "Cadastro" : "Credenciamento"} ${d.ano}, enviado em ${d.enviado_em}.`} />
      <p><Link href={`/admin/expositores-credenciados${ano ? `?ano=${ano}` : ""}`} className="botao secundario pequeno">← Voltar para a lista</Link> {!soVer && <Link href={`/admin/expositores-credenciados/${id}/editar${ano ? `?ano=${ano}` : ""}`} className="botao pequeno">Editar dados</Link>}</p>

      <section className="bloco">
        <h2 className="bloco-titulo">Dados do expositor</h2>
        <table className="tabela-simples"><tbody>
          {linha(d.tipo_documento, doc(d.tipo_documento, d.documento))}
          {linha("E-mail", d.email)}
          {linha("Contato", d.telefone)}
          {linha("Endereço", d.endereco)}
          {linha("CEP", d.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2"))}
          {linha("Cidade / Estado", `${d.cidade} / ${d.estado}`)}
          {linha("Fazenda", d.fazenda)}
          {linha("Rebanho", d.rebanho)}
        </tbody></table>
      </section>

      <section className="bloco">
        <h2 className="bloco-titulo">Dados bancários</h2>
        <table className="tabela-simples"><tbody>
          {linha("Titular da conta", d.conta_terceiro_nome ? `${d.conta_terceiro_nome} (${d.conta_terceiro_parentesco})` : "O próprio expositor")}
          {linha("Banco", d.banco)}
          {linha("Agência", d.agencia)}
          {linha("Conta", d.conta)}
          {linha("Tipo da chave PIX", pixTipo)}
          {linha("Chave PIX", d.pix_chave)}
        </tbody></table>
      </section>

      <section className="bloco">
        <h2 className="bloco-titulo">Animais de exposição</h2>
        <table className="tabela-simples">
          <thead><tr><th>Espécie</th><th>Raça</th><th>Exposição</th></tr></thead>
          <tbody>
            {animais.map((a, i) => (
              <tr key={i}><td>{rotuloEspecie(a.especie)}</td><td>{a.raca}</td><td>{a.exposicao ?? "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
