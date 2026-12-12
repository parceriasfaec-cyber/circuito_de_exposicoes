import { redirect } from "next/navigation";
import QRCode from "qrcode";
import BotaoPdfTelao from "@/components/BotaoPdfTelao";
import Icone from "@/components/Icone";
import { LogoCircuito } from "@/components/Marca";
import PaginaPublica from "@/components/PaginaPublica";
import { ehAdmin } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function Telao() {
  if (!(await ehAdmin())) redirect("/admin");

  // QR Code leva direto para a avaliação, no endereço oficial.
  // Sempre o endereço publicado (o mesmo do cartaz): o celular não abre "localhost".
  const url = process.env.SITE_URL || "https://circuitodeexposicaocearense.faec.org.br/";
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });

  return (
    <PaginaPublica>
    <div className="telao">
      <BotaoPdfTelao />
      <LogoCircuito />
      {/* O QR Code abre sempre, com a votação dos municípios aberta ou fechada. */}
        <>
          {/* Mesmo visual e frases da Folha do QR Code */}
          <div className="telao-hero">
            <h1>Avalie e vote pelo <b>celular</b></h1>
            <p>Circuito Cearense de Exposição</p>
          </div>
          <div className="qr-area">
            <span className="qr-raios esq" aria-hidden="true" />
            <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />
            <span className="qr-raios dir" aria-hidden="true" />
          </div>
          <div className="telao-passo">
            <span className="faixa-anuncio-ic"><Icone nome="celular" tamanho={30} /></span>
            <span>
              <strong>Aponte a câmera</strong> e digite o <span className="chip-id">ID de 5 números</span> para avaliar e votar.
              <small>O ID é entregue no credenciamento. É necessário registrar sua presença.</small>
            </span>
          </div>
          <p className="telao-frase">Sua opinião é muito importante!</p>
        </>
    </div>
    </PaginaPublica>
  );
}
