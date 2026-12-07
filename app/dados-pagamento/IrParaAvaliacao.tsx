"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Depois de salvar os dados, leva o expositor para a avaliação em alguns segundos (ou na hora, pelo botão). */
export default function IrParaAvaliacao({ segundos = 4 }: { segundos?: number }) {
  const router = useRouter();
  const [resta, setResta] = useState(segundos);
  useEffect(() => {
    if (resta <= 0) { router.push("/avaliar"); return; }
    const t = setTimeout(() => setResta((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resta, router]);
  return (
    <div style={{ marginTop: 16, textAlign: "center" }}>
      <Link href="/avaliar" className="botao cheio">Continuar para a avaliação</Link>
      <p className="suave" style={{ margin: "8px 0 0" }}>Levando você para a avaliação em {Math.max(resta, 0)}s...</p>
    </div>
  );
}
