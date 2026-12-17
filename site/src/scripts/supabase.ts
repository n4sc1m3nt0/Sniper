// R521 (D431): o cliente do Supabase das contas dos testers, partilhado pela página da conta e pela inscrição. Sem o endereço do
// projeto em dados.ts, as contas estão fechadas e as páginas dizem-no.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLICAVEL } from '../dados';

export const contasAbertas = Boolean(SUPABASE_URL && SUPABASE_PUBLICAVEL);

let cliente: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
    cliente ??= createClient(SUPABASE_URL, SUPABASE_PUBLICAVEL, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
    return cliente;
}

/** Os erros do Supabase Auth em português, pelo código; o resto diz o que falhou sem inventar. */
export function emPortugues(erro: unknown): string {
    const e = erro as { code?: string; message?: string; name?: string } | null;
    const codigo = e?.code ?? '';
    const mapa: Record<string, string> = {
        otp_expired: 'O código está errado ou expirou. Pede outro.',
        invalid_credentials: 'O email ou a palavra-passe estão errados.',
        over_email_send_rate_limit: 'Pediste códigos a mais. Espera um minuto e tenta outra vez.',
        over_request_rate_limit: 'Demasiadas tentativas. Espera um minuto e tenta outra vez.',
        otp_disabled: 'Não há nenhuma conta com este email. Inscreve-te na página Beta.',
        signup_disabled: 'Não há nenhuma conta com este email. Inscreve-te na página Beta.',
        user_not_found: 'Não há nenhuma conta com este email. Inscreve-te na página Beta.',
        mfa_verification_failed: 'O código do segundo fator está errado. Confere a hora do telemóvel e tenta outra vez.',
        weak_password: 'Essa palavra-passe é fraca. Usa 12 caracteres ou mais, de preferência gerada pelo teu gestor.',
        same_password: 'É igual à palavra-passe atual.',
        reauthentication_needed: 'Por segurança, entra outra vez com o código por email e volta a tentar.',
        session_not_found: 'A sessão terminou. Entra outra vez.'
    };
    if (mapa[codigo]) return mapa[codigo];
    if (e?.name === 'NotAllowedError' || e?.name === 'AbortError') return 'Cancelaste o pedido da passkey.';
    if (e?.name === 'WebAuthnError' || /passkey|webauthn/i.test(e?.message ?? '')) return `A passkey não deu: ${e?.message ?? 'erro desconhecido'}.`;
    return `Não deu: ${e?.message ?? 'erro desconhecido'}.`;
}
