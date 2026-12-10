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
      <input id="senha" name="senha" type={ver ? "text" : "password"} autoComplete="current-password" />
      <label style={{ display: "flex", alignItems: "center", gap: 8, margin: "6px 0 10px", fontWeight: 400, cursor: "pointer" }}>
        <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} style={{ width: "auto", margin: 0 }} />
        Mostrar senha
      </label>
      {estado.erro && <div className="erro" role="alert">{estado.erro}</div>}
      <button className="botao cheio" disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
    </form>
  );
}
