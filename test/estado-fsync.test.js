const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { guardarResultado } = require('../src/estado');

/**
 * C5.1b (N3): o estado «gravada» tem de estar no disco antes do clique. O `rename` é atómico contra a morte do processo, não contra
 * uma falha de energia: o ficheiro temporário vai para o disco ANTES do `rename` e a pasta DEPOIS. Aqui vê-se a ordem das chamadas
 * ao sistema (não se simula uma falha de energia).
 */
function registarChamadas(fn) {
    const eventos = [];
    const originais = { open: fs.openSync, fsync: fs.fsyncSync, rename: fs.renameSync, close: fs.closeSync };
    const caminhos = new Map();
    fs.openSync = (p, ...resto) => { const fd = originais.open(p, ...resto); caminhos.set(fd, String(p)); return fd; };
    fs.fsyncSync = fd => { eventos.push(['fsync', caminhos.get(fd)]); return originais.fsync(fd); };
    fs.renameSync = (a, b) => { eventos.push(['rename', String(a), String(b)]); return originais.rename(a, b); };
    try { fn(); } finally {
        fs.openSync = originais.open; fs.fsyncSync = originais.fsync; fs.renameSync = originais.rename; fs.closeSync = originais.close;
    }
    return eventos;
}

test('N3: o estado vai para o disco antes do rename e a pasta depois', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-fsync-'));
    try {
        const ficheiro = path.join(dir, 'estado.json');
        const eventos = registarChamadas(() => {
            guardarResultado({ versao: 2, ucs: {} }, { uc: 'UC1', fase: 'gravada' }, ficheiro);
        });
        const iRename = eventos.findIndex(e => e[0] === 'rename');
        const iTemp = eventos.findIndex(e => e[0] === 'fsync' && /\.tmp$/.test(e[1]));
        const iPasta = eventos.findIndex(e => e[0] === 'fsync' && e[1] === dir);
        assert.ok(iRename >= 0, 'houve rename');
        assert.ok(iTemp >= 0 && iTemp < iRename, `o temporário foi sincronizado antes do rename: ${JSON.stringify(eventos)}`);
        assert.ok(iPasta > iRename, `a pasta foi sincronizada depois do rename: ${JSON.stringify(eventos)}`);
        assert.equal(JSON.parse(fs.readFileSync(ficheiro, 'utf8')).ucs.UC1.fase, 'gravada');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N3: se o fsync do ficheiro falha, o estado antigo fica e o erro sobe (falha fechado)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-fsync-'));
    const ficheiro = path.join(dir, 'estado.json');
    const original = fs.fsyncSync;
    try {
        fs.writeFileSync(ficheiro, '{"versao":2,"ucs":{}}\n');
        fs.fsyncSync = () => { throw Object.assign(new Error('EIO simulado'), { code: 'EIO' }); };
        assert.throws(() => guardarResultado({ versao: 2, ucs: {} }, { uc: 'UC1', fase: 'gravada' }, ficheiro), /EIO simulado/);
        fs.fsyncSync = original;
        assert.equal(fs.readFileSync(ficheiro, 'utf8'), '{"versao":2,"ucs":{}}\n', 'o estado antigo não foi substituído');
        assert.deepEqual(fs.readdirSync(dir), ['estado.json'], 'o temporário não ficou para trás');
    } finally { fs.fsyncSync = original; fs.rmSync(dir, { recursive: true, force: true }); }
});
