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
        <span>Avalie as exposições e selecione os <strong>02 municípios</strong> que irão fazer parte do <strong>Circuito de {ano}.</strong></span>
      </span>
    ) },
    avaliacao: { icone: "prancheta" as const, titulo: "Avaliação das Exposições", lema: "Sua opinião é importante para fortalecer as exposições agropecuárias do Ceará." },
    cidades: { icone: "trofeu" as const, titulo: `Votação dos Municípios ${ano}`, lema: `Selecione os 02 municípios que irão fazer parte do Circuito Cearense de Exposição de ${ano}.` },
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
          {children}
        </div>
      </div>
    </PaginaPublica>
  );
}
