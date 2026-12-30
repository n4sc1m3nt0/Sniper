// R591 (D526): limpa as configurações desta instalação, com ou sem as credenciais. Só sai o que está na lista. Ficam sempre os registos, os relatórios, as evidências das gravações, as agendas em
// `calendarios/` e a ligação deste computador à conta do sniper (sem ela não há atualizações). Perto da hora H, ou com a conta em uso, nada se toca.
// A ordem conta: primeiro desliga-se a automação (os despertares cancelam-se pelo que o `config.json` diz), depois o `.env` volta à simulação, e só então se apaga.
// Nenhum erro traz o conteúdo de um ficheiro: só um código.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { reporEnv } from './escrever-env.js';
import { ETIQUETA, pedidoDoSistema, remover } from './automacao.js';

const requerer = createRequire(import.meta.url);
const { agendadorAtivo, caminhoDaSessao, donoVivo, filhoOrfaoDaSessao } = requerer('../../src/lock.js');
const { faseDe } = requerer('../../src/maquinaEstados.js');
const { ETIQUETA: ETIQUETA_DIARIA, desativar } = requerer('../../src/verificacaoDiaria.js');
const { aberturaPerto } = requerer('../../scripts/atualizar.js');

export class ErroDaLimpeza extends Error {
    /** @param {'hora-h' | 'conta-em-uso' | 'agendador' | 'automacao' | 'env'} codigo @param {boolean} [desligada] o arranque automático já tinha sido desativado quando a limpeza parou */
    constructor(codigo, desligada = false) { super(`Limpeza das configurações: ${codigo}`); this.codigo = codigo; this.desligada = desligada; }
}

const CONFIGURACOES = ['config.json', 'config.proposto.json', 'configs', 'agendador.estado.json', 'ao-vivo.json', 'prontidao.estado.json', 'boas-vindas.vistas', 'retratos'];
const ha = caminho => Boolean(fs.lstatSync(caminho, { throwIfNoEntry: false }));

/** Os parâmetros do sistema real; os testes passam os seus. @param {Record<string, any>} [extra] */
const doSistema = (extra = {}) => ({
    raiz: process.cwd(), casa: homedir(), plataforma: process.platform, agora: () => new Date(), esperaMs: 8000,
    removerAutomacao: () => remover(pedidoDoSistema()), desativarVerificacao: () => desativar(), ...extra
});

/** O agente do macOS com esta etiqueta arranca esta instalação? O de outra pasta não é desta limpeza. */
function agenteDaqui({ plataforma, casa, raiz }, etiqueta) {
    if (plataforma !== 'darwin') return false;
    let plist;
    try { plist = fs.readFileSync(join(casa, 'Library', 'LaunchAgents', `${etiqueta}.plist`), 'utf8'); } catch { return false; }
    const xml = resolve(raiz).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    return plist.includes(`<string>${xml}</string>`) || plist.includes(`<string>${xml}/`);
}

/** Porque não se pode limpar agora; `null` se se pode. Só lê. @param {Record<string, any>} [extra] @returns {{ codigo: 'hora-h' | 'conta-em-uso' | 'agendador' } | null} */
export function bloqueioDaLimpeza(extra) {
    const s = doSistema(extra), lock = join(s.raiz, 'agendador.lock'), sessao = caminhoDaSessao(lock);
    if (aberturaPerto(s.raiz, s.agora())) return { codigo: 'hora-h' };
    const agendador = agendadorAtivo(lock).ativo;
    if (agendador && !agenteDaqui(s, ETIQUETA)) return { codigo: 'agendador' };
    let dono = null;
    try { dono = JSON.parse(fs.readFileSync(sessao, 'utf8')); } catch { /* ninguém tem a conta */ }
    return (dono && donoVivo(dono)) || filhoOrfaoDaSessao(sessao) ? { codigo: 'conta-em-uso' } : null;
}

/** Um registo com uma inscrição gravada e por confirmar, ou que não se lê: é o que impede o sniper de a gravar outra vez às cegas. */
function porConfirmar(caminho) {
    try { return Object.values(JSON.parse(fs.readFileSync(caminho, 'utf8')).ucs).some(r => ['gravada', 'incerta'].includes(faseDe(r))); } catch { return true; }
}

/**
 * Apaga as configurações. @param {{ comCredenciais: boolean }} pedido @param {Record<string, any>} [extra]
 * @returns {Promise<{ porApagar: string[], porConfirmar: boolean, despertares: boolean }>} `porApagar`: o que o sistema não deixou apagar; `porConfirmar`: ficou o registo de uma inscrição por confirmar; `despertares`: os do Mac foram cancelados
 */
export async function limparConfiguracoes({ comCredenciais }, extra) {
    const s = doSistema(extra), bloqueio = bloqueioDaLimpeza(s), emRaiz = (/** @type {string} */ n) => join(s.raiz, n);
    if (bloqueio) throw new ErroDaLimpeza(bloqueio.codigo);
    let despertares = true, desligada = false;
    if (agenteDaqui(s, ETIQUETA)) {
        const r = await s.removerAutomacao();
        if (!r.ok && r.passo !== 'despertar') throw new ErroDaLimpeza('automacao');
        desligada = true; despertares = r.ok; // recusado o pedido de administrador, o Mac acorda à hora marcada, mas já não há nada para arrancar
        for (const fim = Date.now() + s.esperaMs; agendadorAtivo(emRaiz('agendador.lock')).ativo;) { // o agendador acaba o que tem em mãos antes de sair
            if (Date.now() >= fim) throw new ErroDaLimpeza('agendador', desligada);
            await new Promise(r => setTimeout(r, 200));
        }
    }
    if (agenteDaqui(s, ETIQUETA_DIARIA) && !s.desativarVerificacao().ok) throw new ErroDaLimpeza('automacao', desligada);
    if (comCredenciais !== true) {
        try { reporEnv({ caminho: emRaiz('.env'), caminhoDoModelo: emRaiz('.env.example') }); } catch { throw new ErroDaLimpeza('env', desligada); }
    }

    const nomes = fs.readdirSync(s.raiz), porApagar = /** @type {string[]} */ ([]);
    let ficaram = false;
    const apagar = (/** @type {string} */ nome) => { try { fs.rmSync(emRaiz(nome), { recursive: true, force: true }); } catch { porApagar.push(nome); } };
    const credenciais = comCredenciais === true ? nomes.filter(n => n === '.env' || n === 'auth.json' || (n.startsWith('.env.') && n !== '.env.example')) : [];
    for (const nome of [...credenciais, ...nomes.filter(n => /\.corrompido-/.test(n)), ...CONFIGURACOES, 'estado.json'].filter(n => ha(emRaiz(n)))) {
        if (nome === 'estado.json' && porConfirmar(emRaiz(nome))) { ficaram = true; continue; }
        const dosPerfis = nome === 'configs' && fs.lstatSync(emRaiz(nome)).isDirectory() ? fs.readdirSync(emRaiz(nome)) : []; // cada perfil tem o registo dele
        const aGuardar = dosPerfis.filter(n => n.endsWith('.estado.json') && porConfirmar(join(emRaiz(nome), n)));
        if (!aGuardar.length) { apagar(nome); continue; }
        ficaram = true;
        for (const n of dosPerfis) if (!aGuardar.includes(n)) apagar(join(nome, n));
    }
    return { porApagar, porConfirmar: ficaram, despertares };
}
