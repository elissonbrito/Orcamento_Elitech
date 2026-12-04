import { useEffect, useState } from "react";
import type { Usuario } from "../application/portas";
import { autenticacao, servicos } from "../composition";
import logo from "../assets/logo-elitech.png";
import { ProvedorAvisos, useRota } from "./contexto";
import { Painel } from "./pages/Painel";
import { Clientes } from "./pages/Clientes";
import { EditorOrcamento } from "./pages/EditorOrcamento";
import { PaginaContrato } from "./pages/PaginaContrato";
import { Catalogo } from "./pages/Catalogo";
import { PaginaEmpresa } from "./pages/PaginaEmpresa";
import { Login } from "./pages/Login";

const MENU = [
  { rota: "/", rotulo: "Painel", icone: "▦" },
  { rota: "/orcamento/novo", rotulo: "Novo orçamento", icone: "＋" },
  { rota: "/clientes", rotulo: "Clientes", icone: "☺" },
  { rota: "/catalogo", rotulo: "Catálogo e preços", icone: "☰" },
  { rota: "/empresa", rotulo: "Empresa e privacidade", icone: "⚙" },
];

function Conteudo({ rota }: { rota: string }) {
  const partes = rota.split("/").filter(Boolean);
  if (partes[0] === "orcamento" && partes[1]) return <EditorOrcamento id={partes[1]} />;
  if (partes[0] === "contrato" && partes[1]) return <PaginaContrato id={partes[1]} />;
  if (partes[0] === "clientes") return <Clientes />;
  if (partes[0] === "catalogo") return <Catalogo />;
  if (partes[0] === "empresa") return <PaginaEmpresa />;
  return <Painel />;
}

/** Com Supabase, exige login antes de abrir o sistema; no modo local abre direto. */
export function App() {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(autenticacao ? undefined : null);

  useEffect(() => {
    if (!autenticacao) return;
    autenticacao.usuarioAtual().then(setUsuario);
    return autenticacao.aoMudar(setUsuario);
  }, []);

  if (!autenticacao) return <Sistema usuario={null} />;
  if (usuario === undefined) return <p className="conteudo">Carregando…</p>;
  if (usuario === null) return <Login autenticacao={autenticacao} />;
  if (usuario.papel !== "dono") return <SemAcesso usuario={usuario} />;
  return <Sistema usuario={usuario} key={usuario.id} />;
}

/** Cliente (portal ainda não liberado) ou usuário sem papel definido: não carrega nada do sistema. */
function SemAcesso({ usuario }: { usuario: Usuario }) {
  return (
    <main className="tela-login">
      <div className="cartao caixa-login">
        <img src={logo} alt="Elitech" />
        <h1>{usuario.papel === "cliente" ? "Área do cliente" : "Acesso não liberado"}</h1>
        <p>
          {usuario.papel === "cliente"
            ? "Em breve você poderá ver e aprovar seus orçamentos e contratos por aqui."
            : "Seu usuário ainda não tem acesso a este sistema. Fale com a Elitech."}
        </p>
        <small>{usuario.email}</small>
        <button className="btn btn-leve" onClick={() => autenticacao?.sair()}>Sair</button>
      </div>
    </main>
  );
}

function Sistema({ usuario }: { usuario: Usuario | null }) {
  const [pronto, setPronto] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [rota] = useRota();

  useEffect(() => {
    servicos.catalogo
      .carregarPadraoSeVazio()
      .then(() => setPronto(true))
      .catch((e) => {
        console.error(e);
        setFalhou(true);
      });
  }, []);

  const corpo = falhou ? (
    <p>Não foi possível carregar os dados. Verifique a conexão e recarregue a página.</p>
  ) : pronto ? (
    <Conteudo rota={rota} key={rota} />
  ) : (
    <p>Carregando…</p>
  );

  return (
    <ProvedorAvisos>
      <div className="app">
        <aside className="menu">
          <a className="marca" href="#/" aria-label="Elitech — início">
            <img src={logo} alt="Elitech" />
            <small>Orçamentos e contratos</small>
          </a>
          <nav>
            {MENU.map((m) => {
              const ativo = m.rota === "/" ? rota === "/" : rota.startsWith(m.rota);
              return (
                <a key={m.rota} href={`#${m.rota}`} className={ativo ? "ativo" : ""}>
                  <span aria-hidden>{m.icone}</span>
                  {m.rotulo}
                </a>
              );
            })}
          </nav>
          {usuario && autenticacao && (
            <div className="usuario-menu">
              <small>{usuario.email}</small>
              <button className="btn btn-leve" onClick={() => autenticacao?.sair()}>Sair</button>
            </div>
          )}
        </aside>
        <main className="conteudo">{corpo}</main>
      </div>
    </ProvedorAvisos>
  );
}
