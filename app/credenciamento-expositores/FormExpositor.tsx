"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { TIPOS_PIX } from "@/lib/dadosBancarios";
import Icone from "@/components/Icone";
import { emojiEspecie, ESPECIES, UFS, type CadastroExpositor, type ExposicaoOpcao, type LinhaAnimal, type RacaOpcao, type ResumoCred } from "@/lib/credExpositores";
import ResumoCredenciamento from "./ResumoCredenciamento";
import "./expositor.css";
import { salvarExpositor, verificarExpositor, type EstadoExpositor } from "./actions";

const formatarDoc = (v: string) =>
  v.replace(/\D/g, "").slice(0, 11).replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2");
const formatarTel = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.length <= 2 ? d : d.length <= 6 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d.length <= 10
    ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
    : `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
const formatarCep = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

const VAZIO: CadastroExpositor = { nome: "", documento: "", email: "", telefone: "", endereco: "", cep: "", cidade: "", estado: "CE", fazenda: "", rebanho: "" };
const nova = (exposicoes: ExposicaoOpcao[]): LinhaAnimal => ({ especie: "", raca: "", exposicao_id: exposicoes.length === 1 ? exposicoes[0].id : "" });

export default function FormExpositor({ ano, exposicoes, racas }: { ano: number; exposicoes: ExposicaoOpcao[]; racas: RacaOpcao[] }) {
  const [passo, setPasso] = useState<1 | 2 | 3>(1);
  const [resumo, setResumo] = useState<ResumoCred | null>(null);
  const [doc, setDoc] = useState("");
  const [email, setEmail] = useState("");
  const [erroPasso1, setErroPasso1] = useState("");
  const [verificando, setVerificando] = useState(false);
  const [dados, setDados] = useState<CadastroExpositor>(VAZIO);
  const [existe, setExiste] = useState(false);
  const [jaCredenciado, setJaCredenciado] = useState(false);
  const [tel, setTel] = useState("");
  const [cep, setCep] = useState("");
  const [animais, setAnimais] = useState<LinhaAnimal[]>([nova(exposicoes)]);
  const [contaDe, setContaDe] = useState<"TITULAR" | "TERCEIRO">("TITULAR");
  const [pix, setPix] = useState("");
  const [uf, setUf] = useState("CE");
  const [cidade, setCidade] = useState("");
  const [cidades, setCidades] = useState<string[] | null>(null);
  const [cidadesFalhou, setCidadesFalhou] = useState(false);
  useEffect(() => {
    let vivo = true;
    setCidades(null);
    setCidadesFalhou(false);
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((lista: { nome: string }[]) => { if (vivo) setCidades(lista.map((m) => m.nome)); })
      .catch(() => { if (vivo) setCidadesFalhou(true); });
    return () => { vivo = false; };
  }, [uf]);

  const [estado, acao, enviando] = useActionState<EstadoExpositor, FormData>(salvarExpositor, {});

  // Quando há algo errado, leva a pessoa direto ao campo que precisa ser corrigido.
  useEffect(() => {
    if (!estado.erro) return;
    const el = estado.campo ? document.getElementById(estado.campo) : null;
    if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); (el as HTMLElement).focus({ preventScroll: true }); }
  }, [estado]);

  async function continuar(e: React.FormEvent) {
    e.preventDefault();
    setErroPasso1("");
    setVerificando(true);
    const r = await verificarExpositor(doc, email);
    setVerificando(false);
    if (r.erro) { setErroPasso1(r.erro); return; }
    setExiste(!!r.existe);
    setJaCredenciado(!!r.jaCredenciado);
    const base = r.dados ?? { ...VAZIO, documento: doc.replace(/\D/g, ""), email: email.trim().toLowerCase() };
    setDados(base);
    setTel(formatarTel(base.telefone));
    setCep(formatarCep(base.cep));
    setUf(base.estado || "CE");
    setCidade(base.cidade || "");
    if (r.resumo) { setResumo(r.resumo); setPasso(3); return; }
    setPasso(2);
  }

  function corrigir() {
    if (resumo && resumo.animais.length > 0) {
      setAnimais(resumo.animais.map((a) => ({ especie: a.especie, raca: a.raca, exposicao_id: a.exposicao_id ?? (exposicoes.length === 1 ? exposicoes[0].id : "") })));
    }
    setPasso(2);
  }

  const mudar = (i: number, campo: keyof LinhaAnimal, v: string) => setAnimais((l) => l.map((a, k) => (k === i ? { ...a, [campo]: v } : a)));

  if (passo === 3 && resumo) {
    return <ResumoCredenciamento resumo={resumo} titulo="Você já enviou o seu credenciamento" onCorrigir={corrigir} />;
  }

  if (passo === 1) {
    return (
      <form onSubmit={continuar} className="form-credenciamento form-expositor exp-passo1">
        <div className="cred-campos">
          <div>
            <label htmlFor="doc">CPF</label>
            <input id="doc" type="text" inputMode="numeric" maxLength={14} autoComplete="off" required placeholder="Só os números" value={doc} onChange={(e) => setDoc(formatarDoc(e.target.value))} />
          </div>
          <div>
            <label htmlFor="email1">E-mail</label>
            <input id="email1" type="email" autoComplete="email" required placeholder="seuemail@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <p className="dica">Se você já se cadastrou em outro ano, digite o mesmo e-mail e os seus dados aparecem prontos. Só é preciso conferir e atualizar os dados bancários e os animais.</p>
        {erroPasso1 && <div className="erro" role="alert">{erroPasso1}</div>}
        <button className="botao cheio cred-enviar" disabled={verificando}>{verificando ? "Procurando..." : "Continuar"}</button>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        // Envio manual: assim a tela não apaga o que foi digitado quando há algo a corrigir.
        e.preventDefault();
        const dadosForm = new FormData(e.currentTarget);
        startTransition(() => acao(dadosForm));
      }}
      className="form-credenciamento form-expositor"
    >
      {existe
        ? <p className="lema">Encontramos o seu cadastro. Confira os dados e preencha os dados bancários e os animais de {ano}.{jaCredenciado ? " Você já enviou o credenciamento de " + ano + ": ao salvar, os dados serão atualizados." : ""}</p>
        : <p className="lema">Primeiro cadastro. Preencha os seus dados. No próximo ano eles já aparecem prontos.</p>}

      <input type="hidden" name="documento" value={dados.documento} />
      <input type="hidden" name="email" value={dados.email} />
      <input type="hidden" name="animais" value={JSON.stringify(animais)} />

      <div className="exp-grade">
      <section className="exp-secao">
      <h3>Dados do expositor</h3>
      <div className="cred-campos exp-dados">
        <div className="exp-nome">
          <label htmlFor="nome">Nome completo</label>
          <input id="nome" name="nome" required type="text" maxLength={120} autoComplete="name" defaultValue={dados.nome} />
        </div>
        <div className="exp-cpf">
          <label>CPF</label>
          <input type="text" value={formatarDoc(dados.documento)} readOnly />
        </div>
        <div>
          <label>E-mail</label>
          <input type="text" value={dados.email} readOnly />
        </div>
        <div>
          <label htmlFor="telefone">Contato / WhatsApp</label>
          <input id="telefone" name="telefone" required type="text" inputMode="tel" maxLength={15} autoComplete="tel" placeholder="(85) 99999-9999" value={tel} onChange={(e) => setTel(formatarTel(e.target.value))} />
        </div>
        <div className="campo-inteiro">
          <label htmlFor="endereco">Endereço</label>
          <input id="endereco" name="endereco" required type="text" maxLength={200} autoComplete="street-address" placeholder="Rua, número, bairro" defaultValue={dados.endereco} />
        </div>
        <div className="exp-cep">
          <label htmlFor="cep">CEP</label>
          <input id="cep" name="cep" required type="text" inputMode="numeric" maxLength={9} autoComplete="postal-code" placeholder="00000-000" value={cep} onChange={(e) => setCep(formatarCep(e.target.value))} />
        </div>
        <div className="exp-uf">
          <label htmlFor="estado">Estado</label>
          <select id="estado" name="estado" required value={uf} onChange={(e) => { setUf(e.target.value); setCidade(""); }}>
            {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="exp-cidade">
          <label htmlFor="cidade">Cidade</label>
          {cidadesFalhou ? (
            <input id="cidade" name="cidade" required type="text" maxLength={80} autoComplete="address-level2" value={cidade} onChange={(e) => setCidade(e.target.value)} />
          ) : (
            <select id="cidade" name="cidade" required value={cidade} onChange={(e) => setCidade(e.target.value)} disabled={!cidades}>
              <option value="">{cidades ? "Escolha a cidade" : "Carregando..."}</option>
              {cidade && cidades && !cidades.includes(cidade) && <option value={cidade}>{cidade}</option>}
              {(cidades ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
        <div>
          <label htmlFor="fazenda">Fazenda <span className="suave">(opcional)</span></label>
          <input id="fazenda" name="fazenda" type="text" maxLength={100} defaultValue={dados.fazenda} />
        </div>
        <div>
          <label htmlFor="rebanho">Rebanho <span className="suave">(opcional)</span></label>
          <input id="rebanho" name="rebanho" type="text" maxLength={100} defaultValue={dados.rebanho} />
        </div>
      </div>
      </section>

      <div className="exp-coluna">
      <section className="exp-secao">
      <h3>Dados bancários</h3>
      <div className="cred-campos">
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
              <input id="terceiro_nome" name="terceiro_nome" required type="text" maxLength={100} autoComplete="off" />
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
          <input id="agencia" name="agencia" required type="text" maxLength={8} autoComplete="off" placeholder="Ex.: 1234" onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/[^0-9xX-]/g, ""); }} />
        </div>
        <div>
          <label htmlFor="conta">Conta (com dígito)</label>
          <input id="conta" name="conta" required type="text" maxLength={16} autoComplete="off" placeholder="Ex.: 12345-6" onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/[^0-9xX-]/g, ""); }} />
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
            <input id="pix_chave" name="pix_chave" required type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={80} autoComplete="off"
              onInput={(e) => { if (pix === "EMAIL" || pix === "ALEATORIA") e.currentTarget.value = e.currentTarget.value.toLowerCase(); }} />
          </div>
        )}
      </div>
      <p className="dica">Se a conta for de terceiro, a chave PIX também deve ser do titular da conta.</p>
      </section>

      <section className="exp-secao">
      <h3>Animais de exposição em {ano}</h3>
      <div className="exp-animais">
        {animais.map((a, i) => {
          const norm = (t: string) => t.trim().toLowerCase();
          const iguais = (k: number) => animais[k].especie === a.especie && animais[k].exposicao_id === a.exposicao_id;
          const jaUsadas = new Set(animais.filter((_, k) => k !== i && iguais(k)).map((x) => norm(x.raca)));
          const sugestoes = racas.filter((r) => r.especie === a.especie && !jaUsadas.has(norm(r.nome)));
          const repetida = a.raca.trim() !== "" && jaUsadas.has(norm(a.raca));
          return (
            <div key={i} className="exp-animal">
              <div className="exp-bicho" aria-hidden="true">{emojiEspecie(a.especie)}</div>
              <div className="exp-animal-campos">
                <div>
                  <label htmlFor={`esp${i}`}>Espécie</label>
                  <select id={`esp${i}`} required value={a.especie} onChange={(e) => mudar(i, "especie", e.target.value)}>
                    <option value="" disabled>Escolha...</option>
                    {ESPECIES.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor={`raca${i}`}>Raça</label>
                  <input id={`raca${i}`} required type="text" maxLength={60} autoComplete="off" list={`racas${i}`} placeholder={a.especie ? "Escolha ou digite" : "Escolha a espécie"} value={a.raca} onChange={(e) => mudar(i, "raca", e.target.value)} aria-invalid={repetida}
                    ref={(el) => el?.setCustomValidity(repetida ? "Essa raça já foi adicionada." : "")} />
                  {repetida && <small className="exp-repetida" role="alert">Essa raça já foi adicionada.</small>}
                  <datalist id={`racas${i}`}>{sugestoes.map((r) => <option key={r.nome} value={r.nome} />)}</datalist>
                </div>
                {exposicoes.length > 0 && (
                  <div>
                    <label htmlFor={`expo${i}`}>Exposição</label>
                    <select id={`expo${i}`} required value={a.exposicao_id} onChange={(e) => mudar(i, "exposicao_id", e.target.value)}>
                      <option value="" disabled>Escolha...</option>
                      {exposicoes.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                    </select>
                  </div>
                )}
              </div>
              {animais.length > 1 && (
                <button type="button" className="exp-tirar" aria-label="Tirar esta linha" title="Tirar esta linha" onClick={() => setAnimais((l) => l.filter((_, k) => k !== i))}><Icone nome="lixeira" tamanho={18} /></button>
              )}
            </div>
          );
        })}
      </div>
      <div className="exp-mais">
        <button type="button" className="botao secundario pequeno" onClick={() => setAnimais((l) => [...l, nova(exposicoes)])}>{exposicoes.length > 0 ? "+ Adicionar outra raça ou exposição" : "+ Adicionar outra raça"}</button>
      </div>
      </section>
      </div>
      </div>

      {estado.erro && <div className="erro" role="alert" style={{ marginTop: 12 }}>{estado.erro}</div>}
      <button className="botao cheio cred-enviar" disabled={enviando}><Icone nome="check" tamanho={20} /> {enviando ? "Salvando..." : "Enviar credenciamento"}</button>
    </form>
  );
}
