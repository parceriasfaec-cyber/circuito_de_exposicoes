"use client";

import { useActionState, useEffect, useState } from "react";
import Icone from "@/components/Icone";
import { ESPECIES, UFS } from "@/lib/credExpositores";
import { TIPOS_PIX } from "@/lib/dadosBancarios";
import { salvarEdicao, type EstadoEdicao } from "./actions";

export type DadosEdicao = {
  id: string; anoLista: string; ano: number; nome: string; documento: string; email: string; telefone: string; endereco: string; cep: string;
  cidade: string; estado: string; fazenda: string; rebanho: string;
  banco: string; agencia: string; conta: string; pix_tipo: string; pix_chave: string; terceiro_nome: string; terceiro_parentesco: string;
  animais: { id: string; especie: string; raca: string }[];
};


const fone = (t: string) => {
  const d = t.replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
};
const cepFmt = (c: string) => (c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : c);


/** Ícones cheios (sólidos) para os rótulos: aparecem mais que os de contorno. */
function IcS({ n }: { n: string }) {
  const d: Record<string, React.ReactNode> = {
    user: <><circle cx="12" cy="7.5" r="4.5" /><path d="M3 21c0-4.4 4-7 9-7s9 2.6 9 7z" /></>,
    documento: <path fillRule="evenodd" d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm5 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm-4 9h8c0-2-2-3-4-3s-4 1-4 3zm10-8v2h6V9zm0 4v2h6v-2z" />,
    email: <path d="M2 5h20v2l-10 6L2 7zm0 4.5 10 6 10-6V19H2z" />,
    telefone: <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.57 3.6a1 1 0 0 1-.25 1z" />,
    local: <path fillRule="evenodd" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />,
    fazenda: <path d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3z" />,
    rebanho: <><circle cx="6" cy="10" r="2" /><circle cx="10" cy="6" r="2" /><circle cx="14" cy="6" r="2" /><circle cx="18" cy="10" r="2" /><path d="M12 11c-3 0-6 3-6 6 0 2 2 3 3.5 2.5 1-.3 1.5-.5 2.5-.5s1.5.2 2.5.5C16 20 18 19 18 17c0-3-3-6-6-6z" /></>,
    banco: <path d="M12 2 2 7v2h20V7zM4 11v7h3v-7zm6.5 0v7h3v-7zM17 11v7h3v-7zM2 20v2h20v-2z" />,
    conta: <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" />,
    pix: <path d="M12 2 22 12 12 22 2 12z" />,
  };
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">{d[n]}</svg>;
}

export type RacaLista = { especie: string; nome: string };

