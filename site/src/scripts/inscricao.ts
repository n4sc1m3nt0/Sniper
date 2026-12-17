// R521 (D431): a inscrição dos testers cria a conta. Primeiro pede-se o código por email (a conta nasce com o sistema e a data do
// consentimento, que a base de dados exige); com o código confirmado, o dono é avisado e a pessoa segue para a conta, onde cria a
// passkey. Sem as contas abertas, o formulário continua a ir para o /api/testers, como antes.
import { contasAbertas, supabase, emPortugues } from './supabase';

const form = document.querySelector<HTMLFormElement>('[data-inscricao]');
if (form && contasAbertas) {
    const sb = supabase();
    const passo = form.querySelector<HTMLElement>('[data-passo-codigo]')!;
    const botao = form.querySelector<HTMLButtonElement>('[data-botao]')!;
    const mensagem = form.querySelector<HTMLElement>('[data-mensagem]')!;
    const dizer = (texto: string, erro = false) => { mensagem.textContent = texto; mensagem.classList.toggle('erro', erro); };

    form.addEventListener('submit', async ev => {
        ev.preventDefault();
        if (!form.reportValidity()) return;
        const campos = new FormData(form);
        const email = String(campos.get('email') ?? '').trim().toLowerCase();
        if (String(campos.get('site') ?? '')) { dizer('Inscrição recebida.'); return; } // a armadilha dos robôs
        botao.disabled = true;
        dizer('');
        try {
            if (passo.hidden) {
                const { error } = await sb.auth.signInWithOtp({
                    email,
                    options: { shouldCreateUser: true, data: { sistema: String(campos.get('sistema')), consentimento: new Date().toISOString() } }
                });
                if (error) throw error;
                passo.hidden = false;
                form.querySelector<HTMLInputElement>('#codigo')!.required = true;
                form.querySelector<HTMLInputElement>('#codigo')!.focus();
                botao.textContent = 'Confirmar';
                dizer(`Enviámos um código para ${email}. Vê também o spam.`);
                return;
            }
            const codigo = String(campos.get('codigo') ?? '').replace(/\D/g, '');
            if (!/^\d{6}$/.test(codigo)) throw new Error('o código tem 6 algarismos');
            const { data, error } = await sb.auth.verifyOtp({ email, token: codigo, type: 'email' });
            if (error) throw error;
            await fetch('/api/conta/inscrita', { method: 'POST', headers: { authorization: `Bearer ${data.session?.access_token}` } }).catch(() => {});
            location.assign('/conta');
        } catch (e) {
            dizer(emPortugues(e), true);
        } finally {
            botao.disabled = false;
        }
    });
}
