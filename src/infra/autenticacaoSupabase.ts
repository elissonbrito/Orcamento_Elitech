import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Autenticacao, Papel, Usuario } from "../application/portas";
import { ErroDeDominio } from "../domain/erros";

/** Cria o cliente Supabase a partir do .env; devolve `null` se não estiver configurado (modo local). */
export function criarClienteSupabase(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !chave) return null;
  return createClient(url, chave, { auth: { persistSession: true, autoRefreshToken: true } });
}

export function criarAutenticacaoSupabase(db: SupabaseClient): Autenticacao {
  /** O papel vem do banco (função meu_papel), nunca da tela. Na dúvida, sem acesso. */
  const paraUsuario = async (u: User | null | undefined): Promise<Usuario | null> => {
    if (!u) return null;
    const { data, error } = await db.rpc("meu_papel");
    const papel: Papel | null = !error && (data === "dono" || data === "cliente") ? data : null;
    return { id: u.id, email: u.email ?? "", papel };
  };

  return {
    async usuarioAtual() {
      const { data } = await db.auth.getSession();
      return paraUsuario(data.session?.user);
    },
    async entrar(email, senha) {
      const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password: senha });
      if (error || !data.user) {
        const texto = /invalid login credentials/i.test(error?.message ?? "")
          ? "E-mail ou senha incorretos."
          : /email not confirmed/i.test(error?.message ?? "")
            ? "E-mail ainda não confirmado. Confirme o usuário no painel do Supabase."
            : "Não foi possível entrar. Verifique a conexão e tente de novo.";
        throw new ErroDeDominio("LOGIN", texto);
      }
      return (await paraUsuario(data.user))!;
    },
    async sair() {
      await db.auth.signOut();
    },
    aoMudar(callback) {
      let ativo = true;
      // O Supabase recomenda não chamar o banco dentro deste callback: adia para o próximo ciclo.
      const { data } = db.auth.onAuthStateChange((_evento, sessao) => {
        setTimeout(() => {
          void paraUsuario(sessao?.user).then((u) => ativo && callback(u));
        }, 0);
      });
      return () => {
        ativo = false;
        data.subscription.unsubscribe();
      };
    },
  };
}
