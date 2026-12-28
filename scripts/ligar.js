'use strict';
// R530 (o dono: «Temos que rever todo o sistema de acesso às betas», «Avança com tudo»): a ligação deste computador à conta do tester.
// O `sniper entrar` (e o instalador, em bash) pede uma ligação ao site, mostra um código curto, abre a página /ligar e espera que a
// pessoa o confirme na conta dela. A ligação fica em ~/.config/sniper/acesso.json ({ canal, token }), só legível pelo dono, e nunca se
// mostra nem vai para a linha de comandos. Até à R529 era uma chave pessoal copiada à mão ({ canal, chave }): o `sniper atualizar`
// troca-a sozinho pela ligação deste computador, e a chave deixa de valer.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SEGREDO = /^[A-Za-z0-9_-]{20,200}$/;
const CANAIS = ['beta', 'nightly'];

/** @param {string} casa */
const caminhoDoAcesso = casa => path.join(casa, '.config', 'sniper', 'acesso.json');

/**
 * O canal e a ligação (ou, na transição, a chave antiga) de um beta tester. Sem ficheiro, é a stable (null). Um ficheiro que não se
 * percebe não se usa: diz-se, em vez de cair em silêncio para a stable.
 * @param {string} casa @returns {{ canal: 'beta' | 'nightly', token?: string, chave?: string, segredo: string } | null}
 */
function lerAcesso(casa) {
    const f = caminhoDoAcesso(casa);
    if (!fs.existsSync(f)) return null;
    let j;
    try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { j = null; }
    const segredo = j?.token ?? j?.chave;
    if (!j || !CANAIS.includes(j.canal) || typeof segredo !== 'string' || !SEGREDO.test(segredo)) {
        throw new Error(`o ${f} (a ligação deste computador à beta) não se percebe: corre «sniper entrar» para o ligar outra vez, ou apaga-o para voltares à versão stable.`);
    }
    return j.token ? { canal: j.canal, token: j.token, segredo } : { canal: j.canal, chave: j.chave, segredo };
}

/** Guarda a ligação: a pasta e o ficheiro só para o dono, escrito por inteiro (um temporário e depois o nome). @param {string} casa @param {{ canal: string, token: string }} a */
function guardarAcesso(casa, { canal, token }) {
    const f = caminhoDoAcesso(casa);
    fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
    fs.chmodSync(path.dirname(f), 0o700);
    const temporario = `${f}.${process.pid}.tmp`;
    fs.writeFileSync(temporario, `${JSON.stringify({ canal, token })}\n`, { mode: 0o600, flag: 'wx' });
    fs.renameSync(temporario, f);
    fs.chmodSync(f, 0o600);
}

/** O nome com que o computador aparece na conta: o do sistema, sem o «.local». @param {string} [nome] */
const nomeDoComputador = (nome = os.hostname()) => String(nome).replace(/\.local$/i, '').trim().slice(0, 60) || 'computador';

/**
 * Um pedido JSON ao site. @param {string} url
 * @param {{ metodo?: string, cabecalhos?: Record<string, string>, corpo?: unknown }} [op] @returns {Promise<{ status: number, corpo: any }>}
 */
async function pedirJsonReal(url, { metodo = 'GET', cabecalhos = {}, corpo } = {}) {
    const r = await fetch(url, {
        method: metodo, signal: AbortSignal.timeout(30_000),
        headers: { ...cabecalhos, ...(corpo === undefined ? {} : { 'content-type': 'application/json' }) },
        ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) })
    });
    let json = {};
    try { json = JSON.parse(await r.text()); } catch { /* sem corpo */ }
    return { status: r.status, corpo: json };
}

