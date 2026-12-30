const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// R583 (D518): o agendador diz que verificação está a correr, para o ecrã a mostrar em curso. É só informação: não muda o que se verifica nem o resultado.
const { executarVerificacoesDetalhe } = require('../src/pontosControlo');
const { criarEstadoAgendador } = require('../src/estadoAgendador');

test('583: cada verificação avisa quando começa e quando acaba, pela ordem, e um aviso que rebenta não a impede', async () => {
    const vistos = [];
    const r = await executarVerificacoesDetalhe({ log: () => {}, correr: async (_c, args) => { vistos.push(args[0]); return { status: args[0] === 'src/verificar.js' ? 1 : 0 }; }, aoComecar: nome => { vistos.push(`começa ${nome}`); }, aoAcabar: v => { vistos.push(`acaba ${v.nome} ${v.ok}`); } });
    assert.deepEqual(vistos, ['começa Sessão', 'src/preflight.js', 'acaba Sessão true', 'começa Horários', 'src/verificar.js', 'acaba Horários false', 'começa Página', 'src/contrato-cli.js', 'acaba Página true']);
    assert.equal(r.ok, false);
    const mesmo = await executarVerificacoesDetalhe({ log: () => {}, correr: async () => ({ status: 0 }), aoComecar: () => { throw new Error('x'); }, aoAcabar: () => { throw new Error('y'); } });
    assert.equal(mesmo.ok, true);
});

test('583: o estado do agendador guarda só nomes, e uma lista vazia limpa-os', () => {
    const caminho = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-a-verificar-')), 'a.json'), ler = () => JSON.parse(fs.readFileSync(caminho, 'utf8'));
    const estado = criarEstadoAgendador({ caminho });
    estado.atualizar({ aVerificar: ['Sessão', 7, 'x'.repeat(500)] });
    assert.deepEqual(ler().aVerificar, ['Sessão', 'x'.repeat(200)]);
    estado.atualizar({ aVerificar: [] });
    assert.deepEqual(ler().aVerificar, []);
});

test('583: o ciclo do agendador publica a verificação em curso, o resultado de cada uma, e limpa a lista no fim', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'cicloAgendado.js'), 'utf8');
    const chamada = fonte.slice(fonte.indexOf('await executarVerificacoesDetalhe('), fonte.indexOf('ultimaVezNoBrowser = agora()'));
    assert.match(chamada, /aoComecar: nome => \{ estadoAgendador\.atualizar\(\{ aVerificar: \[nome\] \}\); \}/);
    assert.match(chamada, /aoAcabar: v => marcarProntidao\(v\.nome, v\.ok\)/);
    assert.match(chamada, /\n\s+estadoAgendador\.atualizar\(\{ aVerificar: \[\] \}\);/);
});
