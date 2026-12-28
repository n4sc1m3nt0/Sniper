'use strict';
// R537 (o dono: «de cada vez que eu atualizo o sniper ele perde as minhas configurações e as minhas credenciais»): o que é do dono numa
// instalação, e como passa para outra. O `sniper atualizar` já o fazia; o instalador não, e quem passava de versão com o comando de instalar
// ficava com uma pasta vazia. O `instalar-comando.js` da versão nova chama o `trazerDados`, e por ele passam os dois caminhos.
// Nunca mostra o conteúdo de um ficheiro: copia-os byte a byte, com as mesmas permissões. Nunca escreve por cima de nada nem apaga na antiga.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { versaoValida, compararVersoes } = require('../src/releases.js');

/** O que é do dono e passa para a versão nova (o `.gitignore` di-los seus). Os registos, o diagnóstico e os bloqueios ficam na antiga. */
const FICHEIROS_DO_DONO = ['.env', 'auth.json', 'config.json', 'config.proposto.json', 'estado.json', 'prontidao.estado.json', 'boas-vindas.vistas', 'configs', 'calendarios', 'retratos'];
/** Os que o dono escreveu: com um deles, a pasta já está em uso. Os outros o sniper volta a criá-los. */
const ESCRITOS_PELO_DONO = ['.env', 'config.json', 'config.proposto.json', 'configs'];

/** Os nomes a passar que existem mesmo em `raiz`. @param {string} raiz */
function nomesDoDono(raiz) {
    return [...FICHEIROS_DO_DONO, ...fs.readdirSync(raiz).filter(n => /^\.env\..+/.test(n) && n !== '.env.example')]
        .filter(n => fs.lstatSync(path.join(raiz, n), { throwIfNoEntry: false }));
}

/** Copia um ficheiro ou uma pasta sem seguir ligações simbólicas; devolve as que saltou. @param {string} de @param {string} para */
function copiar(de, para) {
    /** @type {string[]} */
    const saltadas = [];
    const info = fs.lstatSync(de);
    if (info.isSymbolicLink()) return [de];
    if (info.isDirectory()) {
        fs.mkdirSync(para, { mode: info.mode & 0o777 });
        for (const n of fs.readdirSync(de)) saltadas.push(...copiar(path.join(de, n), path.join(para, n)));
        fs.chmodSync(para, info.mode & 0o777);
    } else if (info.isFile()) {
        fs.copyFileSync(de, para, fs.constants.COPYFILE_EXCL);
        fs.chmodSync(para, info.mode & 0o777);
    }
    return saltadas;
}

/**
 * R543 (D468): fecha a 0600 (as pastas a 0700) os ficheiros do dono que versões antigas deixaram legíveis por outras contas do computador.
 * Não segue ligações simbólicas. Nunca lança: não pode impedir o sniper de abrir.
 * @param {string} raiz
 */
function fecharPermissoes(raiz) {
    /** @param {string} p */
    const fechar = p => {
        try {
            const info = fs.lstatSync(p);
            if (!info.isFile() && !info.isDirectory()) return;
            if (info.mode & 0o077) fs.chmodSync(p, info.isDirectory() ? 0o700 : 0o600);
            if (info.isDirectory()) for (const n of fs.readdirSync(p)) fechar(path.join(p, n));
        } catch { /* fica como estava */ }
    };
    try { for (const n of nomesDoDono(raiz)) fechar(path.join(raiz, n)); } catch { /* a pasta não se lê */ }
}

/** @param {string} pasta */
const temDados = pasta => ESCRITOS_PELO_DONO.some(n => {
    const info = fs.statSync(path.join(pasta, n), { throwIfNoEntry: false });
    return Boolean(info && (info.isDirectory() ? fs.readdirSync(path.join(pasta, n)).length : true));
});

