import { Aviso } from "@/components/Marca";
import MolduraVoto from "@/components/MolduraVoto";
import { sql } from "@/lib/db";
import { lerRodada2, municipiosRodada2, votoDaSegunda, votouNaPrimeira } from "@/lib/rodada2";
import { produtorDaRodada2 } from "@/lib/sessao";
import { sairRodada2 } from "./actions";
import Entrada from "./Entrada";
import Escolher from "./Escolher";

export const dynamic = "force-dynamic";
export const metadata = { title: "Segunda rodada · Circuito Cearense de Exposição" };

/** Segunda rodada da votação dos municípios: só os municípios empatados, 1 voto por ID. */
export default async function SegundaRodada({ searchParams }: { searchParams: Promise<{ ok?: string; ja?: string }> }) {
  const { ok } = await searchParams;
  const r = await lerRodada2();
  const produtorId = r?.aberta ? await produtorDaRodada2() : null;

  let corpo: React.ReactNode;
  if (!r?.aberta) {
    corpo = (
      <Aviso titulo="A segunda rodada não está liberada agora.">
        <p>Ela só abre se houver empate na votação dos municípios, quando a organização liberar.</p>
        <p>Quando for liberada, atualize esta página.</p>
      </Aviso>
    );
  } else if (!produtorId) {
    corpo = <Entrada />;
  } else {
    const [p] = await sql()<{ nome: string; municipio: string }[]>`select nome, municipio from produtores where id = ${produtorId}`;
    const votou = await votoDaSegunda(produtorId, r.ano);
    const pode = await votouNaPrimeira(produtorId, r.ano);
    const municipios = votou || !pode ? [] : await municipiosRodada2();
    corpo = (
      <>
        {p && (
          <div className="saudacao-linha">
            <strong>Olá, {p.nome.split(" ")[0]}!</strong>
            <span className="suave">{p.nome} · {p.municipio}</span>
          </div>
        )}
        {votou ? (
          <Aviso titulo={ok ? "Voto enviado. Obrigado!" : "Você já votou na segunda rodada."} sucesso>
            <p>Sua escolha: <strong>{votou}</strong>.</p>
            <p>O resultado será mostrado no telão.</p>
          </Aviso>
        ) : !pode ? (
          <Aviso titulo="Você não pode votar na segunda rodada.">
            <p>A segunda rodada é só para quem votou na primeira rodada.</p>
          </Aviso>
        ) : municipios.length < 1 ? (
          <Aviso titulo="Ainda não há municípios para votar.">
            <p>A organização vai liberar em breve.</p>
          </Aviso>
        ) : (
          <Escolher municipios={municipios} />
        )}
        <form action={sairRodada2} style={{ marginTop: 20 }}>
          <button className="link">Sair</button>
        </form>
      </>
    );
  }

  return (
    <MolduraVoto tipo="cidades" titulo="Segunda rodada da votação" lema="Desempate entre os municípios: escolha 1 município.">
      {corpo}
    </MolduraVoto>
  );
}
