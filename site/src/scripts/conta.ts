// R521 (D431): a página da conta. Três vistas: entrar (passkey, código por email, palavra-passe), o segundo fator de quem entrou com
// a palavra-passe, e o portal (o acesso, os computadores, a segurança da conta).
// R530: com ?ligar=<código> (o Worker manda /ligar para aqui), o portal abre na confirmação da ligação de um computador.
// R531 (D456 a D460): o portal é um painel com secções, cada uma no seu endereço (#visao, #perfil, #computadores, #relatos,
// #seguranca). A pessoa muda o nome, o sistema e os avisos (pela função atualizar_o_meu_perfil), o email (com um código mandado para o
// email novo) e pede o acesso à beta (pedir_acesso). O dono vê o botão do painel /dev.
import type { Session } from '@supabase/supabase-js';
import { contasAbertas, supabase, emPortugues } from './supabase';
import { iniciais } from './iniciais';

const $ = <T extends HTMLElement = HTMLElement>(seletor: string) => document.querySelector<T>(seletor)!;
const todos = <T extends HTMLElement = HTMLElement>(seletor: string) => [...document.querySelectorAll<T>(seletor)];
const mensagem = $('[data-mensagem]');
const dizer = (texto: string, erro = false) => { mensagem.textContent = texto; mensagem.classList.toggle('erro', erro); };
const vista = (nome: 'entrar' | 'fator' | 'portal' | null) => {
    $('[data-a-carregar]').hidden = true;
    for (const v of todos('[data-vista]')) v.hidden = v.dataset.vista !== nome;
    $('[data-pagina-conta]').classList.toggle('em-painel', nome === 'portal');
    $('[data-titulo-entrar]').hidden = nome === 'portal';
};

// R531: as secções do painel, pelo endereço. O #ligar (de /ligar) abre os computadores.
const SECCOES = ['visao', 'perfil', 'computadores', 'relatos', 'seguranca'];
function mostrarSeccao(pedida = location.hash.slice(1), focar = false) {
    const nome = pedida === 'ligar' ? 'computadores' : SECCOES.includes(pedida) ? pedida : 'visao';
    for (const s of todos('[data-seccao]')) s.hidden = s.dataset.seccao !== nome;
    for (const a of todos<HTMLAnchorElement>('[data-ir]')) {
        if (a.dataset.ir === nome) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    if (focar) $(`[data-seccao="${nome}"] h2`).focus({ preventScroll: true });
}
addEventListener('hashchange', () => { mostrarSeccao(undefined, true); scrollTo({ top: 0 }); });
for (const h of todos('[data-seccao] > h2')) h.tabIndex = -1;
/** Corre uma ação com o botão desligado, e diz o erro em português. */
async function acao(botao: HTMLButtonElement | null, fazer: () => Promise<void>) {
    if (botao) botao.disabled = true;
    dizer('');
    try { await fazer(); } catch (e) { dizer(emPortugues(e), true); } finally { if (botao) botao.disabled = false; }
}
const falhou = (erro: unknown) => { if (erro) throw erro; };
const dataEHora = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-PT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '');
const data = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

