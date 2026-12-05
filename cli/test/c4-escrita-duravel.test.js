import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// R259 (C5.2c-2, C4): as três escritas da CLI (.env, proposta, plist) fazem fsync do ficheiro antes do rename e da pasta depois,
// com um ajudante só (`escrita-duravel.js`), como o núcleo (N3, R253). O `sistema` é injetável; o espião deixa o fs verdadeiro a trabalhar.
const { escreverDuravel } = await import('../src/escrita-duravel.js');
const { escreverCredenciais } = await import('../src/escrever-env.js');
const { gravarEscolhas } = await import('../src/gravar-escolhas.js');
const A = await import('../src/automacao.js');
const { gruposDaProposta } = await import('../src/proposta.js');

const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'c4-'));

/** Um `sistema` que regista as operações pela ordem e faz o que o fs verdadeiro faria. */
function espiao({ falhar = {} } = {}) {
    const eventos = [];
    const caminhos = new Map();
    const quem = fd => caminhos.get(fd) ?? '?';
    const sistema = {
        openSync(p, flags, modo) { const fd = fs.openSync(p, flags, modo); caminhos.set(fd, p); eventos.push(['abrir', path.basename(p), flags]); return fd; },
        writeSync: (fd, ...r) => fs.writeSync(fd, ...r),
        fchmodSync: (fd, modo) => { eventos.push(['chmod', path.basename(quem(fd))]); return fs.fchmodSync(fd, modo); },
        fsyncSync(fd) { eventos.push(['fsync', path.basename(quem(fd))]); if (falhar.fsync?.(quem(fd))) throw Object.assign(new Error('x'), { code: falhar.codigo ?? 'EIO' }); return fs.fsyncSync(fd); },
        closeSync(fd) { eventos.push(['fechar', path.basename(quem(fd))]); return fs.closeSync(fd); },
        renameSync(a, b) { eventos.push(['rename', path.basename(a), path.basename(b)]); if (falhar.rename) throw Object.assign(new Error('x'), { code: 'EACCES' }); return fs.renameSync(a, b); }
    };
    return { sistema, eventos };
}
const ordem = eventos => eventos.map(e => e.slice(0, 2).join(':'));
const antes = (eventos, a, b) => { const i = eventos.findIndex(e => e.join(':').startsWith(a)); const j = eventos.findIndex(e => e.join(':').startsWith(b)); return i >= 0 && j >= 0 && i < j; };

test('escreverDuravel: fsync do ficheiro antes do rename e fsync da pasta depois', () => {
    const dir = pasta();
    const { sistema, eventos } = espiao();
    escreverDuravel({ temporario: path.join(dir, 't.tmp'), destino: path.join(dir, 'd.txt'), texto: 'olá', modo: 0o600, sistema });
    assert.equal(fs.readFileSync(path.join(dir, 'd.txt'), 'utf8'), 'olá');
    assert.equal(fs.statSync(path.join(dir, 'd.txt')).mode & 0o777, 0o600);
    assert.ok(antes(eventos, 'fsync:t.tmp', 'rename:'), JSON.stringify(ordem(eventos)));
    assert.ok(antes(eventos, 'rename:', `fsync:${path.basename(dir)}`), JSON.stringify(ordem(eventos)));
});

test('escreverDuravel: se o fsync do ficheiro falha, o erro sobe, o rename não acontece e o destino antigo fica', () => {
    const dir = pasta();
    fs.writeFileSync(path.join(dir, 'd.txt'), 'antigo');
    const { sistema, eventos } = espiao({ falhar: { fsync: p => p.endsWith('t.tmp') } });
    assert.throws(() => escreverDuravel({ temporario: path.join(dir, 't.tmp'), destino: path.join(dir, 'd.txt'), texto: 'novo', modo: 0o600, sistema }), err => err.code === 'EIO');
    assert.equal(fs.readFileSync(path.join(dir, 'd.txt'), 'utf8'), 'antigo');
    assert.equal(eventos.some(e => e[0] === 'rename'), false);
});

