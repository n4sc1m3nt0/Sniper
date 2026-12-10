'use strict';
// C5.4c-2 (AN-M2 parte 2b, auditoria da R369): o que faltava dos dados pessoais com a máscara do sistema: `diagnostico-*.zip`,
// `debug/latencias/`, `outputs/resultado-*.json` e `pedidos-*.json`, e o log do ensaio. Mais um teste que varre os caminhos sensíveis
// do código e falha se algum voltar a escrever à antiga (como o teste que impede dados pessoais nas fixtures).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { criarDiagnostico } = require('../src/diagnostico');

const fonte = (/** @type {string} */ f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

test('o diagnostico-*.zip sai a 0600 mesmo com a máscara 022', () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-diag-'));
    const mascara = process.umask(0o022);
    try {
        fs.writeFileSync(path.join(raiz, 'agendador.log'), 'linha\n');
        const { destino } = criarDiagnostico({ raiz });
        assert.equal((fs.statSync(destino).mode & 0o777).toString(8), '600');
    } finally {
        process.umask(mascara);
        fs.rmSync(raiz, { recursive: true, force: true });
    }
});

test('um diagnostico-*.zip que já existia a 644 também fica a 0600', () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-diag-'));
    const mascara = process.umask(0o022);
    try {
        const destino = path.join(raiz, 'd.zip');
        fs.writeFileSync(path.join(raiz, 'agendador.log'), 'linha\n');
        criarDiagnostico({ raiz, destino });
        fs.chmodSync(destino, 0o644); // como o deixavam as corridas antigas
        assert.equal((fs.statSync(destino).mode & 0o777).toString(8), '644');
        criarDiagnostico({ raiz, destino });
        assert.equal((fs.statSync(destino).mode & 0o777).toString(8), '600');
    } finally {
        process.umask(mascara);
        fs.rmSync(raiz, { recursive: true, force: true });
    }
});

test('varrimento: os ficheiros que escrevem dados pessoais não anexam nem escrevem com a máscara do sistema', () => {
    // registos e log do ensaio: só por `anexarPrivado`
    for (const f of ['agendar.js', 'inscrever.js', 'testarFluxoSemelhante.js']) {
        assert.doesNotMatch(fonte(f), /appendFileSync/, `${f} voltou a anexar à antiga`);
    }
    assert.match(fonte('testarFluxoSemelhante.js'), /anexarPrivado\(/);
    // inscrever.js: resultado, pedidos e latências só por `escreverPrivado`, e a pasta das latências privada
    const inscrever = fonte('inscrever.js');
    assert.doesNotMatch(inscrever, /writeFileSync/, 'inscrever.js voltou a escrever à antiga');
    assert.match(inscrever, /escreverPrivado\(caminhoSaida\(`resultado-/);
    assert.match(inscrever, /escreverPrivado\(caminhoSaida\(`pedidos-/);
    assert.match(inscrever, /escreverPrivado\(`debug\/latencias\//);
    assert.match(inscrever, /garantirPastaPrivada\('debug\/latencias'\)/);
    // nucleo.js (HTML e capturas, C5.4b) e evidencia.js já eram privados: nada de escrita simples
    assert.doesNotMatch(fonte('nucleo.js'), /writeFileSync|appendFileSync/);
    // o zip do diagnóstico fecha-se a 0600
    assert.match(fonte('diagnostico.js'), /chmodSync\(destinoFinal, 0o600\)/);
});
