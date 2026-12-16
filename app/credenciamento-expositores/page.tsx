import Icone from "@/components/Icone";
import PaginaPublica from "@/components/PaginaPublica";
import { anoCredenciamento } from "@/lib/credenciamento";
import type { ExposicaoOpcao, RacaOpcao } from "@/lib/credExpositores";
import { sql } from "@/lib/db";
import { carregarResumo } from "@/lib/credExpositoresDb";
import FormExpositor from "./FormExpositor";
import ResumoCredenciamento from "./ResumoCredenciamento";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return { title: `Credenciamento dos expositores ${await anoCredenciamento()} · Circuito Cearense de Exposição` };
}

export default async function CredenciamentoExpositores({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const ano = await anoCredenciamento();
  const db = sql();
  const resumo = ok ? await carregarResumo(ok) : null;
  const exposicoes = ok ? [] : await db<ExposicaoOpcao[]>`
    select e.id, e.nome from exposicoes e join ciclos c on c.id = e.ciclo_id where c.ano = ${ano} order by e.data_inicio, e.nome`;
  const racas = ok ? [] : await db<RacaOpcao[]>`select especie, nome from expositores_racas order by nome`;

  return (
    <PaginaPublica>
      <div className="moldura-voto larga exp-sem-fundo">
        <h1 className="moldura-voto-topo"><Icone nome="usuarioCheio" tamanho={34} /> Credenciamento dos expositores {ano}</h1>
        <div className="moldura-voto-corpo">
          {ok ? (
            resumo ? <ResumoCredenciamento resumo={resumo} titulo="Credenciamento enviado com sucesso" /> : (
            <div className="cred-sucesso" role="status">
              <span className="cred-sucesso-check" aria-hidden="true">✓</span>
              <h2>Credenciamento enviado!</h2>
              <p className="cred-sucesso-texto">Recebemos os seus dados. A organização entrará em contato se precisar de algo.</p>
            </div>
            )
          ) : (
            <>
              <p className="lema">Faça o seu credenciamento para o Circuito Cearense de Exposição {ano}.</p>
              <FormExpositor ano={ano} exposicoes={exposicoes} racas={racas} />
            </>
          )}
        </div>
      </div>
    </PaginaPublica>
  );
}
