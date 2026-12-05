// I5b-1 (D207, D175): com datas por UC o Mac tem de acordar para cada abertura, não só para a do par global.
// Só dia e hora saem do config.json (D173); nada se toca no sistema: executor e administrador falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const A = await import('../src/automacao.js');
const MODELO = readFileSync(new URL('../../docs/pt.sniper.agendar.plist', import.meta.url), 'utf8');
const cfg = (o) => JSON.stringify(o);
const AMBOS = cfg({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [
    { nome: 'Alfa', opcoes: ['TP1'] },
    { nome: 'Beta', opcoes: ['TP1'], diaExecucao: '2027-02-16', horaExecucao: '14:30' },
    { nome: 'Gama', opcoes: ['TP1'], diaExecucao: '2027-02-16', horaExecucao: '14:30:00' }
] });
const M = (dia, hora) => ({ dia, hora });

test('alvosDoTexto: um momento por abertura, sem repetidos, por ordem; UC sem datas herda o par global', () => {
    assert.deepEqual(A.alvosDoTexto(AMBOS), [M('2027-02-15', '11:00:00'), M('2027-02-16', '14:30:00')]);
});

test('alvosDoTexto: sem datas por UC é o par global, como sempre; sem UCs também', () => {
    assert.deepEqual(A.alvosDoTexto(cfg({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [{ nome: 'A', opcoes: ['T1'] }] })), [M('2027-02-15', '11:00:00')]);
    assert.deepEqual(A.alvosDoTexto(cfg({ diaExecucao: '2027-02-15', horaExecucao: '11:00' })), [M('2027-02-15', '11:00:00')]);
});

test('alvosDoTexto: se todas as UCs têm momento próprio, o par global não conta', () => {
    const t = cfg({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [{ nome: 'A', opcoes: ['T1'], diaExecucao: '2027-03-01', horaExecucao: '10:00' }] });
    assert.deepEqual(A.alvosDoTexto(t), [M('2027-03-01', '10:00:00')]);
});

test('alvosDoTexto: um momento ilegível ou impossível fica de fora, JSON roto dá lista vazia, e nunca lança', () => {
    const t = cfg({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [
        { nome: 'A', opcoes: ['T1'], diaExecucao: '2027-02-30', horaExecucao: '10:00' },
        { nome: 'B', opcoes: ['T1'], diaExecucao: '2027-03-01', horaExecucao: '25:00' },
        { nome: 'C', opcoes: ['T1'], diaExecucao: 7, horaExecucao: '10:00' },
        { nome: 'D', opcoes: ['T1'], diaExecucao: '2027-03-02', horaExecucao: '09:00' }
    ] });
    assert.deepEqual(A.alvosDoTexto(t), [M('2027-03-02', '09:00:00')]);
    assert.deepEqual(A.alvosDoTexto('{'), []);
    assert.deepEqual(A.alvosDoTexto('null'), []);
});

test('alvoDoTexto continua a dar só o par global (compatibilidade)', () => {
    assert.deepEqual(A.alvoDoTexto(AMBOS), M('2027-02-15', '11:00:00'));
});

test('lerAlvos: sem ficheiro dá lista vazia e nunca lança', () => {
    assert.deepEqual(A.lerAlvos(join(mkdtempSync(join(tmpdir(), 'alvos-')), 'nao-existe.json')), []);
});

const ALVOS = [M('2027-02-15', '11:00:00'), M('2027-02-16', '14:30:00')];

test('planoDeInstalacao: um despertar por alvo, 90 minutos antes de cada um, e o `despertar` é o primeiro', () => {
    const p = A.planoDeInstalacao({ plataforma: 'darwin', alvos: ALVOS, agora: new Date(2027, 0, 1) });
    assert.deepEqual(p.despertares, ['02/15/27 09:30:00', '02/16/27 13:00:00']);
    assert.equal(p.despertar, '02/15/27 09:30:00');
    assert.equal(p.passos.filter(x => x.id === 'despertar').length, 2);
});

test('planoDeInstalacao: os alvos que já passaram, ou cujo despertar já passou, ficam de fora, e o plano di-lo', () => {
    const p = A.planoDeInstalacao({ plataforma: 'darwin', alvos: ALVOS, agora: new Date(2027, 1, 15, 12, 0, 0) });
    assert.deepEqual(p.despertares, ['02/16/27 13:00:00']);
    assert.match(p.aviso ?? '', /1 despertar.*já passou/i);
});

test('planoDeInstalacao: com `alvo` só (como antes) o plano é o mesmo', () => {
    const p = A.planoDeInstalacao({ plataforma: 'darwin', alvo: M('2027-02-15', '11:00:00'), agora: new Date(2027, 0, 1) });
    assert.deepEqual(p.despertares, ['02/15/27 09:30:00']);
});

