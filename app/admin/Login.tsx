"use client";

import { useActionState, useState } from "react";
import { entrarAdmin, type EstadoLogin } from "./actions";

export default function Login() {
  const [estado, acao, enviando] = useActionState<EstadoLogin, FormData>(entrarAdmin, {});
  const [ver, setVer] = useState(false);
  return (
    <form action={acao} className="cartao">
      <label htmlFor="usuario">Usuário</label>
      <input id="usuario" name="usuario" type="text" autoComplete="username" autoCapitalize="none" />
      <label htmlFor="senha">Senha</label>
      <div style={{ position: "relative" }}>
        <input id="senha" name="senha" type={ver ? "text" : "password"} autoComplete="current-password" style={{ paddingRight: 52 }} />
        <button
          type="button"
          onClick={() => setVer((v) => !v)}
          aria-label={ver ? "Esconder senha" : "Mostrar senha"}
          title={ver ? "Esconder senha" : "Mostrar senha"}
          style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: 0, padding: 6, cursor: "pointer", color: "#1f5f2e", display: "flex", lineHeight: 0 }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {ver && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
      {estado.erro && <div className="erro" role="alert">{estado.erro}</div>}
      <button className="botao cheio" disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
    </form>
  );
}