test('escreverDuravel: sem fsync de pasta (o Windows recusa abri-la) só se perde a garantia da pasta; outros erros da pasta sobem', () => {
    const dir = pasta();
    const ok = espiao({ falhar: { fsync: p => p === dir, codigo: 'EPERM' } });
    escreverDuravel({ temporario: path.join(dir, 't.tmp'), destino: path.join(dir, 'd.txt'), texto: 'a', modo: 0o600, sistema: ok.sistema });
    assert.equal(fs.readFileSync(path.join(dir, 'd.txt'), 'utf8'), 'a');
    const mau = espiao({ falhar: { fsync: p => p === dir, codigo: 'EIO' } });
    assert.throws(() => escreverDuravel({ temporario: path.join(dir, 't2.tmp'), destino: path.join(dir, 'd2.txt'), texto: 'b', modo: 0o600, sistema: mau.sistema }), err => err.code === 'EIO');
});

test('o .env: fsync do temporário antes do rename e da pasta depois', () => {
    const dir = pasta();
    const caminho = path.join(dir, '.env');
    fs.writeFileSync(caminho, 'INFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=\n');
    const { sistema, eventos } = espiao();
    escreverCredenciais({ caminho, utilizador: 'u1', palavraPasse: 'p1', substituir: false, sistema });
    assert.ok(antes(eventos, 'fsync:.env.tmp-', 'rename:'), JSON.stringify(ordem(eventos)));
    assert.ok(antes(eventos, 'rename:', `fsync:${path.basename(dir)}`), JSON.stringify(ordem(eventos)));
    assert.equal(fs.statSync(caminho).mode & 0o777, 0o600);
});

test('a proposta: fsync do temporário antes do rename e da pasta depois', () => {
    const dir = pasta();
    const caminho = path.join(dir, 'config.proposto.json');
    const texto = `${JSON.stringify({ diaExecucao: '2027-02-15', unidadesCurriculares: [{ nome: 'Análise', opcoes: ['PREENCHER: ordena as turmas que queres (oferta: TP1, TP2)'] }] }, null, 2)}\n`;
    fs.writeFileSync(caminho, texto);
    const { sistema, eventos } = espiao();
    gravarEscolhas({ caminho, grupos: gruposDaProposta(texto).grupos, escolhas: [['TP2', 'TP1']], sistema });
    assert.deepEqual(JSON.parse(fs.readFileSync(caminho, 'utf8')).unidadesCurriculares[0].opcoes, ['TP2', 'TP1']);
    assert.ok(antes(eventos, 'fsync:.proposta.tmp-', 'rename:'), JSON.stringify(ordem(eventos)));
    assert.ok(antes(eventos, 'rename:', `fsync:${path.basename(dir)}`), JSON.stringify(ordem(eventos)));
});

test('o plist: fsync do temporário antes do rename e da pasta LaunchAgents depois; fica 0644', async () => {
    const dir = pasta();
    const { sistema, eventos } = espiao();
    const pedido = {
        executar: () => '', privilegiado: async () => '', privilegiadoEmLote: async () => '', sistema,
        node: '/usr/local/bin/node', projeto: '/Users/ana/sniper', casa: dir, uid: 501,
        pastaAgentes: path.join(dir, 'LaunchAgents'), pastaLogs: path.join(dir, 'Logs'),
        modelo: fs.readFileSync(new URL('../../docs/pt.sniper.agendar.plist', import.meta.url), 'utf8'), alvo: { dia: '2027-02-15', hora: '11:00:00' }, plataforma: 'darwin', agora: new Date(2027, 0, 1)
    };
    const r = await A.instalar(pedido);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.ok(antes(eventos, 'fsync:pt.sniper.agendar.plist.tmp', 'rename:'), JSON.stringify(ordem(eventos)));
    assert.ok(antes(eventos, 'rename:', 'fsync:LaunchAgents'), JSON.stringify(ordem(eventos)));
    assert.equal(fs.statSync(path.join(dir, 'LaunchAgents', 'pt.sniper.agendar.plist')).mode & 0o777, 0o644);
});

test('escreverDuravel: o modo é exato mesmo com uma máscara restritiva (o plist tem de ficar 0644 para o launchd)', () => {
    const dir = pasta();
    const antiga = process.umask(0o077);
    try {
        escreverDuravel({ temporario: path.join(dir, 't.tmp'), destino: path.join(dir, 'd.txt'), texto: 'x', modo: 0o644 });
    } finally { process.umask(antiga); }
    assert.equal(fs.statSync(path.join(dir, 'd.txt')).mode & 0o777, 0o644);
});
