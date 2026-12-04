import { NextResponse } from "next/server";
import { chaveGestorValida, iniciarSessaoGestor } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!chaveGestorValida(url.searchParams.get("chave"))) {
    return new NextResponse("Link inválido.", { status: 404 });
  }
  await iniciarSessaoGestor();
  return NextResponse.redirect(new URL("/indicadores", url.origin), 303);
}
