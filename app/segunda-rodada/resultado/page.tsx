import { redirect } from "next/navigation";
import PaginaPublica from "@/components/PaginaPublica";
import { anoCredenciamento } from "@/lib/credenciamento";
import { sql } from "@/lib/db";
import { lerRodada2, resultadoRodada2 } from "@/lib/rodada2";
import { ehAdmin, ehLeitura } from "@/lib/sessao";
import PodioSegundaRodada from "./PodioSegundaRodada";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ranking da segunda rodada · Circuito Cearense de Exposição" };

/** Tela do telão com o resultado da segunda rodada (desempate). Só para a organização projetar; o ranking oficial não muda. */
export default async function ResultadoSegundaRodada() {
  if (!(await ehLeitura())) redirect("/admin");
  const ano = await anoCredenciamento();
  const r = await lerRodada2();
  const linhas = r ? await resultadoRodada2() : [];
  const ranking = linhas.map((l) => ({
    credenciamento_id: l.credenciamento_id, posicao: l.posicao, municipio: l.municipio, instituicao: "", votos: l.votos, pontos: Number(l.pontos),
  }));
  const votaram = ranking.reduce((s, x) => s + x.votos, 0);
  const [{ podem }] = await sql()<{ podem: number }[]>`
    select count(distinct produtor_id)::int podem from exposicao_cearense.votos_cidades where ano = ${ano}`;

  return (
    <PaginaPublica>
      {r ? (
        <PodioSegundaRodada ano={ano} aberta={r.aberta} ranking={ranking} votaram={votaram} podem={podem} />
      ) : (
        <p style={{ fontSize: "1.5rem", textAlign: "center" }}>A segunda rodada ainda não foi iniciada.</p>
      )}
    </PaginaPublica>
  );
}
