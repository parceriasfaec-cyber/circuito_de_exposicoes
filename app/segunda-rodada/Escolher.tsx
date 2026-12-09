"use client";

import { useActionState, useState } from "react";
import { votarRodada2, type EstadoRodada } from "./actions";

type Municipio = { id: string; municipio: string; instituicao: string };

/** Escolha de 1 município entre os que empataram. */
export default function Escolher({ municipios }: { municipios: Municipio[] }) {
  const [estado, acao, enviando] = useActionState<EstadoRodada, FormData>(votarRodada2, {});
  const [marcado, setMarcado] = useState("");
  return (
    <form action={acao} className="form-cidades">
      <p className="intro-mini">Escolha <strong>1 município</strong>. O voto só pode ser feito uma vez.</p>
      <div className="r2-lista" role="radiogroup" aria-label="Municípios da segunda rodada">
        {municipios.map((m) => (
          <label key={m.id} className={`r2-item${marcado === m.id ? " marcado" : ""}`}>
            <input type="radio" name="cidade" value={m.id} checked={marcado === m.id} onChange={() => setMarcado(m.id)} />
            <span><strong>{m.municipio}</strong></span>
          </label>
        ))}
      </div>
      {estado.erro && <div className="erro" role="alert">{estado.erro}</div>}
      <button className="botao cheio" disabled={enviando || !marcado}>{enviando ? "Enviando..." : "Confirmar meu voto"}</button>
    </form>
  );
}
