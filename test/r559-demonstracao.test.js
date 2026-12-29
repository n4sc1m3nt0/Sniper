'use strict';
// R559 (D487, o dono: «Começa a demonstração e inclui o setup wizard»): a demonstração do sniper no site, para o ver a trabalhar sem o
// instalar. Aqui prova-se o motor (teclas e tempo); que os ecrãs são os da CLI, célula a célula, prova-se em cli/test/r571-site-igual-a-cli.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const SITE = path.join(__dirname, '..', 'site');
const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(SITE, f), 'utf8');
const { lerPreferenciasSimples, paraPreferenciasHorario, resumoDasPreferencias } = require('../src/preferenciasSimples.js');

/** @returns {Promise<any>} */
const carregar = () => import(String(require('node:url').pathToFileURL(path.join(SITE, 'src/demonstracao/motor.mjs'))));
const teclar = (/** @type {any} */ m, /** @type {any} */ e, /** @type {string[]} */ ...t) => t.reduce((a, x) => m.tecla(a, x), e);
const passarTudo = (/** @type {any} */ m, /** @type {any} */ e) => { let n = 0; while (m.espera(e) !== null) { e = m.passar(e); assert.ok(++n < 500, 'o tempo não acaba'); } return e; };
/** @param {any} m @param {any} preferencias */
const proposta = (m, preferencias) => m.propor(m.UCS.map((/** @type {any} */ u) => u.codigo), { ...m.irPara('ia').preferencias, ...preferencias });
const aulasDas = (/** @type {any} */ p) => p.escolhas.flatMap((/** @type {any} */ x) => x.turma.aulas);
const minutos = (/** @type {string} */ hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

test('559: percorre-se tudo só com o botão principal, das boas-vindas ao resultado', async () => {
    const m = await carregar();
    let e = m.inicio();
    const vistas = new Set();
    for (let i = 0; i < 80 && m.etapaDe(e) !== 'resultado'; i++) {
        e = passarTudo(m, e);
        vistas.add(m.etapaDe(e));
        const { botoes } = m.desenhar(e);
        if (m.etapaDe(e) === 'resultado') break;
        assert.ok(botoes.length, `sem botão em ${e.fase}`);
        e = m.tecla(e, botoes[0].tecla);
    }
    assert.deepEqual([...vistas], m.ETAPAS.map((/** @type {any} */ x) => x.id));
    assert.equal(e.real, true);
});

test('559: um «sim» mal escrito não faz nada, e o campo só aceita texto curto', async () => {
    const m = await carregar();
    const aviso = m.irPara('ia');
    assert.equal(teclar(m, aviso, 'n', 'o', 'Enter').fase, 'aviso');
    assert.equal(teclar(m, aviso, 'Enter').fase, 'aviso');
    assert.equal(teclar(m, aviso, 's', 'i', 'm', 'x', 'apagar', 'Enter').fase, 'a-ler');
    assert.ok(teclar(m, aviso, ...'x'.repeat(60).split('')).texto.length <= 20);
});

test('559: nada do que se escreve entra nas credenciais', async () => {
    const m = await carregar();
    let e = m.tecla(m.irPara('conta'), 'Enter');
    e = passarTudo(m, teclar(m, e, 'r', 'o', 'd'));
    assert.equal(e.texto, m.UTILIZADOR);
    assert.match(m.UTILIZADOR, /exemplo/);
    e = passarTudo(m, teclar(m, e, 'Enter', 'q', 'w'));
    assert.ok(!JSON.stringify([m.desenhar(e), e]).includes('qw'));
});

test('559: sem UCs marcadas não segue; as que se desmarcam ficam fora da proposta', async () => {
    const m = await carregar();
    const escolher = passarTudo(m, teclar(m, m.irPara('ia'), 'sim', 'Enter'));
    assert.equal(teclar(m, escolher, 'a', 'Enter').fase, 'escolher');
    const e = passarTudo(m, teclar(m, escolher, 'espaco', 'Enter', 'Enter'));
    assert.equal(e.proposta.escolhas.length, 4);
    assert.equal(m.estadoDaCli({ ...m.irPara('hora'), proposta: e.proposta }).contagem, '0/4');
    assert.ok(!e.proposta.escolhas.some((/** @type {any} */ x) => x.uc === m.UCS[0].nome));
});

test('559: com o «sim» já escrito só fica o botão de confirmar, e um botão nunca escreve no campo', async () => {
    const m = await carregar();
    let e = passarTudo(m, teclar(m, m.irPara('ia'), 'sim', 'Enter'));
    e = passarTudo(m, teclar(m, e, 'Enter', 'Enter'));
    assert.deepEqual(m.desenhar(e).outros.map((/** @type {any} */ b) => m.tecla(e, b.tecla).fase), ['detalhes', 'cenarios', 'preferencias']);
    const escrito = m.desenhar(m.tecla(e, 'sim'));
    assert.deepEqual([escrito.botoes.map((/** @type {any} */ b) => b.tecla), escrito.outros], [['Enter'], []]);
});

test('559: a proposta respeita as preferências e nunca sobrepõe aulas', async () => {
    const m = await carregar();
    const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex'];
    for (let mascara = 0; mascara < 32; mascara++) {
        for (const periodo of ['qualquer', 'manha', 'tarde']) {
            const p = proposta(m, { livres: DIAS.filter((_, i) => mascara & (1 << i)), periodo });
            assert.equal(p.escolhas.length, 5);
            const aulas = aulasDas(p);
            for (const a of aulas) for (const b of aulas) if (a !== b) assert.ok(a.dia !== b.dia || minutos(a.fim) <= minutos(b.inicio) || minutos(b.fim) <= minutos(a.inicio), `${JSON.stringify(a)} × ${JSON.stringify(b)}`);
            for (const x of p.escolhas) for (const alt of x.alternativas) assert.ok(!aulas.some((/** @type {any} */ a) => !x.turma.aulas.includes(a) && alt.aulas.some((/** @type {any} */ b) => a.dia === b.dia && minutos(a.inicio) < minutos(b.fim) && minutos(b.inicio) < minutos(a.fim))), 'um plano B que choca');
        }
    }
    const porDia = (/** @type {any} */ p) => Math.max(...DIAS.map(d => aulasDas(p).filter((/** @type {any} */ a) => a.dia === d).length));
    assert.ok(porDia(proposta(m, {})) <= 2, 'sem pedir nada, nenhum dia fica com mais de duas aulas');
    for (const dia of DIAS) assert.ok(aulasDas(proposta(m, { livres: [dia] })).every((/** @type {any} */ a) => a.dia !== dia), `${dia} livre`);
    for (const [periodo, de, ate] of [['manha', 8, 13], ['tarde', 13, 20]]) { // só de manhã ou só de tarde cabe tudo; com a sexta livre, no máximo uma aula fica fora, e a proposta di-lo
        const fora = (/** @type {any} */ p) => p.escolhas.filter((/** @type {any} */ x) => x.turma.aulas.some((/** @type {any} */ a) => minutos(a.inicio) < Number(de) * 60 || minutos(a.fim) > Number(ate) * 60));
        assert.equal(fora(proposta(m, { periodo })).length, 0, String(periodo));
        const semSexta = proposta(m, { livres: ['sex'], periodo });
        assert.ok(aulasDas(semSexta).every((/** @type {any} */ a) => a.dia !== 'sex')); assert.ok(fora(semSexta).length <= 1, String(periodo));
        for (const x of fora(semSexta)) assert.ok(x.motivos.includes('fora das janelas preferidas'));
    }
});

test('576: a semana da demonstração parece a de um aluno: a maior parte das cadeiras tem duas aulas, em dias diferentes', async () => {
    const m = await carregar();
    for (const u of m.UCS) for (const t of u.turmas) {
        assert.equal(new Set(t.aulas.map((/** @type {any} */ a) => a.dia)).size, t.aulas.length, `${u.sigla} ${t.codigo}: duas aulas no mesmo dia`);
        assert.equal(t.aulas.length, u.turmas[0].aulas.length, `${u.sigla}: as turmas têm todas o mesmo número de aulas`);
    }
    assert.ok(m.UCS.filter((/** @type {any} */ u) => u.turmas[0].aulas.length === 2).length >= 4);
    for (const p of [{}, { livres: ['sex'] }, { periodo: 'manha' }, { periodo: 'tarde' }]) assert.equal(aulasDas(proposta(m, p)).length, 9);
    for (const p of [{}, { livres: ['sex'] }]) assert.ok(proposta(m, p).escolhas.filter((/** @type {any} */ x) => x.alternativas.length).length >= 3, 'há planos B que se vejam');
    assert.equal(m.estadoDaCli(m.irPara('hora')).painel.semana.aulas.length, 9);
});

test('559: quando um dia livre não se consegue, a proposta diz em que turmas falhou', async () => {
    const m = await carregar();
    const p = proposta(m, { livres: ['seg', 'ter', 'qua', 'qui', 'sex'] });
    assert.ok(p.escolhas.every((/** @type {any} */ x) => x.motivos.includes(`aula num dia livre (${x.turma.aulas[0].dia})`)));
});

test('559: a linha das preferências é a que o núcleo escreve', async () => {
    const m = await carregar();
    const { argumentoDasPreferencias } = await import(String(require('node:url').pathToFileURL(path.join(__dirname, '../cli/src/preferencias-do-ia.js'))));
    const doNucleo = (/** @type {any} */ p) => resumoDasPreferencias(paraPreferenciasHorario(lerPreferenciasSimples(argumentoDasPreferencias(p))));
    const base = m.irPara('ia').preferencias;
    for (const mudanca of [{}, { livres: ['sex'] }, { livres: ['seg', 'sab'], periodo: 'manha', almoco: false }, { periodo: 'tarde', buracos: false, edificio: true, horas: '6' }, { almoco: false, buracos: false }]) {
        assert.equal(m.linhaDasPreferencias({ ...base, ...mudanca }), doNucleo({ ...base, ...mudanca }));
    }
});

test('559: à hora H uma turma esgota e o plano B entra; em simulação nada se grava', async () => {
    const m = await carregar();
    const real = passarTudo(m, m.tecla(m.irPara('hora', { real: true }), 'Enter'));
    const estado = m.estadoDaCli(real), registoDe = (/** @type {any} */ e) => m.guiao(e).at(-1).registo.map((/** @type {any} */ r) => r.texto).join('\n'), registo = registoDe(real);
    const [, esgotada, uc] = /Turma "(\S+)" sem vagas [^\n]+\n\[([^\]]+)\]/.exec(registo) ?? [];
    assert.ok(uc, registo);
    const escolha = real.proposta.escolhas.find((/** @type {any} */ x) => x.uc === uc);
    assert.equal(escolha.turma.codigo, esgotada);
    assert.match(registo, new RegExp(`Confirmado na lista de inscrições: ${uc} aparece com a turma ${escolha.alternativas[0].codigo} `));
    assert.equal(estado.contagem, '5/5');
    assert.ok(m.desenhar(real).notificacao);

    const simulado = passarTudo(m, m.tecla(m.irPara('hora', { real: false }), 'Enter'));
    const doSimulado = m.estadoDaCli(simulado);
    assert.ok(doSimulado.alvos.every((/** @type {any} */ a) => a.estado === 'simulado'));
    assert.match(m.desenhar(simulado).notificacao, /nada gravado/);
    assert.doesNotMatch(registoDe(simulado), /Confirmado|sem vagas/);
});

