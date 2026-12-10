"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { juntarProdutores, salvarProdutor, type EstadoForm } from "../../cadastros-actions";
import { nomeCurto } from "@/lib/texto";
import { TIPOS_PIX } from "@/lib/dadosBancarios";

type Dados = {
  id: string;
  nome: string;
  empresa: string;
  telefone: string;
  municipio: string;
  atividade: string;
  tipo_documento: string;
  documento: string;
  banco: string;
  agencia: string;
  conta: string;
  pix_tipo: string;
  pix_chave: string;
  conta_terceiro_nome: string;
  conta_terceiro_parentesco: string;
  participa: string[];
  avaliadas: string[];
};

/** Máscara do telefone: (88) 99999-9999 (celular) ou (88) 9999-9999 (fixo), enquanto digita. */
function mascaraDoc(tipo: string, v: string) {
  if (tipo === "CPF") {
    const d = v.replace(/\D/g, "").slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
  }
  if (tipo === "CNPJ") {
    const d = v.replace(/\D/g, "").slice(0, 14);
    return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3/$4").replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/, "$1.$2.$3/$4-$5");
  }
  return v;
}

function mascara(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const ATIVIDADES = [
  "Bovinocultura de leite", "Bovinocultura de corte", "Caprinocultura", "Ovinocultura", "Equinocultura",
  "Avicultura", "Suinocultura", "Apicultura", "Agricultura familiar", "Fruticultura",
];

export default function FormProdutor({ dados, exposicoes, cicloId, cicloNome, voltar = "", admin = true }: { dados: Dados; exposicoes: { id: string; nome: string }[]; cicloId: string; cicloNome: string; voltar?: string; admin?: boolean }) {
  const [estado, acao, salvando] = useActionState<EstadoForm, FormData>(salvarProdutor, {});
  const [tipo, setTipo] = useState(dados.tipo_documento);
  const [contaDe, setContaDe] = useState(dados.conta_terceiro_nome ? "TERCEIRO" : "TITULAR");
  const novo = !dados.id;
  const avaliadas = new Set(dados.avaliadas);
  const participa = new Set(dados.participa);

  const h = estado.homonimo;
  return (
    <>
    {/* Depois de enviar, o React limpa o formulário e os campos voltam ao valor inicial; o tipo de documento volta junto. */}
    <form action={acao} className="bloco" style={{ paddingTop: 6 }} onReset={() => setTipo(dados.tipo_documento)}>
      <input type="hidden" name="id" value={dados.id} />
      <input type="hidden" name="ciclo_id" value={cicloId} />
      <input type="hidden" name="voltar" value={voltar} />
      <div className="form-grade">
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor="nome">Nome completo</label>
          <input id="nome" name="nome" type="text" defaultValue={dados.nome} required />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor="empresa">Nome da empresa <span className="suave" style={{ fontWeight: 400 }}>(opcional)</span></label>
          <input id="empresa" name="empresa" type="text" defaultValue={dados.empresa} placeholder="Ex.: Fazenda Boa Vista Ltda" />
        </div>
        <div>
          <label htmlFor="telefone">Contato <span className="suave" style={{ fontWeight: 400 }}>(opcional)</span></label>
          <input id="telefone" name="telefone" type="text" inputMode="tel" maxLength={15} defaultValue={mascara(dados.telefone)} onInput={(e) => { e.currentTarget.value = mascara(e.currentTarget.value); }} placeholder="(88) 99999-9999" />
        </div>
        <div>
          <label htmlFor="municipio">Município</label>
          <input id="municipio" name="municipio" type="text" defaultValue={dados.municipio} required />
        </div>
        <div>
          <label htmlFor="atividade">Atividade</label>
          <select id="atividade" name="atividade" defaultValue={dados.atividade}>
            <option value="">—</option>
            {Array.from(new Set([...ATIVIDADES, dados.atividade].filter(Boolean))).map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="tipo_documento">Documento</label>
          <select id="tipo_documento" name="tipo_documento" defaultValue={dados.tipo_documento} onChange={(e) => setTipo(e.target.value)}>
            <option value="CPF">CPF</option>
            <option value="CNPJ">CNPJ</option>
            <option value="OUTRO">Outro documento</option>
            <option value="">Sem documento</option>
          </select>
        </div>
        {tipo && (
          <div>
            <label htmlFor="documento">Número</label>
            <input
              key={tipo}
              id="documento" name="documento" type="text"
              inputMode={tipo === "OUTRO" ? "text" : "numeric"}
              maxLength={tipo === "CPF" ? 14 : tipo === "CNPJ" ? 18 : undefined}
              placeholder={tipo === "CPF" ? "000.000.000-00" : tipo === "CNPJ" ? "00.000.000/0000-00" : undefined}
              defaultValue={mascaraDoc(tipo, dados.documento ?? "")}
              onInput={(e) => { e.currentTarget.value = mascaraDoc(tipo, e.currentTarget.value); }}
              required
            />
          </div>
        )}
      </div>
      {!tipo && <p className="suave" style={{ marginTop: 8 }}>Sem documento, o expositor se identifica escolhendo o próprio nome na lista (e o município, se houver nome igual).</p>}

      <h3 style={{ margin: "22px 0 4px", color: "var(--verde-escuro)" }}>Dados para pagamento <span className="suave" style={{ fontWeight: 400, fontSize: "0.8em" }}>(opcional)</span></h3>
      <p className="suave" style={{ margin: "0 0 8px" }}>O expositor também pode preencher sozinho em <strong>/dados-pagamento</strong>, com o ID e o CPF.</p>
      <div className="form-grade grade-banco">
        <div>
          <label htmlFor="banco">Banco</label>
          <input id="banco" name="banco" type="text" maxLength={60} defaultValue={dados.banco} />
        </div>
        <div>
          <label htmlFor="agencia">Agência</label>
          <input id="agencia" name="agencia" type="text" inputMode="text" maxLength={8} defaultValue={dados.agencia} onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/[^0-9xX-]/g, ""); }} />
        </div>
        <div>
          <label htmlFor="conta">Conta (com dígito)</label>
          <input id="conta" name="conta" type="text" inputMode="text" maxLength={16} defaultValue={dados.conta} onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/[^0-9xX-]/g, ""); }} />
        </div>
        <div>
          <label htmlFor="conta_de">A conta é de</label>
          <select id="conta_de" name="conta_de" value={contaDe} onChange={(e) => setContaDe(e.target.value)}>
            <option value="TITULAR">Do expositor (titular)</option>
            <option value="TERCEIRO">De terceiro</option>
          </select>
        </div>
        {contaDe === "TERCEIRO" && (
          <>
            <div>
              <label htmlFor="terceiro_nome">Nome completo do titular da conta</label>
              <input id="terceiro_nome" name="terceiro_nome" type="text" maxLength={100} defaultValue={dados.conta_terceiro_nome} />
            </div>
            <div>
              <label htmlFor="terceiro_parentesco">Grau de parentesco</label>
              <input id="terceiro_parentesco" name="terceiro_parentesco" type="text" maxLength={40} defaultValue={dados.conta_terceiro_parentesco} />
            </div>
          </>
        )}
        <div>
          <label htmlFor="pix_tipo">Tipo da chave PIX</label>
          <select id="pix_tipo" name="pix_tipo" defaultValue={dados.pix_tipo}>
            <option value="NENHUMA">Não possui chave PIX</option>
            {TIPOS_PIX.map((t) => <option key={t.id} value={t.id}>{t.rotulo}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pix_chave">Chave PIX</label>
          <input id="pix_chave" name="pix_chave" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} onInput={(e) => { const t = (document.getElementById("pix_tipo") as HTMLSelectElement | null)?.value; if (t === "EMAIL" || t === "ALEATORIA") e.currentTarget.value = e.currentTarget.value.toLowerCase(); }} maxLength={80} defaultValue={dados.pix_chave} />
        </div>
      </div>

      <h3 style={{ margin: "22px 0 4px", color: "var(--verde-escuro)" }}>Exposições em que participou no {cicloNome}</h3>
      <p className="suave" style={{ margin: 0 }}>O expositor só avalia as exposições marcadas aqui.</p>
      <div className="marcar">
        {exposicoes.map((e) => {
          const travada = avaliadas.has(e.id);
          return (
            <label key={e.id} className={travada ? "travado" : undefined} title={travada ? "Já avaliada: não pode ser desmarcada" : undefined}>
              <input type="checkbox" name="exposicoes" value={e.id} defaultChecked={participa.has(e.id) || travada} disabled={travada} />
              {nomeCurto(e.nome)}
              {travada && <span className="suave"> (avaliada)</span>}
            </label>
          );
        })}
      </div>

      {estado.erro && <div className="erro" role="alert">{estado.erro}</div>}

      <div className="acoes-form">
        <button className="botao" disabled={salvando}>{salvando ? "Salvando..." : novo ? "Cadastrar expositor" : "Salvar alterações"}</button>
        <Link href="/admin/produtores" className="link">Cancelar</Link>
      </div>
    </form>

    {h && admin && (
      <section className="bloco juntar-produtor">
        <h3 style={{ margin: "0 0 6px", color: "var(--verde-escuro)" }}>É a mesma pessoa?</h3>
        <p style={{ margin: "0 0 8px" }}>
          Já existe o cadastro <strong>{h.nome}</strong> ({h.municipio})
          {h.exposicoes.length > 0 ? <> nas exposições: {h.exposicoes.map(nomeCurto).join(", ")}.</> : <>, sem exposições neste ciclo.</>}
        </p>
        {novo ? (
          <Link href={`/admin/produtores/${h.id}`} className="botao secundario">Abrir o cadastro existente</Link>
        ) : (
          <form action={juntarProdutores} className="acoes-form" style={{ marginTop: 0 }}
            onSubmit={(e) => { if (!confirm(`Juntar os dois cadastros em "${h.nome}"? As exposições deste cadastro passam para ele e este cadastro é apagado.`)) e.preventDefault(); }}>
            <input type="hidden" name="origem" value={dados.id} />
            <input type="hidden" name="destino" value={h.id} />
            <button className="botao">Juntar com este expositor</button>
            <span className="suave">As exposições deste cadastro passam para o de {h.nome}, e este cadastro é apagado.</span>
          </form>
        )}
      </section>
    )}
    </>
  );
}
