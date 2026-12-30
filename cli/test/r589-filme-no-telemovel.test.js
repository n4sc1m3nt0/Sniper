import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// R589 (D524): num telemóvel na vertical, o Início e a página da demonstração mostram o mesmo filme que o sniper, desenhado numa coluna de painéis. Nada fica cortado, e a altura é sempre a mesma.
process.env.FORCE_COLOR = '3';
const { CICLO, CICLO_ESTREITO, momentoDoCiclo, quadroDoCiclo } = await import('../../site/src/demonstracao/ecras.mjs');
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), ler = f => readFileSync(new URL(`../../site/src/${f}`, import.meta.url), 'utf8');

/** Um instante por cada cena e painel ampliado, a meio. */
const INSTANTES = (() => { const vistos = new Map(); let t = 0; for (const q of CICLO) { const chave = `${q.cena} ${q.foco} ${q.zoom}`; vistos.set(chave, [...(vistos.get(chave) ?? []), t + q.dura / 2]); t += q.dura; } return [...vistos.values()].flatMap(l => [l[Math.floor(l.length / 2)], l.at(-1)]); })();

test('589: o filme inteiro cabe num telemóvel, com as explicações por inteiro', () => {
    for (const colunas of [40, CICLO_ESTREITO.colunas, 50, 60, 79]) for (const ms of INSTANTES) {
        const { quadro } = momentoDoCiclo(ms), linhas = semCor(quadroDoCiclo(quadro, { colunas, linhas: CICLO_ESTREITO.linhas }, ms)).split('\n'), onde = `${colunas} ${Math.round(ms)} ${quadro.cena} ${quadro.foco}`;
        assert.ok(linhas.length <= CICLO_ESTREITO.linhas && linhas.every(l => [...l].length <= colunas), onde);
        const tudo = linhas.join(' ').replace(/\s+/g, ' ');
        if (quadro.explicacao && !/╭─.*╭─/.test(linhas.join(' '))) for (const texto of Object.values(quadro.explicacao)) assert.ok(tudo.includes(texto), `${onde}: falta «${texto}»`);
        if (quadro.foco === 1) assert.doesNotMatch(tudo, /todas as?…/, onde);
    }
});

test('589: o Início mostra o filme também no telemóvel, e muda de forma quando se roda', () => {
    const script = ler('scripts/sessao.ts'), css = ler('styles/site.css');
    assert.doesNotMatch(script, /40rem\)'\)\.matches \|\| poupar/);
    assert.match(script, /CICLO_ESTREITO/);
    assert.match(script, /addEventListener\('change'/);
    assert.doesNotMatch(css, /\.filme-vivo \{ display: none; \}/);
    // a caixa tem a forma do desenho estreito: a página não salta quando o filme começa
    const [, l, a] = /@media \(max-width: 40rem\) \{ \.filme \{ aspect-ratio: (\d+) \/ (\d+); \}/.exec(css);
    assert.deepEqual([Number(l), Number(a)], [Math.round(CICLO_ESTREITO.colunas * 8.4 + 40), CICLO_ESTREITO.linhas * 18 + 74]);
});

test('589: a página da demonstração não deixa o telemóvel de fora', () => {
    const script = ler('scripts/demonstracao.ts');
    assert.doesNotMatch(script, /document\.hidden \|\| tamanho\.colunas < 80/);
    assert.match(script, /CICLO_ESTREITO\.linhas/);
    assert.match(script, /minHeight/);
    const [, doFilme] = /textContent = '(Demonstração automática[^']*)'/.exec(script);
    assert.ok(doFilme.length <= 58, 'não é mais comprido do que o texto mais curto dos ecrãs, para a barra não crescer');
    // R590: a barra por baixo do terminal também guarda a altura que tinha (o texto do filme pode ter menos linhas), e larga-a ao voltar
    assert.match(script, /if \(comecou\) \{ .*guia\.style\.minHeight = `\$\{guia\.offsetHeight\}px`/);
    assert.match(script, /const mostrar = \(\) => \{\s+descansar\(\);\s+guia\.style\.minHeight = '';/);
    assert.match(script, /!aVista \|\| document\.hidden \|\| !filmeAVista\(\)/, 'quem está mais abaixo na página não fica com uma caixa vazia');
});
