import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// D325 (R344): o aviso do iA diz o que ele escreve: só o auth.json nesta fase de leitura, e depois cada escrita (config.json, DRY_RUN=true no .env, automação do
// computador) com «sim» próprio. Não pode prometer que «não escreve nada» nem que «nunca toca no config.json»: com o «sim» escreve-o (regra 1: nunca grava a sério).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const semCor = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));

test('o aviso não promete que não escreve nada nem que nunca toca no config.json, e diz que cada escrita pede «sim» próprio', async () => {
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 34, lancar: () => ({ cancelar() {} }), aoTerminar: () => {}, semMovimento: true }));
    a.stdin.write('d'); // C5.5g-2b: o auth.json e o agendador estão em «mais detalhes» (o campo está vazio)
    await new Promise(r => setTimeout(r, 40));
    const q = semCor(a.lastFrame()).replace(/\s+/g, ' ');
    assert.doesNotMatch(q, /não escreve nada/i);
    assert.doesNotMatch(q, /nunca toca no config\.json/i);
    assert.match(q, /só escreve o auth\.json da sessão/);
    assert.match(q, /cada escrita.*config\.json.*\.env.*automação.*«sim» próprio|«sim» próprio.*config\.json.*\.env.*automação/);
    assert.match(q, /Recusa se o agendador estiver ativo/);
    a.unmount();
});
