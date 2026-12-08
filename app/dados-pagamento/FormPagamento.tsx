"use client";

import { useActionState, useEffect, useState } from "react";
import { TIPOS_PIX } from "@/lib/dadosBancarios";
import { buscarDocumento, salvarDadosPagamento, type EstadoPagamento } from "./actions";

const formatarTel = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.length <= 2 ? d : d.length <= 6 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d.length <= 10
    ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
    : `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
const formatarCpf = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 14);
  return d.length <= 11
    ? d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2")
    : d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{0,2})$/, "$1.$2.$3/$4-$5");
};

export default function FormPagamento({ idInicial }: { idInicial?: string }) {
  const [estado, acao, enviando] = useActionState<EstadoPagamento, FormData>(salvarDadosPagamento, {});
  const [pix, setPix] = useState("");
  const [ola, setOla] = useState("");
  const [cpf, setCpf] = useState("");
  const [tel, setTel] = useState("");
  const [semPresenca, setSemPresenca] = useState(false);
  const [contaDe, setContaDe] = useState<"TITULAR" | "TERCEIRO">("TITULAR");

  /** Com os 5 números do ID, traz o nome e o CPF já cadastrados. */
  async function trazer(v: string) {
    if (v.length < 5) { setOla(""); setSemPresenca(false); return; }
    const r = await buscarDocumento(v);
    setOla(r.nome ?? "");
    setSemPresenca(!!r.semPresenca);
    if (r.documento) setCpf(formatarCpf(r.documento));
    if (r.telefone) setTel(formatarTel(r.telefone));
  }
  function aoDigitarId(e: React.FormEvent<HTMLInputElement>) {
    const v = e.currentTarget.value.replace(/\D/g, "").slice(0, 5);
    e.currentTarget.value = v;
    void trazer(v);
  }
  // Veio da entrada (ID já informado): traz nome, CPF e contato sem precisar digitar de novo.
  useEffect(() => { if (idInicial) void trazer(idInicial); }, [idInicial]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form action={acao} className="form-credenciamento">
      <div className="cred-campos">
        <div>
          <label htmlFor="id_expositor">Seu ID</label>
          <input id="id_expositor" name="id_expositor" defaultValue={idInicial} className="campo-id" type="text" inputMode="numeric" maxLength={5} autoComplete="off" required placeholder="5 números"
            onInput={aoDigitarId} />
          {semPresenca && <div className="erro" role="alert" style={{ marginTop: 6 }}>A sua presença ainda não foi marcada no evento. Procure a organização para preencher os dados.</div>}
          {ola && !semPresenca && <p className="suave" style={{ margin: "4px 0 0" }}>Olá, <strong>{ola}</strong>!</p>}
        </div>
        <div>
          <label htmlFor="cpf">CPF</label>
          <input id="cpf" name="cpf" type="text" inputMode="numeric" maxLength={18} autoComplete="off" required placeholder="Só os números" value={cpf} onChange={(e) => setCpf(formatarCpf(e.target.value))} />
        </div>
        <div className="campo-inteiro">
          <label htmlFor="telefone">Contato / WhatsApp</label>
          <input id="telefone" name="telefone" type="text" inputMode="tel" maxLength={15} autoComplete="tel" placeholder="(85) 99999-9999" value={tel} onChange={(e) => setTel(formatarTel(e.target.value))} />
        </div>
        <div className="campo-inteiro">
          <label>A conta bancária é de quem?</label>
          <div className="marcar" style={{ marginTop: 6 }}>
            <label><input type="radio" name="conta_de" value="TITULAR" checked={contaDe === "TITULAR"} onChange={() => setContaDe("TITULAR")} /> <span>Do expositor (titular)</span></label>
            <label><input type="radio" name="conta_de" value="TERCEIRO" checked={contaDe === "TERCEIRO"} onChange={() => setContaDe("TERCEIRO")} /> <span>De terceiro</span></label>
          </div>
        </div>
        {contaDe === "TERCEIRO" && (
          <>
            <div className="campo-inteiro">
              <label htmlFor="terceiro_nome">Nome completo do titular da conta</label>
              <input id="terceiro_nome" name="terceiro_nome" required type="text" maxLength={100} autoComplete="off" placeholder="Nome completo de quem é dono da conta" />
            </div>
            <div className="campo-inteiro">
              <label htmlFor="terceiro_parentesco">Grau de parentesco</label>
              <input id="terceiro_parentesco" name="terceiro_parentesco" required type="text" maxLength={40} autoComplete="off" placeholder="Ex.: esposa, filho, irmão, pai" />
            </div>
          </>
        )}
        <div className="campo-inteiro">
          <label htmlFor="banco">Banco</label>
          <input id="banco" name="banco" required type="text" maxLength={60} autoComplete="off" placeholder="Ex.: Banco do Brasil" />
        </div>
        <div>
          <label htmlFor="agencia">Agência</label>
          <input id="agencia" name="agencia" required type="text" inputMode="text" maxLength={8} autoComplete="off" placeholder="Ex.: 1234" onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/[^0-9xX-]/g, ""); }} />
        </div>
        <div>
          <label htmlFor="conta">Conta (com dígito)</label>
          <input id="conta" name="conta" required type="text" inputMode="text" maxLength={16} autoComplete="off" placeholder="Ex.: 12345-6" onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/[^0-9xX-]/g, ""); }} />
        </div>
        <div>
          <label htmlFor="pix_tipo">Tipo da chave PIX</label>
          <select id="pix_tipo" name="pix_tipo" required value={pix} onChange={(e) => setPix(e.target.value)}>
            <option value="" disabled>Escolha...</option>
            <option value="NENHUMA">Não possui chave PIX</option>
            {TIPOS_PIX.map((t) => <option key={t.id} value={t.id}>{t.rotulo}</option>)}
          </select>
        </div>
        {pix !== "" && pix !== "NENHUMA" && (
        <div>
          <label htmlFor="pix_chave">Chave PIX</label>
          <input id="pix_chave" name="pix_chave" required type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} onInput={(e) => { if (pix === "EMAIL" || pix === "ALEATORIA") e.currentTarget.value = e.currentTarget.value.toLowerCase(); }} maxLength={80} autoComplete="off" inputMode={pix === "EMAIL" || pix === "ALEATORIA" ? "text" : "numeric"} placeholder="Sua chave PIX" />
        </div>
        )}
      </div>
      <p className="dica">Banco, agência e conta são obrigatórios. Se não tiver chave PIX, escolha “Não possui chave PIX”. Se a conta for de terceiro, a chave PIX também deve ser do titular da conta.</p>

      {estado.erro && <div className="erro" role="alert">{estado.erro}</div>}
      <button className="botao cheio cred-enviar" disabled={enviando}>{enviando ? "Salvando..." : "Salvar meus dados"}</button>
    </form>
  );
}