/** A versão de uma instalação do sniper; `null` se não for uma, ou se for uma cópia do git. @param {string} pasta */
function versaoInstalada(pasta) {
    if (fs.existsSync(path.join(pasta, '.git'))) return null;
    try {
        const v = (/export const APP_VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(pasta, 'version.mjs'), 'utf8')) || [])[1];
        return versaoValida(v) ? v : null;
    } catch { return null; }
}

/** A pasta que o comando `sniper` abre agora (a linha que o `instalar-comando.js` escreve). @param {string} casa */
function pastaDoComando(casa) {
    try { return (/^# Abre o sniper instalado em (.+)\.$/m.exec(fs.readFileSync(path.join(casa, '.local', 'bin', 'sniper'), 'utf8')) || [])[1] ?? null; } catch { return null; }
}

/** @param {string} p */
const real = p => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };

/** A instalação de onde trazer: a que o comando abre, se tiver dados; senão a mais recente que os tiver. @param {string} destino @param {string} casa */
function instalacaoAnterior(destino, casa) {
    /** @param {string | null} pasta */
    const ver = pasta => {
        const versao = pasta && real(pasta) !== real(destino) ? versaoInstalada(pasta) : null;
        return pasta && versao && temDados(pasta) ? [{ pasta, versao }] : [];
    };
    const emUso = ver(pastaDoComando(casa));
    if (emUso.length) return emUso[0];
    return [...new Set([path.dirname(path.resolve(destino)), casa])]
        .flatMap(mae => { try { return fs.readdirSync(mae).filter(n => /^sniper(-|$)/i.test(n)).map(n => path.join(mae, n)); } catch { return []; } })
        .flatMap(ver)
        .sort((a, b) => compararVersoes(b.versao, a.versao))[0] ?? null;
}

/**
 * Traz para `destino` os ficheiros do dono da instalação anterior. Não faz nada numa cópia do git, nem numa pasta que já tem dados do dono.
 * Se falhar a meio, tira o que tinha trazido e lança um erro que diz onde os dados estão.
 * @param {{ destino: string, casa?: string }} p
 * @returns {{ pasta: string, versao: string, copiados: string[] } | null}
 */
function trazerDados({ destino, casa = os.homedir() }) {
    if (fs.existsSync(path.join(destino, '.git')) || temDados(destino)) return null;
    const anterior = instalacaoAnterior(destino, casa);
    if (!anterior) return null;
    /** @type {string[]} */
    const tocados = [];
    /** @type {string[]} */
    const copiados = [];
    try {
        for (const n of nomesDoDono(anterior.pasta)) {
            const para = path.join(destino, n);
            if (fs.lstatSync(para, { throwIfNoEntry: false })) continue;
            tocados.push(para);
            const origem = path.join(anterior.pasta, n);
            if (!copiar(origem, para).includes(origem)) copiados.push(n);
        }
    } catch (err) {
        for (const p of tocados) fs.rmSync(p, { recursive: true, force: true });
        throw new Error(`a tua conta e a tua configuração da versão ${anterior.versao} não passaram para esta (${/** @type {NodeJS.ErrnoException} */ (err).code ?? 'erro'}). Continuam em ${anterior.pasta}.`);
    }
    return { ...anterior, copiados };
}

/** O aviso de que a automação do Mac ainda arranca outra pasta; `null` se não houver nada a dizer. @param {{ destino: string, casa?: string }} p */
function avisoDaAutomacao({ destino, casa = os.homedir() }) {
    let plist;
    try { plist = fs.readFileSync(path.join(casa, 'Library', 'LaunchAgents', 'pt.sniper.agendar.plist'), 'utf8'); } catch { return null; }
    const xml = destino.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    if (plist.includes(`<string>${xml}</string>`) || plist.includes(`<string>${xml}/`)) return null;
    return 'Atenção: a automação do Mac ainda arranca a versão antiga, com a configuração antiga. No sniper, abre o iA › Automação e ativa-a outra vez.';
}

module.exports = { FICHEIROS_DO_DONO, nomesDoDono, copiar, fecharPermissoes, temDados, trazerDados, avisoDaAutomacao };
