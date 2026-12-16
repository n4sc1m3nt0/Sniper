import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// R135 (D143): o cabeçalho da CLI mostra o nome do projeto, sniper. «InforEstudante» só aparece como a plataforma
// («confirmar à mão no InforEstudante»), nunca como o nome que a CLI se dá a si própria.
const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const fontes = readdirSync(SRC).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(join(SRC, f), 'utf-8')]);

test('nenhum ecrã da CLI se chama «InforEstudante» a si próprio', () => {
    const achados = fontes.filter(([, t]) => /nome: 'InforEstudante'|`InforEstudante ·/.test(t)).map(([f]) => f);
    assert.deepEqual(achados, []);
});

test('a linha do modo em texto simples diz sniper', async () => {
    // R211 (U6c): a linha passou de `entrada.js` para `resumo-ao-sair.js`; vê-se o que sai, não o código.
    const { resumoNormal } = await import('../src/entrada.js');
    const dados = { erro: null, resumo: { total: 0, confirmadas: 0, itens: [], incertas: [], porResolver: 0 }, registo: [] };
    for (const [modo, texto] of [['simulacao', 'SIMULAÇÃO'], ['gravacao', 'GRAVAÇÃO REAL']]) {
        assert.match(resumoNormal({ dados, modo, hora: new Date(0), caminhoRegisto: 'a.log' }).split('\n')[0], new RegExp(`^sniper · ${texto} · `));
    }
});
