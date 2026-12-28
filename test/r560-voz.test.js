'use strict';
// @ts-check
// R560 (D488, o dono): o sniper não fala na primeira pessoa («não consegui», «copiei», «fico à espera») nem explica o que não faz falta
// («com uma pausa entre elas»). Este teste lê o código que chega ao ecrã, aos registos e aos avisos, sem os comentários.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { seguidosPeloGit } = require('./ajudas/git.js');

const RAIZ = path.join(__dirname, '..');
/** As ferramentas de quem faz o sniper: nenhum utilizador as vê. */
const DE_CASA = /^scripts\/(arquivar-estado|avisar-versao|beta-estavel|check|claude-|cobertura|configurar-nightly|lancar-r2|medir-registo|notas-email|preparar-release|publicar-nightly|reconstruir-historico|supabase-auth|testers|garantias)|^src\/anonimizar\.js/;
// Qualquer palavra acabada em «ei» (o passado: «arranquei», «verifiquei»), e os outros por extenso.
const VERBOS = '\\p{L}{3,}ei|tive|corri|recomeço|desisto|avanço|estou|eu tinha|consegui|encontrei|escrevi|instalei|copiei|trouxe|enviei|percebi|percebo|conheço|reconheço|sei|vou|fico|liguei|criei|abro|instalo|parei|vejo|aviso-te|inscrevo|inscrevi|falhei|tentei|tento|deixo|continuo|volto|abrando|removi|cancelei|comecei|guardei|armei|atualizei|proponho|procurei|achei|mexi|atualizo|espero|comparei|gravei|entrei|corro|repito|corrijo|sigo|insisto|reconcilio|escrevo|leio|posso|tenho|cheguei|desisti|cliquei|começo|digo-te|vamos|passo a (?!passo)|paro|gravo|marco|recebi|esperava (?=\\$)';
const PRIMEIRA_PESSOA = new RegExp(`(?<![\\p{L}\\p{N}_$.-])(?:${VERBOS})(?![\\p{L}\\p{N}_(=.]|: *\\p{L}+[,}(])`, 'iu');

/** O texto sem comentários: as linhas ficam com o mesmo número. @param {string} t @param {boolean} shell */
const semComentarios = (t, shell) => t.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')).split('\n')
    .map(l => (shell ? l.replace(/(^|\s)#.*$/, '$1') : l.replace(/(^|[\s;,{(])\/\/.*$/, '$1'))).join('\n');
/** Só o que está entre aspas, plicas ou acentos graves. @param {string} linha */
const textos = linha => [...linha.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`?/g)].map(m => m[1] ?? m[2] ?? m[3] ?? '').join(' ⏎ ');

const ficheiros = seguidosPeloGit('.').filter((/** @type {string} */ f) => /^(src|scripts|cli\/src)\/.*\.js$|^instalar\.sh$/.test(f) && !DE_CASA.test(f));

/** @param {RegExp} regra */
function achados(regra) {
    return ficheiros.flatMap((/** @type {string} */ f) => semComentarios(fs.readFileSync(path.join(RAIZ, f), 'utf8'), f.endsWith('.sh')).split('\n')
        .flatMap((l, i) => (regra.test(f.endsWith('.sh') ? l : textos(l)) ? [`${f}:${i + 1}: ${l.trim().slice(0, 160)}`] : [])));
}

test('560: nada do que o utilizador vê fala na primeira pessoa', () => {
    assert.ok(ficheiros.length > 150, `só ${ficheiros.length} ficheiros`);
    assert.deepEqual(achados(PRIMEIRA_PESSOA), []);
});

test('560: as leituras não falam das pausas entre UCs', () => {
    assert.deepEqual(achados(/com (?:uma )?pausas?\b/i), []);
});