test('559: nas credenciais as teclas não escrevem nada: o exemplo preenche-se sozinho', async () => {
    const m = await carregar();
    for (const fase of ['utilizador', 'palavra']) assert.equal(m.tecla({ ...m.irPara('conta'), fase }, 'x').texto, '', fase);
});

test('559: a página diz que é uma demonstração, não pede dados e não envia nada', () => {
    const pagina = ler('src/pages/demonstracao.astro'), script = ler('src/scripts/demonstracao.ts');
    assert.match(pagina, /dados (?:são )?inventados/);
    assert.match(pagina, /Não escrevas aqui/);
    assert.doesNotMatch(pagina, /<input|<form|<textarea/);
    assert.doesNotMatch(script + ler('src/demonstracao/motor.mjs'), /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML/);
    assert.match(pagina, /<noscript>/);
});

test('559: chega-se lá do topo, do Início e do sitemap', () => {
    assert.match(ler('src/layouts/Base.astro'), /href: '\/demonstracao'/);
    for (const f of ['src/pages/index.astro', 'src/components/Instalacao.astro']) assert.equal((ler(f).match(/href="\/demonstracao"/g) ?? []).length, 1, f); // uma na secção «No terminal», outra na abertura
    assert.ok(ler('public/sitemap.txt').split('\n').includes('https://rodrigonascimento.dev/demonstracao'));
});
