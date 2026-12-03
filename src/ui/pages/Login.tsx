import { useState, type FormEvent } from "react";
import type { Autenticacao } from "../../application/portas";
import { ErroDeDominio } from "../../domain/erros";
import logo from "../../assets/logo-elitech.png";

export function Login({ autenticacao }: { autenticacao: Autenticacao }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      await autenticacao.entrar(email, senha); // o App reage via aoMudar
    } catch (falha) {
      setErro(falha instanceof ErroDeDominio ? falha.message : "Não foi possível entrar.");
      setEnviando(false);
    }
  };

  return (
    <main className="tela-login">
      <form className="cartao caixa-login" onSubmit={entrar}>
        <img src={logo} alt="Elitech" />
        <h1>Orçamentos e contratos</h1>
        <label className="campo">
          <span className="campo-rotulo">E-mail</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span className="campo-rotulo">Senha</span>
          <input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <p className="erro-login" role="alert">{erro}</p>}
        <button className="btn btn-principal btn-grande" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
      </form>
    </main>
  );
}
