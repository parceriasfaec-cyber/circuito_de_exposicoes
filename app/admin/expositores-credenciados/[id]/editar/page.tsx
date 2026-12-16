import Link from "next/link";
import "../../credenciados.css";
import { notFound, redirect } from "next/navigation";
import CabecalhoAdmin from "@/components/CabecalhoAdmin";
import { nomeProprio } from "@/lib/credExpositores";
import { sql } from "@/lib/db";
import { ehAdmin } from "@/lib/sessao";
import FormEditar, { type DadosEdicao, type RacaLista } from "./FormEditar";

export const dynamic = "force-dynamic";

/** Tela para o administrador ajustar os dados de um credenciado. Só o administrador abre. */
export default async function EditarCredenciado({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ano?: string }> }) {
  if (!(await ehAdmin())) redirect("/admin");
  const { id } = await params;
  const { ano } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [d] = await sql()<Omit<DadosEdicao, "animais" | "id" | "anoLista">[]>`
    select c.ano, x.nome, x.documento, x.email, x.telefone, x.endereco, x.cep, x.cidade, x.estado, coalesce(x.fazenda, '') fazenda, coalesce(x.rebanho, '') rebanho,
           coalesce(c.banco, '') banco, coalesce(c.agencia, '') agencia, coalesce(c.conta, '') conta, coalesce(c.pix_tipo, '') pix_tipo, coalesce(c.pix_chave, '') pix_chave,
           coalesce(c.conta_terceiro_nome, '') terceiro_nome, coalesce(c.conta_terceiro_parentesco, '') terceiro_parentesco
    from expositores_credenciamento c join expositores_cadastro x on x.id = c.expositor_id where c.id = ${id}`;
  if (!d) notFound();
  const animais = await sql()<{ id: string; especie: string; raca: string }[]>`
    select id, especie, raca from expositores_previsao where credenciamento_id = ${id} order by especie, raca`;

  const racas = await sql()<RacaLista[]>`select especie, nome from expositores_racas order by nome`;

  return (
    <>
      <CabecalhoAdmin titulo={`Editar: ${nomeProprio(d.nome)}`} subtitulo={`Credenciamento ${d.ano}. O CPF não pode ser alterado.`} />
      <p><Link href={`/admin/expositores-credenciados${ano ? `?ano=${ano}` : ""}`} className="botao secundario pequeno">← Voltar para a lista</Link></p>
      <FormEditar racas={racas} dados={{ ...d, nome: nomeProprio(d.nome), id, anoLista: ano ?? "", animais }} />
    </>
  );
}
