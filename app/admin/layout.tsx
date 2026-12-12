import PaginaPublica from "@/components/PaginaPublica";
import { anoCredenciamento } from "@/lib/credenciamento";
import { adminLogado } from "@/lib/sessao";
import MenuLateral from "./MenuLateral";

export const dynamic = "force-dynamic";

/** Logado: moldura com barra lateral. Sem login: a mesma moldura das telas do produtor. */
export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const admin = await adminLogado();
  if (!admin) return <PaginaPublica>{children}</PaginaPublica>;

  return (
    <div className="admin">
      {/* Dentro da janela de edição (iframe) o menu some já na primeira pintura, sem esperar o carregamento terminar. */}
      <script dangerouslySetInnerHTML={{ __html: "try{if(window.self!==window.top)document.documentElement.classList.add('embutido')}catch(e){}" }} />
      <MenuLateral anoProximo={await anoCredenciamento()} perfil={admin.perfil} />
      <div className="admin-principal">{children}</div>
    </div>
  );
}
