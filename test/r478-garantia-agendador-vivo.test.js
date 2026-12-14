const test = require('node:test');
const assert = require('node:assert/strict');

// R478 (D399, item 5): a garantia G16 de `docs/GARANTIAS.md`. A CLI nunca diz que não há corrida quando há um agendador vivo (R472), e avisa
// quando ele corre uma versão diferente da instalada (R475). As provas da G16 correm aqui, no `npm run check`, com o módulo da CLI importado
// diretamente (os testes de `cli/test/` correm noutra suite, que o verificador das garantias não lê).
const MODULO = '../cli/src/dados-reais.js';
/** @returns {Promise<any>} */
const cli = () => import(MODULO);

const AGORA = new Date('2026-12-14T18:26:40.000Z');
const linha = (/** @type {number} */ msAntes) => `${new Date(AGORA.getTime() - msAntes).toISOString()} Faltam 90273.0 minutos. A verificar de novo em 30s...`;

test('G16: sem estado, com o lock de um agendador vivo ou o log escrito há pouco, a CLI não diz «sem corrida em curso»', async () => {
    const { estadoReal } = await cli();
    for (const extra of [{ agendadorVivo: { ativo: true, pid: 25271 } }, { registo: [linha(38_000), linha(8_000)] }]) {
        const e = estadoReal({ agendador: null, registo: [], agora: AGORA, fuso: 'UTC', ...extra });
        assert.equal(e.selo.texto, 'SEM ESTADO');
        assert.equal(e.botACorrer, true);
        assert.ok(!e.registo.some((/** @type {{ texto: string }} */ r) => r.texto === 'sem corrida em curso'));
        assert.match(e.subtitulo, /arranca-o de novo/);
    }
    const parado = estadoReal({ agendador: null, registo: [linha(10 * 60_000)], agora: AGORA, fuso: 'UTC' });
    assert.equal(parado.botACorrer, false, 'um log antigo, sem lock vivo, não é um agendador vivo');
});

test('G16: com o agendador à espera e outra versão instalada, a CLI avisa «VERSÃO ANTIGA»; com a mesma, não', async () => {
    const { estadoReal } = await cli();
    const agendador = { versao: 1, pid: 4242, atualizadoEm: '2026-12-14T18:26:00.000Z', fase: 'espera', modo: 'simulacao', horaH: '2027-02-15T11:00:00.000Z', pontos: [], prontidao: [], versaoApp: '2.0.475' };
    const ler = (/** @type {string} */ versaoInstalada) => estadoReal({ agendador, registo: [], agora: AGORA, fuso: 'UTC', pidVivo: () => true, versaoInstalada });
    assert.equal(ler('2.0.480').selo.texto, 'VERSÃO ANTIGA');
    assert.notEqual(ler('2.0.475').selo.texto, 'VERSÃO ANTIGA');
});