export default function FormEditar({ dados, racas }: { dados: DadosEdicao; racas: RacaLista[] }) {
  const [estado, acao, enviando] = useActionState<EstadoEdicao, FormData>(salvarEdicao, {});
  const v = estado.valores ?? {};
  const val = (campo: string, padrao: string) => (campo in v ? v[campo] : padrao);
  const [terceiro, setTerceiro] = useState(!!dados.terceiro_nome);
  const [linhas, setLinhas] = useState(() => [
    ...dados.animais.map((a) => ({ id: a.id, especie: a.especie, raca: a.raca, rem: false })),
  ]);
  const total = linhas.length;
  /** Só as raças da lista da espécie; se a linha já tem uma raça antiga fora da lista, ela continua aparecendo para não se perder. */
  const opcoesRaca = (especie: string, atual: string) => {
    const lista = racas.filter((r) => r.especie === especie).map((r) => r.nome);
    return atual && !lista.some((n) => n.toLowerCase() === atual.toLowerCase()) ? [atual, ...lista] : lista;
  };
  const mudar = (i: number, parte: Partial<(typeof linhas)[number]>) => setLinhas((l) => l.map((x, j) => (j === i ? { ...x, ...parte } : x)));

  useEffect(() => { if (estado.erro) window.scrollTo({ top: 0, behavior: "smooth" }); }, [estado.n, estado.erro]);

  return (
    <form action={acao} className="ed-form" key={estado.n ?? 0}>
      <input type="hidden" name="id" value={dados.id} />
      <input type="hidden" name="ano_lista" value={dados.anoLista} />
      <input type="hidden" name="animais_total" value={total} />
      {estado.erro && <p className="ed-erro" role="alert">{estado.erro}</p>}

      <section className="ed-bloco">
        <h2><Icone nome="usuarioCheio" tamanho={20} /> Dados do expositor</h2>
        <div className="ed-grade">
          <label className="c8"><span className="ed-rot"><IcS n="user" /> Nome completo</span><input name="nome" defaultValue={val("nome", dados.nome)} required /></label>
          <label className="c4"><span className="ed-rot"><IcS n="documento" /> CPF</span><input value={dados.documento.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")} disabled readOnly /><span className="ed-ok" aria-hidden="true"><Icone nome="checkCirculo" tamanho={18} /></span></label>
          <label className="c6"><span className="ed-rot"><IcS n="email" /> E-mail</span><input type="email" name="email" defaultValue={val("email", dados.email)} required /></label>
          <label className="c6"><span className="ed-rot"><IcS n="telefone" /> Contato</span><input name="telefone" defaultValue={val("telefone", fone(dados.telefone))} required /></label>
          <label className="c12"><span className="ed-rot"><IcS n="local" /> Endereço</span><input name="endereco" defaultValue={val("endereco", dados.endereco)} required /></label>
          <label className="c3"><span className="ed-rot"><IcS n="local" /> CEP</span><input name="cep" defaultValue={val("cep", cepFmt(dados.cep))} required /></label>
          <label className="c3"><span className="ed-rot"><IcS n="local" /> Estado</span>
            <select name="estado" defaultValue={val("estado", dados.estado)}>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}</select>
          </label>
          <label className="c6"><span className="ed-rot"><IcS n="local" /> Cidade</span><input name="cidade" defaultValue={val("cidade", dados.cidade)} required /></label>
          <label className="c6"><span className="ed-rot"><IcS n="fazenda" /> Fazenda</span><input name="fazenda" defaultValue={val("fazenda", dados.fazenda)} /></label>
          <label className="c6"><span className="ed-rot"><IcS n="rebanho" /> Rebanho</span><input name="rebanho" defaultValue={val("rebanho", dados.rebanho)} /></label>
        </div>
      </section>

      <section className="ed-bloco">
        <h2><Icone nome="escudo" tamanho={20} /> Dados bancários</h2>
        <div className="ed-grade">
          <label className="c4"><span className="ed-rot"><IcS n="banco" /> Banco</span><input name="banco" defaultValue={val("banco", dados.banco)} /></label>
          <label className="c4"><span className="ed-rot"><IcS n="banco" /> Agência</span><input name="agencia" defaultValue={val("agencia", dados.agencia)} /></label>
          <label className="c4"><span className="ed-rot"><IcS n="conta" /> Conta</span><input name="conta" defaultValue={val("conta", dados.conta)} /></label>
          <label className="c4"><span className="ed-rot"><IcS n="pix" /> Tipo da chave PIX</span>
            <select name="pix_tipo" defaultValue={val("pix_tipo", dados.pix_tipo || "NENHUMA")}>
              <option value="NENHUMA">Não possui</option>
              {TIPOS_PIX.map((t) => <option key={t.id} value={t.id}>{t.rotulo}</option>)}
            </select>
          </label>
          <label className="c8"><span className="ed-rot"><IcS n="pix" /> Chave PIX</span><input name="pix_chave" defaultValue={val("pix_chave", dados.pix_chave)} /></label>
          <label className={terceiro ? "c4" : "c12"}><span className="ed-rot"><IcS n="user" /> Titular da conta</span>
            <select name="conta_de" value={terceiro ? "TERCEIRO" : "PROPRIO"} onChange={(e) => setTerceiro(e.target.value === "TERCEIRO")}>
              <option value="PROPRIO">O próprio expositor</option>
              <option value="TERCEIRO">Outra pessoa (terceiro)</option>
            </select>
          </label>
          {terceiro && (
            <>
              <label className="c4"><span className="ed-rot"><IcS n="user" /> Nome do titular</span><input name="terceiro_nome" defaultValue={val("terceiro_nome", dados.terceiro_nome)} /></label>
              <label className="c4"><span className="ed-rot"><IcS n="user" /> Parentesco</span><input name="terceiro_parentesco" defaultValue={val("terceiro_parentesco", dados.terceiro_parentesco)} /></label>
            </>
          )}
        </div>
      </section>

      <section className="ed-bloco">
        <h2><Icone nome="prancheta" tamanho={20} /> Animais de exposição</h2>
        <p className="suave">Altere a espécie e escolha a raça na lista. Marque “Remover” para tirar uma raça. Para incluir outra raça, clique em “Adicionar outra raça”.</p>
        <div className="ed-animais">
          {linhas.map((a, i) => (
            <div className={`ed-animal${a.rem ? " ed-removida" : ""}`} key={i}>
              <input type="hidden" name={`a_id_${i}`} value={a.id} />
              <select name={`a_esp_${i}`} value={a.especie} onChange={(e) => mudar(i, { especie: e.target.value, raca: "" })}>
                {ESPECIES.map((e) => <option key={e.id} value={e.id}>{e.rotulo}</option>)}
              </select>
              <select name={`a_raca_${i}`} value={a.raca} onChange={(e) => mudar(i, { raca: e.target.value })}>
                <option value="">{a.id ? "Escolha a raça" : "Escolha a raça na lista"}</option>
                {opcoesRaca(a.especie, a.raca).map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              {a.id ? (
                <label className="ed-rem"><input type="checkbox" name={`a_rem_${i}`} value="1" checked={a.rem} onChange={(e) => mudar(i, { rem: e.target.checked })} /> Remover</label>
              ) : (
                <button type="button" className="ed-tirar" onClick={() => setLinhas((l) => l.filter((_, j) => j !== i))} aria-label="Tirar esta linha"><Icone nome="lixeira" tamanho={16} /> Tirar</button>
              )}
            </div>
          ))}
          <button type="button" className="botao secundario pequeno ed-mais" onClick={() => setLinhas((l) => [...l, { id: "", especie: "BOVINO", raca: "", rem: false }])}><Icone nome="usuarioMais" tamanho={16} /> Adicionar outra raça</button>
        </div>
      </section>

      <div className="ed-acoes">
        <a href={`/admin/expositores-credenciados${dados.anoLista ? `?ano=${dados.anoLista}` : ""}`} className="ed-cancelar"><Icone nome="calendario" tamanho={16} /> Cancelar</a>
        <button type="submit" className="ed-salvar" disabled={enviando}><Icone nome="check" tamanho={18} /> {enviando ? "Salvando…" : "Salvar alterações"}</button>
      </div>
    </form>
  );
}