/** Abre a página no browser; se não houver browser, a pessoa abre-a à mão (o endereço está escrito). @param {string} url */
function abrirReal(url) {
    if (process.env.NODE_TEST_CONTEXT) throw new Error('abrir o browser a sério não se faz dentro de um teste: passa a opção abrir');
    const { spawn } = require('node:child_process');
    const comando = process.platform === 'darwin' ? 'open' : process.platform === 'linux' ? 'xdg-open' : null;
    if (!comando) return;
    try { spawn(comando, [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* abre-se à mão */ }
}

/**
 * Liga este computador à conta do tester: o pedido, o código, a espera pela confirmação e a ligação guardada.
 * @param {{ base: string, casa?: string, canal?: string, nome?: string, pedir?: typeof pedirJsonReal, abrir?: (url: string) => void,
 *   esperar?: (ms: number) => Promise<void>, escrever?: (t: string) => void }} p
 * @returns {Promise<{ canal: string, canais: string[] }>}
 */
async function ligarComputador({ base, casa = os.homedir(), canal = 'beta', nome = nomeDoComputador(), pedir = pedirJsonReal, abrir = abrirReal,
    esperar = ms => new Promise(r => setTimeout(r, ms)), escrever = t => console.log(t) }) {
    const p = await pedir(`${base}/api/ligar/pedido`, { metodo: 'POST', corpo: { nome } });
    if (p.status !== 201 || typeof p.corpo?.pedido !== 'string') throw new Error(`o site não aceitou o pedido de ligação (${p.status}): ${p.corpo?.erro || 'tenta daqui a pouco'}.`);
    const { codigo, pedido, url } = p.corpo;
    const intervalo = Math.max(1, Number(p.corpo.intervalo) || 3) * 1000;
    const voltas = Math.ceil((Number(p.corpo.expira) || 600) * 1000 / intervalo);
    escrever('');
    escrever(`Para ligar este computador (${nome}) à tua conta de beta tester, abre ${url}`);
    escrever(`e confirma o código:  ${codigo}`);
    escrever('');
    escrever('A página abre no browser. À espera da confirmação (o código vale 10 minutos)...');
    try { abrir(url); } catch (err) { if (process.env.NODE_TEST_CONTEXT) throw err; }
    let semResposta = false;
    for (let i = 0; i < voltas; i++) {
        await esperar(intervalo);
        // R564: a espera dura minutos; um corte de rede ou um erro passageiro do site não a anula
        const t = await pedir(`${base}/api/ligar/token`, { metodo: 'POST', corpo: { pedido } }).catch(() => ({ status: 0, corpo: null }));
        semResposta = t.status === 0 || t.status === 429 || t.status >= 500;
        if (t.status === 202 || semResposta) continue;
        if (t.status === 201 && typeof t.corpo?.token === 'string' && SEGREDO.test(t.corpo.token)) {
            const canais = Array.isArray(t.corpo.canais) ? t.corpo.canais.map(String) : ['beta'];
            const final = canais.includes(canal) ? canal : 'beta';
            guardarAcesso(casa, { canal: final, token: t.corpo.token });
            if (final !== canal) escrever(`A tua conta não tem as nightlies: este computador ficou ligado ao canal beta.`);
            escrever(`Ligado. Este computador recebe as versões do canal ${final}.`);
            return { canal: final, canais };
        }
        if (t.status === 404) break;
        throw new Error(`o site respondeu ${t.status} à espera da confirmação: ${t.corpo?.erro || 'sem explicação'}. Corre «sniper entrar» outra vez.`);
    }
    if (semResposta) throw new Error('o site deixou de responder antes de o código ser confirmado. Confirma a ligação à internet e corre «sniper entrar» outra vez.');
    throw new Error('o código passou dos 10 minutos sem ser confirmado. Corre «sniper entrar» outra vez.');
}

/**
 * Troca a chave antiga (R514 a R529) pela ligação deste computador; a chave deixa de valer.
 * @param {{ base: string, casa: string, acesso: { canal: 'beta' | 'nightly', chave?: string }, nome?: string, pedir?: typeof pedirJsonReal }} p
 * @returns {Promise<{ canal: 'beta' | 'nightly', token: string, segredo: string }>}
 */
async function trocarChaveAntiga({ base, casa, acesso, nome = nomeDoComputador(), pedir = pedirJsonReal }) {
    const r = await pedir(`${base}/api/ligar/trocar`, { metodo: 'POST', cabecalhos: { authorization: `Bearer ${acesso.chave}` }, corpo: { nome } });
    if (r.status !== 201 || typeof r.corpo?.token !== 'string' || !SEGREDO.test(r.corpo.token)) {
        throw new Error(`a tua chave antiga do canal ${acesso.canal} já não vale${r.corpo?.erro ? ` (${r.corpo.erro})` : ''}. Liga este computador à tua conta com «sniper entrar».`);
    }
    guardarAcesso(casa, { canal: acesso.canal, token: r.corpo.token });
    return { canal: acesso.canal, token: r.corpo.token, segredo: r.corpo.token };
}

module.exports = { lerAcesso, guardarAcesso, nomeDoComputador, ligarComputador, trocarChaveAntiga, pedirJsonReal, caminhoDoAcesso };
