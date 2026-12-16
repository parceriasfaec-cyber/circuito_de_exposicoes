"use client";

import { useRef, useState } from "react";
import { emojiEspecie, ESPECIES, rotuloEspecie, type Especie, type ExposicaoOpcao, type LinhaAnimal, type RacaOpcao } from "@/lib/credExpositores";

const norm = (t: string) => t.trim().replace(/\s+/g, " ").toLowerCase();

/** Padrão de celular: toca na espécie, a lista de raças sobe de baixo, marca e conclui. */
export default function EscolhaAnimais({ exposicoes, racas, animais, aoMudar }: {
  exposicoes: ExposicaoOpcao[];
  racas: RacaOpcao[];
  animais: LinhaAnimal[];
  aoMudar: (lista: LinhaAnimal[]) => void;
}) {
  const [especie, setEspecie] = useState<Especie | "">("");
  const [expo, setExpo] = useState(exposicoes.length === 1 ? exposicoes[0].id : "");
  const [busca, setBusca] = useState("");
  const janela = useRef<HTMLDialogElement>(null);

  const precisaExpo = exposicoes.length > 1 && !expo;
  const daqui = (a: LinhaAnimal) => a.especie === especie && a.exposicao_id === expo;
  const marcadas = animais.filter(daqui).map((a) => a.raca);
  const marcada = (raca: string) => marcadas.some((m) => norm(m) === norm(raca));
  const sugeridas = racas.filter((r) => r.especie === especie).map((r) => r.nome);
  const opcoes = [...sugeridas, ...marcadas.filter((m) => !sugeridas.some((s) => norm(s) === norm(m)))];

  const alternar = (raca: string) =>
    aoMudar(marcada(raca)
      ? animais.filter((a) => !(daqui(a) && norm(a.raca) === norm(raca)))
      : [...animais, { especie, raca, exposicao_id: expo }]);

  const limpa = busca.trim().replace(/\s+/g, " ");
  const filtradas = opcoes.filter((r) => norm(r).includes(norm(limpa)));
  const podeAdicionar = limpa.length >= 2 && !opcoes.some((r) => norm(r) === norm(limpa));

  function abrir(id: Especie) {
    setEspecie(id);
    setBusca("");
    if (!precisaExpo) janela.current?.showModal();
  }

  function adicionarOutra() {
    if (!podeAdicionar) return;
    alternar(limpa);
    setBusca("");
  }

  return (
    <div className="exp-escolha">
      {exposicoes.length > 1 && (
        <div>
          <label htmlFor="expo0">Exposição</label>
          <select id="expo0" value={expo} onChange={(e) => setExpo(e.target.value)}>
            <option value="" disabled>Escolha...</option>
            {exposicoes.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </div>
      )}

      <p className="exp-passo">Toque na espécie e marque as raças</p>
      <div id="esp0" tabIndex={-1} className="exp-especies">
        {ESPECIES.map((s) => {
          const escolhidas = animais.filter((a) => a.especie === s.id && a.exposicao_id === expo).map((a) => a.raca);
          return (
            <button key={s.id} type="button" className={`exp-especie${escolhidas.length > 0 ? " com" : ""}`} aria-haspopup="dialog" onClick={() => abrir(s.id)}>
              <span aria-hidden="true">{emojiEspecie(s.id)}</span>
              <span className="exp-especie-texto">
                <strong>{s.rotulo}</strong>
                <small>{escolhidas.length > 0 ? escolhidas.join(", ") : "Toque para escolher"}</small>
              </span>
              <b aria-hidden="true">{escolhidas.length > 0 ? "✓" : "›"}</b>
            </button>
          );
        })}
      </div>
      {especie && precisaExpo && <p className="exp-aviso">Escolha primeiro a exposição.</p>}

      <dialog ref={janela} className="exp-folha" aria-label="Escolher raças" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="exp-folha-corpo">
          <div className="exp-folha-topo">
            <strong>{emojiEspecie(especie)} {rotuloEspecie(especie)}</strong>
            <button type="button" aria-label="Fechar" onClick={() => janela.current?.close()}>✕</button>
          </div>
          <input type="search" aria-label="Buscar raça" placeholder="Buscar ou digitar outra raça" maxLength={60} autoComplete="off" enterKeyHint="done" value={busca}
            onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); adicionarOutra(); } }} />
          <div className="exp-racas">
            {filtradas.map((r) => (
              <label key={r} className="exp-raca">
                <input type="checkbox" checked={marcada(r)} onChange={() => alternar(r)} />
                <span>{r}</span>
              </label>
            ))}
            {podeAdicionar && <button type="button" className="exp-nova" onClick={adicionarOutra}>+ Adicionar “{limpa}”</button>}
          </div>
          <button type="button" className="botao cheio" onClick={() => { adicionarOutra(); janela.current?.close(); }}>Concluir{marcadas.length > 0 ? ` (${marcadas.length})` : ""}</button>
        </div>
      </dialog>

      {exposicoes.length > 1 && animais.length > 0 && (
        <div className="exp-escolhidas">
          <p className="exp-passo">Você vai expor ({animais.length})</p>
          <ul>
            {animais.map((a, i) => {
              const nomeExpo = exposicoes.length > 1 ? exposicoes.find((x) => x.id === a.exposicao_id)?.nome : "";
              return (
                <li key={`${a.exposicao_id}-${a.especie}-${a.raca}`}>
                  <span aria-hidden="true">{emojiEspecie(a.especie)}</span>
                  <span><strong>{rotuloEspecie(a.especie)}:</strong> {a.raca}{nomeExpo ? <small>{nomeExpo}</small> : null}</span>
                  <button type="button" aria-label={`Tirar ${a.raca}`} onClick={() => aoMudar(animais.filter((_, k) => k !== i))}>✕</button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
