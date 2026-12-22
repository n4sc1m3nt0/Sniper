// R526 (item 12): o painel do dono (/dev). Lê com a sessão do próprio dono: as regras do Supabase (e_admin) só lhe mostram tudo com o
// papel admin e o segundo fator; o Worker confere o mesmo nos /api/dev/*.
import { contasAbertas, supabase, emPortugues } from './supabase';
import { motivoDaRecusa } from '../../acesso-dono.mjs';
import { emailDeBoasVindas } from '../../boas-vindas.mjs';

const $ = <T extends HTMLElement = HTMLElement>(seletor: string) => document.querySelector<T>(seletor)!;
const mensagem = $('[data-mensagem]');
const dizer = (texto: string, erro = false) => { mensagem.textContent = texto; mensagem.classList.toggle('erro', erro); };
const data = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const item = (...partes: (string | Node)[]) => { const li = document.createElement('li'); li.append(...partes); return li; };
const botao = (texto: string, fazer: () => Promise<void>) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ligacao'; b.textContent = texto;
    b.addEventListener('click', async () => {
        b.disabled = true; dizer('');
        try { await fazer(); } catch (e) { dizer(emPortugues(e), true); } finally { b.disabled = false; }
    });
    return b;
};
/** R538: diz o que falta para abrir, em vez do mesmo texto para tudo. */
const recusar = (motivo?: { texto: string; ligacao: string; href: string } | null) => {
    if (motivo) {
        $('[data-motivo]').textContent = motivo.texto;
        const a = $<HTMLAnchorElement>('[data-motivo-ligacao]');
        a.textContent = motivo.ligacao;
        a.href = motivo.href;
    }
    $('[data-a-carregar]').hidden = true; $('[data-recusado]').hidden = false;
};

if (!contasAbertas) recusar();
else {
    const sb = supabase();
    const token = async () => (await sb.auth.getSession()).data.session?.access_token ?? '';
    const api = async (caminho: string, op: RequestInit = {}) => {
        const r = await fetch(caminho, { ...op, headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' } });
        const corpo = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(corpo.erro ?? `o site respondeu ${r.status}`);
        return corpo;
    };

    async function testers() {
        // R531: com o nome, os avisos e o estado «sem_pedido» (conta sem pedido de acesso: não há nada a aprovar)
        const { data: lista, error } = await sb.from('perfis').select('id, nome, email, sistema, estado, canais, avisos, criado').order('criado', { ascending: false });
        if (error) throw error;
        const ul = $('[data-testers]');
        ul.replaceChildren();
        const estados: Record<string, string> = { sem_pedido: 'sem pedido', pendente: 'pendente', aprovado: 'aprovado', revogado: 'revogado' };
        for (const p of (lista ?? []) as { id: string; nome: string | null; email: string; sistema: string; estado: string; canais: string[]; avisos: boolean; criado: string }[]) {
            const texto = document.createElement('span');
            texto.textContent = `${p.nome ? `${p.nome}, ` : ''}${p.email}, ${p.sistema}, ${estados[p.estado] ?? p.estado}, ${p.canais.join('+')}${p.avisos ? '' : ', sem avisos'}, desde ${data(p.criado)}`;
            const acoes: Node[] = [];
            if (p.estado === 'pendente' || p.estado === 'revogado') acoes.push(botao('Aprovar', async () => {
                const { error: e } = await sb.from('perfis').update({ estado: 'aprovado', aprovado: new Date().toISOString() }).eq('id', p.id);
                if (e) throw e;
                await testers();
                // R530: o email de boas-vindas abre-se como rascunho no programa de email do dono, só se ele carregar no link
                const link = Object.assign(document.createElement('a'), { href: emailDeBoasVindas(p.email, p.canais), textContent: 'Escrever-lhe o email de boas-vindas' });
                mensagem.replaceChildren(`${p.email} aprovado: já pode instalar e ligar o computador. `, link);
            }));
            if (p.estado === 'aprovado') acoes.push(botao('Email de boas-vindas', async () => { location.href = emailDeBoasVindas(p.email, p.canais); }));
            if (p.estado === 'aprovado') acoes.push(botao('Revogar', async () => {
                if (!confirm(`Revogar ${p.email}? Os computadores dessa conta ficam desligados já.`)) return;
                await api('/api/dev/revogar', { method: 'POST', body: JSON.stringify({ email: p.email, id: p.id }) });
                const { error: e } = await sb.from('perfis').update({ estado: 'revogado' }).eq('id', p.id);
                if (e) throw e;
                dizer(`${p.email} revogado.`);
                await testers();
            }));
            ul.append(item(texto, ...acoes));
        }
        if (!ul.children.length) ul.append(item('Ainda não há contas.'));
    }

    async function relatosDoDono() {
        const ul = $('[data-relatos-dono]');
        ul.replaceChildren();
        const { data: lista, error } = await sb.from('relatos').select('id, autor, titulo, texto, estado, enviado').neq('estado', 'rascunho').order('enviado', { ascending: false }).limit(100);
        if (error) { ul.append(item('Os relatos ainda não estão disponíveis (falta a migração dos relatos no Supabase).')); return; }
        for (const r of (lista ?? []) as { id: string; titulo: string; texto: string; estado: string; enviado: string }[]) {
            const titulo = document.createElement('strong');
            titulo.textContent = `${r.titulo} (${r.estado === 'visto' ? 'visto' : 'novo'}, ${data(r.enviado)})`;
            const texto = document.createElement('p');
            texto.className = 'texto-relato';
            texto.textContent = r.texto;
            const li = item(titulo, ...(r.estado === 'enviado' ? [botao('Marcar como visto', async () => {
                const { error: e } = await sb.from('relatos').update({ estado: 'visto' }).eq('id', r.id);
                if (e) throw e;
                await relatosDoDono();
            })] : []), texto);
            li.classList.add('com-texto');
            ul.append(li);
        }
        if (!ul.children.length) ul.append(item('Nenhum relato enviado.'));
    }

    async function diagnosticos() {
        const ul = $('[data-diagnosticos]');
        ul.replaceChildren();
        const { diagnosticos: lista } = await api('/api/dev/diagnosticos');
        for (const d of lista as { codigo: string; tester: string; recebido: string; bytes: number }[]) {
            const texto = document.createElement('span');
            texto.textContent = `${d.codigo}, ${d.tester}, ${data(d.recebido)}, ${Math.ceil(d.bytes / 1024)} KB`;
            ul.append(item(texto));
        }
        if (!ul.children.length) ul.append(item('Nenhum diagnóstico guardado.'));
    }

    (async () => {
        const eAdmin = (s: typeof sessao) => (s?.user.app_metadata as { papel?: string } | undefined)?.papel === 'admin';
        let sessao = (await sb.auth.getSession()).data.session;
        // R538: o papel vem no token, que dura uma hora; quem o acabou de receber pede um novo antes de ouvir que não é o dono
        if (sessao && !eAdmin(sessao)) sessao = (await sb.auth.refreshSession()).data.session ?? sessao;
        const { data: nivel } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        const motivo = motivoDaRecusa({ sessao: Boolean(sessao), admin: eAdmin(sessao), nivel: nivel?.currentLevel, seguinte: nivel?.nextLevel });
        if (motivo) return recusar(motivo);
        $('[data-a-carregar]').hidden = true;
        $('[data-painel]').hidden = false;
        await Promise.all([testers(), relatosDoDono(), diagnosticos()]).catch(e => dizer(emPortugues(e), true));
    })().catch(() => recusar());
}
