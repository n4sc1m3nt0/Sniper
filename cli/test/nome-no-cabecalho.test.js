import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// R135 (D143): o cabeçalho da CLI mostra o nome do projeto, UC-Sniper. «InforEstudante» só aparece como a plataforma
// («confirmar à mão no InforEstudante»), nunca como o nome que a CLI se dá a si própria.
const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const fontes = readdirSync(SRC).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(join(SRC, f), 'utf-8')]);

test('nenhum ecrã da CLI se chama «InforEstudante» a si próprio', () => {
    const achados = fontes.filter(([, t]) => /nome: 'InforEstudante'|`InforEstudante ·/.test(t)).map(([f]) => f);
    assert.deepEqual(achados, []);
});

test('os cinco ecrãs com cabeçalho e a linha do modo em fluxo dizem UC-Sniper', () => {
    for (const f of ['ecra-arranque.js', 'ecra-boas-vindas.js', 'ecra-ensaio.js', 'ecra-estado.js', 'ecra-turmas.js']) {
        assert.match(readFileSync(join(SRC, f), 'utf-8'), /nome: 'UC-Sniper'/, f);
    }
    assert.match(readFileSync(join(SRC, 'entrada.js'), 'utf-8'), /`UC-Sniper · \$\{etiquetaDoModo/);
});
