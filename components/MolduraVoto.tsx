import Link from "next/link";
import Icone from "@/components/Icone";
import PaginaPublica from "@/components/PaginaPublica";
import { anoCredenciamento } from "@/lib/credenciamento";

export type TipoVoto = "inicio" | "avaliacao" | "cidades";

/** Moldura das telas do produtor: título e frase mudam conforme a tela (início, avaliação ou votação das cidades). */
export default async function MolduraVoto({ tipo, titulo, lema, children }: { tipo: TipoVoto; titulo?: string; lema?: React.ReactNode; children: React.ReactNode }) {
  const ano = await anoCredenciamento();
  const topo = {
    inicio: { icone: "prancheta" as const, titulo: "Circuito Cearense de Exposição", lema: (
      <span className="faixa-anuncio">
        <span className="faixa-anuncio-ic"><Icone nome="megafone" tamanho={30} /></span>
        <span>Avalie as exposições e selecione as <strong>02 exposições</strong> para fazerem parte do <strong>Circuito de {ano}.</strong></span>
      </span>
    ) },
    avaliacao: { icone: "prancheta" as const, titulo: "Avaliação das Exposições", lema: "Sua opinião é importante para fortalecer as exposições agropecuárias do Ceará." },
    cidades: { icone: "trofeu" as const, titulo: `Votação das Exposições ${ano}`, lema: `Selecione as 02 exposições para fazerem parte do Circuito Cearense de Exposição de ${ano}.` },
  }[tipo];
  return (
    <PaginaPublica>
      <div className={`moldura-voto tipo-${tipo}`}>
        <h1 className="moldura-voto-topo">
          <Icone nome={topo.icone} tamanho={34} />
          {tipo === "cidades" && <span className="moldura-voto-sep" aria-hidden="true" />}
          {titulo ?? topo.titulo}
        </h1>
        <div className="moldura-voto-corpo">
          <p className="lema">{lema ?? topo.lema}</p>
          <p style={{ margin: "0 0 18px", textAlign: "center" }}>
            <Link href="/dados-pagamento" className="botao secundario">1º Preencha seus dados para pagamento</Link>
          </p>
          {children}
        </div>
      </div>
    </PaginaPublica>
  );
}