if (!contasAbertas) {
    $('[data-a-carregar]').hidden = true;
    $('[data-sem-contas]').hidden = false;
} else {
    const sb = supabase();

    /** Decide a vista pela sessão: sem sessão, entrar; com palavra-passe e o segundo fator por confirmar, o fator; senão o portal. */
    const pedidoDeLigacao = new URLSearchParams(location.search).get('ligar');
    async function abrir(sessao: Session | null) {
        if (!sessao) {
            $('[data-ligar-depois]').hidden = pedidoDeLigacao === null;
            return vista('entrar');
        }
        const { data: nivel } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (nivel && nivel.nextLevel === 'aal2' && nivel.currentLevel !== 'aal2') {
            vista('fator');
            $<HTMLInputElement>('#codigo-fator').focus();
            return;
        }
        vista('portal');
        await portal(sessao);
    }

    // Entrar com passkey.
    $<HTMLButtonElement>('[data-passkey-entrar]').addEventListener('click', ev => acao(ev.currentTarget as HTMLButtonElement, async () => {
        const { data: d, error } = await sb.auth.signInWithPasskey();
        falhou(error);
        await abrir(d?.session ?? (await sb.auth.getSession()).data.session);
    }));

    // Código por email: primeiro pede-se, depois confirma-se. Só para contas que já existem (a inscrição cria-as).
    const formCodigo = $<HTMLFormElement>('[data-form-codigo]');
    formCodigo.addEventListener('submit', ev => {
        ev.preventDefault();
        const email = $<HTMLInputElement>('#email-codigo').value.trim().toLowerCase();
        const passo = $('[data-passo-codigo]');
        const botao = $<HTMLButtonElement>('[data-botao-codigo]');
        acao(botao, async () => {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('escreve um email válido');
            if (passo.hidden) {
                const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
                falhou(error);
                passo.hidden = false;
                botao.textContent = 'Entrar';
                $<HTMLInputElement>('#codigo').focus();
                dizer(`Enviámos um código para ${email}. Vê também o spam.`);
                return;
            }
            const codigo = $<HTMLInputElement>('#codigo').value.replace(/\D/g, '');
            if (!/^\d{6}$/.test(codigo)) throw new Error('o código tem 6 algarismos');
            const { data: d, error } = await sb.auth.verifyOtp({ email, token: codigo, type: 'email' });
            falhou(error);
            await abrir(d.session);
        });
    });

    // Palavra-passe, seguida do segundo fator.
    $<HTMLFormElement>('[data-form-palavra]').addEventListener('submit', ev => {
        ev.preventDefault();
        const form = ev.currentTarget as HTMLFormElement;
        acao(form.querySelector('button'), async () => {
            const { data: d, error } = await sb.auth.signInWithPassword({ email: $<HTMLInputElement>('#email-palavra').value.trim().toLowerCase(), password: $<HTMLInputElement>('#palavra').value });
            falhou(error);
            $<HTMLInputElement>('#palavra').value = '';
            await abrir(d.session);
        });
    });
    $<HTMLFormElement>('[data-form-fator]').addEventListener('submit', ev => {
        ev.preventDefault();
        const form = ev.currentTarget as HTMLFormElement;
        acao(form.querySelector('button'), async () => {
            const { data: fatores, error: e1 } = await sb.auth.mfa.listFactors();
            falhou(e1);
            const totp = fatores?.totp?.[0];
            if (!totp) throw new Error('esta conta não tem o segundo fator ativo: entra com a passkey ou o código por email');
            const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: totp.id, code: $<HTMLInputElement>('#codigo-fator').value.replace(/\D/g, '') });
            falhou(error);
            await abrir((await sb.auth.getSession()).data.session);
        });
    });

    /** O portal: o perfil (lido com a sessão; as regras da base de dados só deixam ver o próprio), as passkeys e o segundo fator. */
    type Perfil = { nome: string | null; email: string; estado: string; canais: string[]; sistema: string; avisos: boolean; criado: string };
    let perfilAtual: Perfil | null = null;

    async function portal(sessao: Session) {
        if (pedidoDeLigacao !== null) history.replaceState(null, '', `${location.pathname}${location.search}#computadores`);
        mostrarSeccao();
        const admin = (sessao.user.app_metadata as { papel?: string } | undefined)?.papel === 'admin';
        $('[data-so-dono]').hidden = !admin; // só o atalho: o /dev confere o papel e o segundo fator
        const { data: perfil, error } = await sb.from('perfis').select('nome, email, estado, canais, sistema, avisos, criado').eq('id', sessao.user.id).maybeSingle();
        if (error) dizer(emPortugues(error), true);
        perfilAtual = (perfil as Perfil | null) ?? null;
        mostrarPerfil(sessao);
        const estados: Record<string, string> = { sem_pedido: 'Sem pedido', pendente: 'À espera de aprovação', aprovado: 'Aprovado', revogado: 'Revogado' };
        const p = perfilAtual;
        $('[data-estado]').textContent = p ? (estados[p.estado] ?? p.estado) : '—';
        $('[data-canais]').textContent = p?.estado === 'aprovado' ? p.canais.join(', ') : '—';
        $('[data-sistema]').textContent = p ? (p.sistema === 'mac' ? 'macOS' : 'Linux') : '—';
        $('[data-sem-pedido]').hidden = p?.estado !== 'sem_pedido';
        $('[data-pendente]').hidden = p?.estado !== 'pendente';
        $('[data-revogado]').hidden = p?.estado !== 'revogado';
        const aprovado = p?.estado === 'aprovado';
        $('[data-instalar]').hidden = !aprovado;
        $('[data-computadores]').hidden = !aprovado;
        $('[data-computadores-sem-acesso]').hidden = aprovado;
        versaoMaisRecente(aprovado && p.canais.includes('nightly'));
        if (aprovado) await computadores(); else $('[data-n-computadores]').textContent = '0';
        if (aprovado && pedidoDeLigacao !== null) {
            const campo = $<HTMLInputElement>('#codigo-ligar');
            campo.value = pedidoDeLigacao;
            campo.focus();
            if (pedidoDeLigacao) await verLigacao();
        }
        if (!aprovado && pedidoDeLigacao !== null) dizer('O teu acesso ainda não foi aprovado: quando for, podes ligar o computador.', true);
        await relatos();
        await seguranca();
    }

    /** O nome e o email no painel, e o formulário do perfil. */
    function mostrarPerfil(sessao: Session) {
        const p = perfilAtual;
        const email = sessao.user.email ?? p?.email ?? '';
        const nome = p?.nome ?? '';
        $('[data-nome-lado]').textContent = nome || 'A tua conta';
        $('[data-email]').textContent = email;
        $('[data-email-perfil]').textContent = email;
        $('[data-avatar]').textContent = iniciais(nome, email);
        $('[data-ola]').textContent = nome ? `Olá, ${nome.split(' ')[0]}` : 'Olá';
        $('[data-sem-nome]').hidden = Boolean(nome);
        $<HTMLInputElement>('#perfil-nome').value = nome;
        for (const r of todos<HTMLInputElement>('[data-form-perfil] [name="sistema"]')) r.checked = r.value === p?.sistema;
        $<HTMLInputElement>('[data-form-perfil] [name="avisos"]').checked = p?.avisos ?? true;
        $('[data-membro-desde]').textContent = p ? `Tens conta desde ${data(p.criado)}.` : '';
        // o topo lê o nome dos metadados da sessão: acerta-os se o perfil tiver outro (as contas da R521 não o tinham lá)
        if (nome && (sessao.user.user_metadata as { nome?: string } | undefined)?.nome !== nome) sb.auth.updateUser({ data: { nome } }).catch(() => {});
    }

    /** A versão mais recente do canal (o latest.json é público). */
    async function versaoMaisRecente(nightly: boolean) {
        try {
            const r = await fetch(`/${nightly ? 'nightly' : 'beta'}/latest.json`, { cache: 'no-store' });
            if (!r.ok) return;
            const { versao } = await r.json();
            if (typeof versao === 'string' && /^[\w.-]{1,60}$/.test(versao)) $('[data-versao]').textContent = versao;
        } catch { /* fica o traço */ }
    }

    // Pedir o acesso à beta (só a partir de «sem pedido»); o dono recebe o aviso.
    $<HTMLButtonElement>('[data-pedir-acesso]').addEventListener('click', ev => acao(ev.currentTarget as HTMLButtonElement, async () => {
        const { error } = await sb.rpc('pedir_acesso');
        falhou(error);
        const sessao = (await sb.auth.getSession()).data.session;
        await fetch('/api/conta/inscrita', { method: 'POST', headers: { authorization: `Bearer ${sessao?.access_token}` } }).catch(() => {});
        if (sessao) await portal(sessao);
        dizer('Pedido enviado. Recebes um email quando for aprovado.');
    }));

    // O perfil: o nome, o sistema e os avisos.
    $<HTMLFormElement>('[data-form-perfil]').addEventListener('submit', ev => {
        ev.preventDefault();
        const form = ev.currentTarget as HTMLFormElement;
        acao(form.querySelector('button'), async () => {
            const campos = new FormData(form);
            const nome = String(campos.get('nome') ?? '').replace(/\s+/g, ' ').trim();
            if (!nome) throw new Error('escreve o teu nome');
            const sistema = String(campos.get('sistema') ?? '');
            if (sistema !== 'mac' && sistema !== 'linux') throw new Error('escolhe o sistema onde usas o sniper');
            const { error } = await sb.rpc('atualizar_o_meu_perfil', { p_nome: nome, p_sistema: sistema, p_avisos: campos.get('avisos') === 'sim' });
            falhou(error);
            await sb.auth.updateUser({ data: { nome } }); // para o topo mostrar o nome
            const sessao = (await sb.auth.getSession()).data.session;
            if (perfilAtual) Object.assign(perfilAtual, { nome, sistema, avisos: campos.get('avisos') === 'sim' });
            if (sessao) mostrarPerfil(sessao);
            $('[data-sistema]').textContent = sistema === 'mac' ? 'macOS' : 'Linux';
            dizer('Perfil guardado.');
        });
    });

    // Mudar o email: o código vai para o email novo; confirmado, o perfil acompanha (na base de dados) e o email antigo recebe um aviso.
    let emailPedido = '';
    $<HTMLFormElement>('[data-form-email]').addEventListener('submit', ev => {
        ev.preventDefault();
        const passo = $('[data-passo-email]');
        const botao = $<HTMLButtonElement>('[data-botao-email]');
        acao(botao, async () => {
            const email = $<HTMLInputElement>('#email-novo').value.trim().toLowerCase();
            if (passo.hidden || email !== emailPedido) {
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('escreve um email válido');
                const { error } = await sb.auth.updateUser({ email });
                falhou(error);
                emailPedido = email;
                passo.hidden = false;
                botao.textContent = 'Confirmar o email novo';
                $<HTMLInputElement>('#codigo-email').focus();
                dizer(`Enviámos um código para ${email}. Vê também o spam.`);
                return;
            }
            const codigo = $<HTMLInputElement>('#codigo-email').value.replace(/\D/g, '');
            if (!/^\d{6}$/.test(codigo)) throw new Error('o código tem 6 algarismos');
            const { data: d, error } = await sb.auth.verifyOtp({ email: emailPedido, token: codigo, type: 'email_change' });
            falhou(error);
            passo.hidden = true;
            botao.textContent = 'Enviar código';
            $<HTMLInputElement>('#email-novo').value = '';
            $<HTMLInputElement>('#codigo-email').value = '';
            const sessao = d.session ?? (await sb.auth.refreshSession()).data.session;
            if (sessao) { if (perfilAtual) perfilAtual.email = sessao.user.email ?? emailPedido; mostrarPerfil(sessao); }
            dizer(`A tua conta passou a usar ${emailPedido}.`);
            emailPedido = '';
        });
    });

    // R526 (item 12): os relatos, com rascunhos. Escrever é só pelas funções do Supabase (guardar_rascunho, enviar_relato,
    // apagar_rascunho), que confirmam a sessão; o Worker avisa o dono de um relato enviado.
    let relatoAberto: string | null = null;
    const RASCUNHO_LOCAL = 'sniper-relato-rascunho';
    const campoTitulo = $<HTMLInputElement>('#relato-titulo');
    const campoTexto = $<HTMLTextAreaElement>('#relato-texto');
    const abrirRelato = (id: string | null, titulo = '', texto = '') => {
        relatoAberto = id;
        campoTitulo.value = titulo;
        campoTexto.value = texto;
        $('[data-relato-novo]').hidden = id === null;
    };
    // o que se escreve fica também neste browser, para não se perder antes de guardar
    const lembrar = () => { try { localStorage.setItem(RASCUNHO_LOCAL, JSON.stringify({ id: relatoAberto, titulo: campoTitulo.value, texto: campoTexto.value })); } catch { /* sem armazenamento */ } };
    campoTitulo.addEventListener('input', lembrar);
    campoTexto.addEventListener('input', lembrar);
    try {
        const local = JSON.parse(localStorage.getItem(RASCUNHO_LOCAL) || 'null');
        if (local && (local.titulo || local.texto)) abrirRelato(local.id ?? null, String(local.titulo ?? ''), String(local.texto ?? ''));
    } catch { /* nada guardado */ }
    const esquecer = () => { try { localStorage.removeItem(RASCUNHO_LOCAL); } catch { /* sem armazenamento */ } };

    async function relatos() {
        const { data: lista, error } = await sb.from('relatos').select('id, titulo, texto, estado, atualizado').order('atualizado', { ascending: false }).limit(50);
        const ul = $('[data-relatos]');
        ul.replaceChildren();
        if (error) { const li = document.createElement('li'); li.textContent = 'Os relatos ainda não estão disponíveis.'; ul.append(li); return; }
        const estados: Record<string, string> = { rascunho: 'rascunho', enviado: 'enviado', visto: 'visto pelo dono' };
        for (const r of (lista ?? []) as { id: string; titulo: string; texto: string; estado: string; atualizado: string }[]) {
            const li = document.createElement('li');
            const nome = document.createElement('span');
            nome.textContent = `${r.titulo || '(sem título)'}, ${estados[r.estado] ?? r.estado}, ${data(r.atualizado)}`;
            li.append(nome);
            if (r.estado === 'rascunho') {
                const editar = document.createElement('button');
                editar.type = 'button'; editar.className = 'ligacao'; editar.textContent = 'Continuar';
                editar.addEventListener('click', () => { abrirRelato(r.id, r.titulo, r.texto); campoTitulo.focus(); });
                const apagar = document.createElement('button');
                apagar.type = 'button'; apagar.className = 'ligacao'; apagar.textContent = 'Apagar';
                apagar.addEventListener('click', () => acao(apagar, async () => {
                    if (!confirm('Apagar este rascunho?')) return;
                    const { error: e } = await sb.rpc('apagar_rascunho', { p_id: r.id });
                    falhou(e);
                    if (relatoAberto === r.id) { abrirRelato(null); esquecer(); }
                    await relatos();
                }));
                li.append(' ', editar, ' ', apagar);
            }
            ul.append(li);
        }
        $('[data-n-relatos]').textContent = String((lista ?? []).filter((r: { estado: string }) => r.estado !== 'rascunho').length);
        if (!ul.children.length) { const li = document.createElement('li'); li.textContent = 'Ainda não enviaste nenhum.'; ul.append(li); }
    }

    async function guardarRelato(): Promise<string> {
        const { data: id, error } = await sb.rpc('guardar_rascunho', { p_id: relatoAberto, p_titulo: campoTitulo.value.trim(), p_texto: campoTexto.value.trim() });
        falhou(error);
        abrirRelato(id as string, campoTitulo.value, campoTexto.value);
        lembrar();
        return id as string;
    }
    $<HTMLFormElement>('[data-form-relato]').addEventListener('submit', ev => {
        ev.preventDefault();
        acao($<HTMLButtonElement>('[data-relato-guardar]'), async () => {
            if (!campoTitulo.value.trim() && !campoTexto.value.trim()) throw new Error('escreve alguma coisa antes de guardar');
            await guardarRelato();
            dizer('Rascunho guardado.');
            await relatos();
        });
    });
    $<HTMLButtonElement>('[data-relato-enviar]').addEventListener('click', ev => acao(ev.currentTarget as HTMLButtonElement, async () => {
        if (!campoTitulo.value.trim() || !campoTexto.value.trim()) throw new Error('o relato precisa de título e de texto');
        const id = await guardarRelato();
        const { error } = await sb.rpc('enviar_relato', { p_id: id });
        falhou(error);
        const token = (await sb.auth.getSession()).data.session?.access_token;
        await fetch('/api/relato', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null);
        abrirRelato(null);
        esquecer();
        dizer('Relato enviado. Obrigado!');
        await relatos();
    }));
    $<HTMLButtonElement>('[data-relato-novo]').addEventListener('click', () => { abrirRelato(null); esquecer(); campoTitulo.focus(); });

    async function seguranca() {
        const { data: lista } = await sb.auth.passkey.list();
        const passkeys = (lista as { id: string; friendly_name?: string; created_at: string; last_used_at?: string }[] | null) ?? [];
        const ul = $('[data-passkeys]');
        ul.replaceChildren();
        for (const p of passkeys) {
            const li = document.createElement('li');
            const texto = document.createElement('span');
            texto.textContent = `${p.friendly_name || 'Passkey'}: criada a ${data(p.created_at)}${p.last_used_at ? `, usada a ${data(p.last_used_at)}` : ''}`;
            const apagar = document.createElement('button');
            apagar.type = 'button';
            apagar.className = 'secundario pequeno';
            apagar.textContent = 'Apagar';
            apagar.addEventListener('click', () => acao(apagar, async () => {
                if (passkeys.length === 1 && !confirm('É a tua única passkey. Depois disto, entras com o código por email. Apagar?')) return;
                const { error } = await sb.auth.passkey.delete({ passkeyId: p.id });
                falhou(error);
                dizer('Passkey apagada.');
                await seguranca();
            }));
            li.append(texto, apagar);
            ul.append(li);
        }
        if (!passkeys.length) {
            const li = document.createElement('li');
            li.textContent = 'Ainda não tens nenhuma.';
            ul.append(li);
        }
        $('[data-convite-passkey]').hidden = passkeys.length > 0;

        const { data: fatores } = await sb.auth.mfa.listFactors();
        const ativo = (fatores?.totp ?? []).length > 0;
        $('[data-fator-estado]').textContent = ativo
            ? 'Ativo: quem entrar com a palavra-passe tem de dar também o código da aplicação de autenticação.'
            : 'Desligado. É preciso para entrar com palavra-passe e, na conta do dono, para abrir o painel.';
        $('[data-fator-ativar]').hidden = ativo;
        $('[data-palavra-sem-fator]').hidden = ativo;
        $('[data-form-palavra-nova]').hidden = !ativo;
    }

    for (const b of todos<HTMLButtonElement>('[data-passkey-nova]')) {
        b.addEventListener('click', () => acao(b, async () => {
            const { error } = await sb.auth.registerPasskey();
            falhou(error);
            dizer('Passkey criada. Da próxima vez, entra com ela.');
            await seguranca();
        }));
    }

    // R530: um pedido ao Worker com a sessão; o erro dele vem em português.
    async function worker(metodo: string, caminho: string, corpo?: unknown) {
        const token = (await sb.auth.getSession()).data.session?.access_token;
        const r = await fetch(caminho, {
            method: metodo,
            headers: { authorization: `Bearer ${token}`, ...(corpo === undefined ? {} : { 'content-type': 'application/json' }) },
            ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) })
        });
        const resposta = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(resposta.erro ?? `o site respondeu ${r.status}`);
        return resposta;
    }

    // Ligar um computador: primeiro vê-se o nome dele (para saber o que se confirma), depois confirma-se.
    let codigoVisto = '';
    const campoLigar = $<HTMLInputElement>('#codigo-ligar');
    const botaoLigar = $<HTMLButtonElement>('[data-botao-ligar]');
    const nomeLigar = $('[data-ligar-nome]');
    const reporLigar = () => { codigoVisto = ''; nomeLigar.hidden = true; botaoLigar.textContent = 'Ver o computador'; };
    campoLigar.addEventListener('input', reporLigar);
    async function verLigacao() {
        const r = await worker('POST', '/api/ligar/ver', { codigo: campoLigar.value });
        codigoVisto = r.codigo;
        campoLigar.value = r.codigo;
        nomeLigar.textContent = `Computador: ${r.nome}. Pedido a ${dataEHora(r.criado)}.`;
        nomeLigar.hidden = false;
        botaoLigar.textContent = 'Ligar este computador';
    }
    $<HTMLFormElement>('[data-form-ligar]').addEventListener('submit', ev => {
        ev.preventDefault();
        acao(botaoLigar, async () => {
            if (!codigoVisto) return verLigacao();
            const r = await worker('POST', '/api/ligar/confirmar', { codigo: codigoVisto });
            reporLigar();
            campoLigar.value = '';
            history.replaceState(null, '', `${location.pathname}#computadores`);
            dizer(`${r.nome} está ligado à tua conta. Volta ao Terminal: o sniper continua sozinho.`);
            await computadores();
        });
    });

    // Os computadores ligados à conta, cada um com «Desligar».
    async function computadores() {
        const ul = $('[data-dispositivos]');
        let lista: { id: string; nome: string; criado: string; usado: string | null }[] = [];
        try { lista = (await worker('GET', '/api/conta/dispositivos')).dispositivos ?? []; } catch (e) {
            ul.replaceChildren(Object.assign(document.createElement('li'), { textContent: `Não foi possível ver os teus computadores: ${emPortugues(e)}` }));
            return;
        }
        ul.replaceChildren();
        $('[data-n-computadores]').textContent = String(lista.length);
        for (const d of lista) {
            const li = document.createElement('li');
            const texto = document.createElement('span');
            texto.textContent = `${d.nome}: ligado a ${data(d.criado)}, ${d.usado ? `última atualização a ${dataEHora(d.usado)}` : 'ainda sem atualizações'}`;
            const desligar = document.createElement('button');
            desligar.type = 'button';
            desligar.className = 'secundario pequeno';
            desligar.textContent = 'Desligar';
            desligar.addEventListener('click', () => acao(desligar, async () => {
                if (!confirm(`Desligar ${d.nome}? Deixa de receber versões novas até o voltares a ligar com sniper entrar.`)) return;
                await worker('DELETE', `/api/conta/dispositivos?id=${encodeURIComponent(d.id)}`);
                dizer(`${d.nome} foi desligado.`);
                await computadores();
            }));
            li.append(texto, desligar);
            ul.append(li);
        }
        if (!lista.length) ul.append(Object.assign(document.createElement('li'), { textContent: 'Ainda não ligaste nenhum. Instala o sniper com o comando da Visão geral.' }));
    }

    // O segundo fator (TOTP).
    let fatorNovo = '';
    $<HTMLButtonElement>('[data-fator-ativar]').addEventListener('click', ev => acao(ev.currentTarget as HTMLButtonElement, async () => {
        // R538: um segundo fator deixado a meio impedia de começar outro; só se apagam os que nunca se confirmaram
        const { data: existentes, error: e0 } = await sb.auth.mfa.listFactors();
        falhou(e0);
        for (const f of (existentes?.all ?? []).filter(x => x.status === 'unverified')) falhou((await sb.auth.mfa.unenroll({ factorId: f.id })).error);
        const { data: d, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `sniper ${new Date().toISOString().slice(0, 10)}` });
        falhou(error);
        fatorNovo = d!.id;
        const svg = new DOMParser().parseFromString(decodeURIComponent(d!.totp.qr_code.replace(/^[^<]*/, '')), 'image/svg+xml').documentElement;
        for (const perigoso of svg.querySelectorAll('script, foreignObject')) perigoso.remove();
        $('[data-qr]').replaceChildren(document.importNode(svg, true));
        $('[data-segredo]').textContent = d!.totp.secret;
        $('[data-fator-novo]').hidden = false;
        $<HTMLInputElement>('#codigo-fator-novo').focus();
    }));
    $<HTMLFormElement>('[data-form-fator-novo]').addEventListener('submit', ev => {
        ev.preventDefault();
        const form = ev.currentTarget as HTMLFormElement;
        acao(form.querySelector('button'), async () => {
            const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: fatorNovo, code: $<HTMLInputElement>('#codigo-fator-novo').value.replace(/\D/g, '') });
            falhou(error);
            $('[data-fator-novo]').hidden = true;
            dizer('Segundo fator ativo.');
            await seguranca();
        });
    });

    $<HTMLFormElement>('[data-form-palavra-nova]').addEventListener('submit', ev => {
        ev.preventDefault();
        const form = ev.currentTarget as HTMLFormElement;
        acao(form.querySelector('button'), async () => {
            const campo = $<HTMLInputElement>('#palavra-nova');
            if (campo.value.length < 12) throw new Error('a palavra-passe precisa de 12 caracteres ou mais');
            const { error } = await sb.auth.updateUser({ password: campo.value });
            falhou(error);
            campo.value = '';
            dizer('Palavra-passe guardada.');
        });
    });

    $<HTMLButtonElement>('[data-sair]').addEventListener('click', ev => acao(ev.currentTarget as HTMLButtonElement, async () => {
        await sb.auth.signOut({ scope: 'local' });
        vista('entrar');
        dizer('Sessão terminada.');
    }));
    $<HTMLButtonElement>('[data-sair-todos]').addEventListener('click', ev => acao(ev.currentTarget as HTMLButtonElement, async () => {
        const { error } = await sb.auth.signOut({ scope: 'global' });
        falhou(error);
        vista('entrar');
        dizer('Sessão terminada em todos os dispositivos.');
    }));
    $<HTMLButtonElement>('[data-apagar]').addEventListener('click', ev => acao(ev.currentTarget as HTMLButtonElement, async () => {
        if (!confirm('Apagar a tua conta? Os teus computadores ficam desligados e os teus dados apagam-se. Não se pode desfazer.')) return;
        const token = (await sb.auth.getSession()).data.session?.access_token;
        const r = await fetch('/api/conta', { method: 'DELETE', headers: { authorization: `Bearer ${token}` } });
        const corpo = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(corpo.erro ?? `o site respondeu ${r.status}`);
        await sb.auth.signOut({ scope: 'local' });
        vista('entrar');
        dizer('A tua conta foi apagada.');
    }));

    sb.auth.getSession().then(({ data: d }) => abrir(d.session)).catch(e => { vista('entrar'); dizer(emPortugues(e), true); });
}
