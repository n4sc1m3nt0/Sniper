import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { readFileSync } from 'node:fs';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { planoDeInstalacao, lerAutomacao } = await import('../src/automacao.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
const ESC = '\u001B';
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const AGORA = new Date(2027, 0, 1);

const dadosDe = (estado = { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, extra = {}) => ({
    plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: AGORA }), estado, alvo: ALVO, ...extra
});

function ecra({ dados = dadosDe(), acao, modo = 'simulacao', colunas = 100, linhas = 30 } = {}) {
    const chamadas = [];
    const f = acao ?? (qual => { chamadas.push(qual); return { ok: true, despertar: '02/15/27 09:30:00', aviso: null }; });
    const a = render(h(EcraAutomacao, { colunas, linhas, modo, versao: '2.0.155', ler: () => dados, acao: qual => { if (!acao) return f(qual); chamadas.push(qual); return acao(qual); } }));
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, chamadas, escrever, quadro: () => semCor(a.lastFrame() ?? '') };
}

test('lerAutomacao: junta o plano, o estado e o alvo; fora do macOS não consulta o sistema', () => {
    const chamadas = [];
    const executar = (cmd, args) => { chamadas.push(cmd); return ''; };
    const linux = lerAutomacao({ plataforma: 'linux', alvo: ALVO, agora: AGORA, executar, pastaAgentes: '/nao-existe', uid: 1 });
    assert.equal(linux.plano.ok, false);
    assert.equal(linux.estado, null);
    assert.deepEqual(chamadas, []);
    const mac = lerAutomacao({ plataforma: 'darwin', alvo: ALVO, agora: AGORA, executar, pastaAgentes: '/nao-existe', uid: 501 });
    assert.equal(mac.plano.ok, true);
    assert.deepEqual(mac.alvo, ALVO);
    assert.equal(mac.estado.agenteInstalado, false);
});

// ---------- ligação ao ecrã de estado ----------

const dadosEstado = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-29T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: [] };
function app(extra = {}) {
    const a = render(h(AppEstado, { ler: () => dadosEstado, modo: 'simulacao', versao: '2.0.155', intervaloMs: 1000, ...extra }));
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, escrever, quadro: () => semCor(a.lastFrame() ?? '') };
}

test('contrato: o documento da automação diz que o ecrã faz o que ele manda copiar', () => {
    const doc = readFileSync(new URL('../../docs/AUTOMACAO-MACOS.md', import.meta.url), 'utf8');
    assert.match(doc, /npm run cli/);
    assert.match(doc, /tecla `a`/);
});

// ---------- R156: o ecrã não fica parado enquanto a janela de administrador está aberta ----------
