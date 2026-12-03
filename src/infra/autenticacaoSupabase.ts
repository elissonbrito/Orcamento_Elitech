import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Autenticacao, Usuario } from "../application/portas";
import { ErroDeDominio } from "../domain/erros";

/** Cria o cliente Supabase a partir do .env; devolve `null` se não estiver configurado (modo local). */
export function criarClienteSupabase(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !chave) return null;
  return createClient(url, chave, { auth: { persistSession: true, autoRefreshToken: true } });
}

const paraUsuario = (u: User | null | undefined): Usuario | null => (u ? { id: u.id, email: u.email ?? "" } : null);

export function criarAutenticacaoSupabase(db: SupabaseClient): Autenticacao {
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
      return paraUsuario(data.user)!;
    },
    async sair() {
      await db.auth.signOut();
    },
    aoMudar(callback) {
      const { data } = db.auth.onAuthStateChange((_evento, sessao) => callback(paraUsuario(sessao?.user)));
      return () => data.subscription.unsubscribe();
    },
  };
}
