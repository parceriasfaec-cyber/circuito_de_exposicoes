import Icone from "@/components/Icone";
import PaginaPublica from "@/components/PaginaPublica";
import FormPagamento from "./FormPagamento";
import IrParaAvaliacao from "./IrParaAvaliacao";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dados para pagamento · Circuito Cearense de Exposição" };

export default async function DadosPagamento({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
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
              <p className="lema">Digite o ID de 5 números que a organização entregou, o seu CPF e os dados para receber o pagamento.</p>
              <FormPagamento />
            </>
          )}
        </div>
      </div>
    </PaginaPublica>
  );
}