test('planoDeInstalacao: mais de 8 aberturas diferentes só agendam 8 e dizem que ficaram de fora', () => {
    const muitos = Array.from({ length: 10 }, (_, i) => M(`2027-03-${String(10 + i).padStart(2, '0')}`, '11:00:00'));
    const p = A.planoDeInstalacao({ plataforma: 'darwin', alvos: muitos, agora: new Date(2027, 0, 1) });
    assert.equal(p.despertares.length, 8);
    assert.match(p.aviso ?? '', /2 .*ficam de fora/i);
});

function ambiente(extra = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'i5b1-'));
    const chamadas = [];
    const executar = (cmd, args) => { chamadas.push([cmd, ...args]); return extra.saida?.(cmd, args) ?? ''; };
    const privilegiadoEmLote = async lista => { chamadas.push(['LOTE', lista.length]); for (const [cmd, args] of lista) { chamadas.push(['ADMIN', cmd, ...args]); if (extra.falhaNaVez === chamadas.filter(c => c[0] === 'ADMIN').length) throw new Error('recusado'); } return ''; };
    return { chamadas, pedido: { executar, privilegiadoEmLote, node: '/usr/local/bin/node', projeto: '/Users/ana/sniper', casa: dir, uid: 501, pastaAgentes: join(dir, 'LaunchAgents'), pastaLogs: join(dir, 'Logs'), modelo: MODELO, alvos: ALVOS, alvo: ALVOS[0], plataforma: 'darwin', agora: new Date(2027, 0, 1) } };
}
const admin = chamadas => chamadas.filter(c => c[0] === 'ADMIN');

test('instalar: pede ao administrador um despertar por abertura, por ordem', async () => {
    const { chamadas, pedido } = ambiente();
    const r = await A.instalar(pedido);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.deepEqual(admin(chamadas), [['ADMIN', 'pmset', 'schedule', 'wakeorpoweron', '02/15/27 09:30:00'], ['ADMIN', 'pmset', 'schedule', 'wakeorpoweron', '02/16/27 13:00:00']]);
    assert.deepEqual(r.despertares, ['02/15/27 09:30:00', '02/16/27 13:00:00']);
    assert.equal(r.despertar, '02/15/27 09:30:00');
});

test('instalar: se o administrador recusa (D252: um só diálogo), diz o que ficou agendado lendo o pmset, sem fingir que correu bem', async () => {
    const { pedido } = ambiente({ falhaNaVez: 2 });
    const r = await A.instalar(pedido);
    assert.equal(r.ok, false);
    assert.equal(r.passo, 'despertar');
    assert.equal(r.agenteInstalado, true);
    assert.deepEqual(r.despertaresAgendados, [], 'o pmset falso não mostra nenhum agendado: não se adivinha');
});

test('remover: cancela cada despertar que está mesmo agendado, e só esses', async () => {
    const SO_O_SEGUNDO = ' [0]  wakeorpoweron at 02/16/27 13:00:00 by \'com.apple.alarmd\'\n';
    const { chamadas, pedido } = ambiente({ saida: (cmd) => (cmd === 'pmset' ? SO_O_SEGUNDO : '') });
    const r = await A.remover(pedido);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.deepEqual(admin(chamadas), [['ADMIN', 'pmset', 'schedule', 'cancel', 'wakeorpoweron', '02/16/27 13:00:00']]);
});

test('estadoDaAutomacao: com vários despertares só conta como agendado se estiverem todos', () => {
    const base = { executar: (c) => (c === 'pmset' ? ' [0]  wakeorpoweron at 02/15/27 09:30:00 by x\n' : ''), pastaAgentes: '/nao/existe', uid: 1 };
    const r = A.estadoDaAutomacao({ ...base, despertares: ['02/15/27 09:30:00', '02/16/27 13:00:00'] });
    assert.equal(r.despertarAgendado, false);
    assert.equal(r.despertaresAgendados, 1);
    assert.equal(A.estadoDaAutomacao({ ...base, despertares: ['02/15/27 09:30:00'] }).despertarAgendado, true);
    assert.equal(A.estadoDaAutomacao({ ...base, despertar: '02/15/27 09:30:00' }).despertarAgendado, true);
});

test('lerAutomacao: devolve os alvos e os despertares previstos', () => {
    const { pedido } = ambiente();
    const r = A.lerAutomacao(pedido);
    assert.deepEqual(r.alvos, ALVOS);
    assert.deepEqual(r.plano.despertares, ['02/15/27 09:30:00', '02/16/27 13:00:00']);
});
