// R564: alguns editores gravam o config.json com uma marca invisível (BOM) no início. O núcleo já o lia; a CLI dizia que não havia hora nem turmas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alvoDoTexto, alvosDoTexto, temUCsDoTexto } from '../src/automacao.js';
import { gravarDepoisDaHoraH, lerDepoisDaHoraH } from '../src/depois-da-hora-h.js';

const TEXTO = `\uFEFF${JSON.stringify({ diaExecucao: '2027-02-01', horaExecucao: '14:00', unidadesCurriculares: [{ nome: 'Álgebra', opcoes: ['TP1'] }] })}`;

test('564: a hora, as turmas e a opção leem-se num config.json com a marca invisível', () => {
    assert.deepEqual(alvoDoTexto(TEXTO), { dia: '2027-02-01', hora: '14:00:00' });
    assert.equal(alvosDoTexto(TEXTO).length, 1);
    assert.equal(temUCsDoTexto(TEXTO), true);
    const caminho = join(mkdtempSync(join(tmpdir(), 'sniper-r564-')), 'config.json');
    writeFileSync(caminho, TEXTO);
    assert.equal(lerDepoisDaHoraH(caminho), 'avisar');
    assert.equal(gravarDepoisDaHoraH('nada', { caminho }), 'nada');
    assert.equal(JSON.parse(readFileSync(caminho, 'utf8')).horaExecucao, '14:00');
});
