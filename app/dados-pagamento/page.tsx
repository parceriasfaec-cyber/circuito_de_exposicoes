import Icone from "@/components/Icone";
import { anoCredenciamento } from "@/lib/credenciamento";
import PaginaPublica from "@/components/PaginaPublica";
import FormPagamento from "./FormPagamento";
import IrParaAvaliacao from "./IrParaAvaliacao";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dados para pagamento · Circuito Cearense de Exposição" };

export default async function DadosPagamento({ searchParams }: { searchParams: Promise<{ ok?: string; id?: string }> }) {
  const { ok, id } = await searchParams;
  const ano = await anoCredenciamento();
  const idInicial = /^[0-9]{5}$/.test(id ?? "") ? id : undefined;
  return (
    <PaginaPublica>
      <div className="moldura-voto larga">
        <h1 className="moldura-voto-topo"><Icone nome="usuarioCheio" tamanho={34} /> Dados para pagamento</h1>
        <div className="moldura-voto-corpo">
          {ok ? (
            <div className="cred-sucesso" role="status">
              <span className="cred-sucesso-check" aria-hidden="true">✓</span>
              <h2>Dados salvos!</h2>
              <p className="cred-sucesso-texto">Obrigado, <strong>{ok}</strong>. Seus dados para pagamento foram recebidos. Se precisar corrigir, é só preencher de novo.</p>
              <IrParaAvaliacao />
            </div>
          ) : (
            <>
              <ol className="passos-entrada">
                <li className="passo-atual">
                  <span className="passo-icone"><Icone nome="documento" tamanho={26} /></span>
                  <span><b className="passo-num">01</b> <strong>Preencha</strong> seus dados bancários para pagamento.</span>
                </li>
                <li>
                  <span className="passo-icone"><Icone nome="prancheta" tamanho={26} /></span>
                  <span><b className="passo-num">02</b> <strong>Avalie</strong> as etapas do Circuito Cearense de Exposição que participou.</span>
                </li>
                <li>
                  <span className="passo-icone"><Icone nome="urna" tamanho={26} /></span>
                  <span><b className="passo-num">03</b> <strong>Selecione</strong> os 02 municípios que irão fazer parte do Circuito Cearense de Exposição de {ano}.</span>
                </li>
              </ol>
              {idInicial && <p className="lema" style={{ color: "#b45309" }}>Falta só o passo 01: preencha seus dados para pagamento e continue.</p>}
              <FormPagamento idInicial={idInicial} />
            </>
          )}
        </div>
      </div>
    </PaginaPublica>
  );
}
