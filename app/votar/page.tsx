import { Aviso } from "@/components/Marca";
import MolduraVoto from "@/components/MolduraVoto";
import { anoCredenciamento } from "@/lib/credenciamento";
import { redirect } from "next/navigation";
import { codigoSeFaltaPagamento, lerVotacao, situacaoDoProdutor } from "@/lib/db";
import { produtorDaSessao } from "@/lib/sessao";
import ConteudoCidades from "./cidades/ConteudoCidades";
import Identificacao from "./Identificacao";

export const dynamic = "force-dynamic";
export const metadata = { title: "Votação das Exposições · Circuito Cearense de Exposição" };

/** Link direto da votação das cidades. */
export default async function Votar({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const votacao = await lerVotacao();
  const ano = await anoCredenciamento();
  const s = votacao.cidades_aberta ? await produtorDaSessao() : null;
  const falta = s ? await codigoSeFaltaPagamento(s.produtorId) : null;
  if (falta) redirect(`/dados-pagamento?id=${falta}`);
  // Quem já votou não vê mais o convite para selecionar: vê o agradecimento.
  const votou = s ? (await situacaoDoProdutor(s.produtorId, ano)).votou : false;
  return (
    <MolduraVoto
      tipo="cidades"
      titulo={votou ? `Votação dos Municípios ${ano}` : undefined}
      lema={votou ? `Obrigado pela sua participação no Circuito Cearense de Exposição de ${ano}!` : undefined}
    >
      {!votacao.cidades_aberta ? (
        <Aviso titulo="A votação das exposições ainda não está liberada.">
          <p>Ela é aberta pela organização no dia das apresentações dos municípios.</p>
          <p>Quando for liberada, leia de novo o QR Code ou atualize esta página.</p>
        </Aviso>
      ) : s ? (
        <ConteudoCidades s={s} ok={ok} />
      ) : (
        <Identificacao destino="votar" ano={ano} />
      )}
    </MolduraVoto>
  );
}
