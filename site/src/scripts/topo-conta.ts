// R531 (D459, o dono: «muda de entrar para A minha conta»): com sessão, o topo troca «Entrar» e «Criar conta» por «A minha conta», com
// a inicial do nome num círculo. Lê só a sessão que o cliente do Supabase (o da página da conta) guardou neste browser (o nome vem dos metadados da conta),
// sem carregar o Supabase em todas as páginas. É só o aspeto: o que a conta mostra decide-o sempre o Supabase, com a sessão.
import { SUPABASE_URL } from '../dados';
import { iniciais } from './iniciais';

/** A sessão guardada pelo supabase-js (`sb-<projeto>-auth-token`), ou null. */
function sessaoGuardada(): { nome: string; email: string } | null {
    if (!SUPABASE_URL) return null;
    try {
        const projeto = new URL(SUPABASE_URL).hostname.split('.')[0];
        const guardada = JSON.parse(localStorage.getItem(`sb-${projeto}-auth-token`) || 'null');
        const utilizador = guardada?.user;
        if (!utilizador || !guardada.refresh_token) return null;
        return { nome: String(utilizador.user_metadata?.nome ?? '').trim(), email: String(utilizador.email ?? '') };
    } catch {
        return null;
    }
}

const sitio = document.querySelector<HTMLElement>('[data-topo-conta]');
const conta = sessaoGuardada();
if (sitio && conta) {
    const ligacao = document.createElement('a');
    ligacao.className = 'minha-conta';
    ligacao.href = '/conta';
    if (sitio.querySelector('[aria-current="page"]')) ligacao.setAttribute('aria-current', 'page');
    const circulo = document.createElement('span');
    circulo.className = 'avatar';
    circulo.setAttribute('aria-hidden', 'true');
    circulo.textContent = iniciais(conta.nome, conta.email);
    ligacao.append(circulo, 'A minha conta');
    ligacao.title = conta.nome ? `${conta.nome} (${conta.email})` : conta.email;
    sitio.replaceChildren(ligacao);
}
