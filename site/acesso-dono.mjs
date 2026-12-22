// R538: porque é que o painel do dono não abre. A página dizia o mesmo em todos os casos («só do dono, com o segundo fator»), e o dono
// ficou à porta sem saber o que faltava. Só escolhe o texto: quem decide o acesso são as regras do Supabase (e_admin) e o Worker.

/**
 * @param {{ sessao: boolean, admin: boolean, nivel?: string | null, seguinte?: string | null }} p `nivel` e `seguinte` são os do Supabase
 *   (`aal1`, `aal2`): `seguinte` é `aal2` quando a conta tem o segundo fator ativo
 * @returns {{ texto: string, ligacao: string, href: string } | null} `null` quando o painel pode abrir
 */
export function motivoDaRecusa({ sessao, admin, nivel, seguinte }) {
    if (!sessao) return { texto: 'Entra primeiro na tua conta.', ligacao: 'Entrar', href: '/conta' };
    if (!admin) return { texto: 'Esta conta não é a do dono.', ligacao: 'Voltar à minha conta', href: '/conta' };
    if (nivel === 'aal2') return null;
    if (seguinte === 'aal2') return { texto: 'Falta o código da tua aplicação de autenticação.', ligacao: 'Escrever o código', href: '/conta' };
    return { texto: 'O painel pede o segundo fator, e a tua conta ainda não o tem ativo.', ligacao: 'Ativar o segundo fator', href: '/conta#seguranca' };
}
