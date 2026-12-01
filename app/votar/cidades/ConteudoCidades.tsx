import { redirect } from "next/navigation";
import { Aviso } from "@/components/Marca";
import { anoCredenciamento } from "@/lib/credenciamento";
import { lerVotacao, motivoSemVotoCidades, situacaoDoProdutor, sql } from "@/lib/db";
import { sair } from "../actions";
import EscolherCidades from "./EscolherCidades";

/** Escolha dos 2 municípios do produtor logado (usada em /votar). */
export default async function ConteudoCidades({ s, ok }: { s: { produtorId: string }; ok?: string }) {
  const votacao = await lerVotacao();
  const motivo = await motivoSemVotoCidades(s.produtorId, votacao);
  const podeVotar = !motivo;
  const params = { ok };

  const db = sql();
  const ano = await anoCredenciamento();
  const [produtor] = await db<{ nome: string; municipio: string }[]>`select nome, municipio from produtores where id = ${s.produtorId}`;
  if (!produtor) redirect("/");

  const votos = await db<{ municipio: string }[]>`
    select m.nome municipio from votos_cidades v
    join credenciamentos c on c.id = v.credenciamento_id
    join municipios m on m.codigo = c.municipio_codigo
    where v.produtor_id = ${s.produtorId} and v.ano = ${ano}
    order by m.nome`;

  const cidades = votos.length || !podeVotar
    ? []
    : await db<{ id: string; municipio: string; instituicao: string }[]>`
        select c.id, m.nome municipio, c.instituicao from credenciamentos c
        join municipios m on m.codigo = c.municipio_codigo
        where c.ano = ${ano} and c.apresentou
        order by m.nome`;

  const { avaliou } = await situacaoDoProdutor(s.produtorId, ano);
  const tituloFeito = avaliou ? "Você já avaliou as exposições e votou nos municípios." : "Você já votou nos municípios.";

  return (
    <>
      <div className="saudacao-linha">
        <strong>Olá, {produtor.nome.split(" ")[0]}!</strong>
        <span className="suave">{produtor.nome} · {produtor.municipio}</span>
      </div>

      {votos.length > 0 ? (
        <Aviso titulo={params.ok ? "Voto enviado. Obrigado!" : tituloFeito} sucesso>
          <p>Suas escolhas: <strong>{votos.map((v) => v.municipio).join(" e ")}</strong>.</p>
          <p>O resultado será mostrado no telão ao final da votação.</p>
        </Aviso>
      ) : !podeVotar ? (
        <Aviso titulo="Você não pode votar nos municípios.">
          <p>{motivo}</p>
        </Aviso>
      ) : cidades.length < 1 ? (
        <Aviso titulo="Ainda não há municípios para votar.">
          <p>A organização vai liberar os municípios em breve.</p>
        </Aviso>
      ) : (
        <>
          <p className="intro-mini">
            Selecione <strong>no mínimo 1 e no máximo 2 municípios</strong>. O voto só pode ser feito uma vez.
          </p>
          <EscolherCidades cidades={cidades} />
        </>
      )}

      <form action={sair} style={{ marginTop: 20 }}>
        <button className="link">Sair</button>
      </form>
    </>
  );
}
