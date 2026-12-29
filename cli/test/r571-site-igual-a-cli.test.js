import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';

// R571 (D505): o que a demonstração do site mostra é o que o sniper mostra. Aqui não se comparam frases: escrevem-se os ficheiros que o sniper teria em cada
// momento, corre-se o código verdadeiro (a leitura dos ficheiros, os fluxos com teclas, o Ink) e compara-se o ecrã inteiro, com as cores, célula a célula.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { EcraEstado } = await import('../src/app.js');
const { teclasVivas } = await import('../src/ecra-estado.js');
const { lerDadosReais } = await import('../src/dados-reais.js');
const { juntarPainel } = await import('../src/dados-dos-paineis.js');
const motor = await import('../../site/src/demonstracao/motor.mjs');
const ecras = await import('../../site/src/demonstracao/ecras.mjs');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const requerer = createRequire(import.meta.url);
const { criarPainel } = requerer('../../src/painel.js');
const { resumoSlots, interpretarEvento } = requerer('../../src/horarios.js');
const { CENARIOS } = requerer('../../src/cenarios.js');

const TAMANHOS = [{ colunas: 120, linhas: 36 }, { colunas: 100, linhas: 34 }, { colunas: 80, linhas: 30 }];
const DIAS = { seg: '08', ter: '09', qua: '10', qui: '11', sex: '12' };
const em = hms => `${motor.DIA_H}T${hms}.000Z`;
const passarTudo = e => { while (motor.espera(e) !== null) e = motor.passar(e); return e; };
const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
/** As linhas pintadas, sem depender da ordem dos códigos de cor. */
const celulas = quadro => ecras.linhasDoQuadro(quadro).map(l => { const juntas = []; for (const [t, ...cor] of l) { const antes = juntas.at(-1); if (antes && JSON.stringify(antes[1]) === JSON.stringify(cor)) antes[0] += t; else juntas.push([t, cor]); } return juntas; });
const texto = quadro => celulas(quadro).map(l => l.map(p => p[0]).join('').trimEnd()).join('\n').trimEnd();
function iguais(doSite, daCli, nome) {
    assert.equal(texto(doSite), texto(daCli), nome);
    assert.deepEqual(celulas(doSite), celulas(daCli), `${nome}: as cores`);
}

/** Escreve os ficheiros do sniper no instante dado e devolve o estado que a CLI tira deles. */
function comFicheiros(e, pasta) {
    const f = motor.guiao(e)[e.instante], real = e.real !== false, canal = motor.canalDe(f);
    const escrever = (nome, v) => { const c = path.join(pasta, nome); fs.mkdirSync(path.dirname(c), { recursive: true }); fs.writeFileSync(c, typeof v === 'string' ? v : JSON.stringify(v)); return c; };
    const ucs = e.proposta.escolhas.map(x => motor.UCS.find(u => u.nome === x.uc));
    escrever('config.json', { diaExecucao: motor.DIA_H, horaExecucao: motor.HORA_H, unidadesCurriculares: e.proposta.escolhas.map(x => ({ nome: x.uc, perfis: { [x.tipo]: [x.turma, ...x.alternativas].map(t => t.codigo) } })) });
    const evento = t => { const ev = { titulo: `XPTO${t.codigo}(Sala ${t.edificio}.${t.codigo.at(-1)})`, inicioStr: `2027-02-${DIAS[t.dia]} ${t.inicio}`, fimStr: `2027-02-${DIAS[t.dia]} ${t.fim}` }; const minutos = s => Date.parse(`${s.replace(' ', 'T')}:00Z`) / 60000; return { ...ev, inicio: minutos(ev.inicioStr), fim: minutos(ev.fimStr) }; };
    const retrato = escrever('retratos/padrao/ultimo.json', { versao: 1, lidoEm: em(motor.CORRIDA.leitura), ucs: ucs.map(u => ({ nome: u.nome, codigo: u.codigo, turmas: u.turmas.map(t => ({ codigo: t.codigo, vagas: t.vagas, estado: null, docentes: [], eventos: [evento(t)], horario: resumoSlots([evento(t)]) })) })) });
    fs.utimesSync(retrato, new Date(em(motor.CORRIDA.leitura)), new Date(em(motor.CORRIDA.leitura)));
    escrever('estado.json', { versao: 1, ucs: Object.fromEntries(Object.entries(f.feitas).map(([uc, turma]) => [uc, real ? { uc, fase: 'confirmada', sucesso: true, turma } : { uc, fase: 'pendente', sucesso: true, simulado: true, turma }])) });
    const prontos = f.pontos ? ['Computador', 'Rede e relógio', 'Sessão', 'Horários', 'Página', 'Monitor e avisos'] : ['Rede e relógio', 'Computador'];
    const agendador = escrever('agendador.estado.json', {
        versao: 1, fase: f.fase, modo: real ? 'gravacao' : 'simulacao', horaH: em(`${motor.HORA_H}:00`), pid: motor.CORRIDA.pid, iniciadoEm: em(motor.CORRIDA.inicio), atualizadoEm: em(f.fimEm ?? f.agora), cadeiras: ucs.map(u => u.nome),
        prontidao: prontos.map(nome => ({ nome, ok: true })), ...(f.pontos ? { pontos: motor.PONTOS.map(([nome], i) => ({ nome, feito: i < f.pontos })) } : {}), desvioRelogioMs: motor.CORRIDA.desvioMs, incertezaRelogioMs: motor.CORRIDA.incertezaMs,
        verificacoes: [...motor.HOST.map(([nome, detalhe]) => ({ nome, ok: true, detalhe, em: em(motor.PONTOS[f.pontos - 1]?.[1] ?? '14:02:41') })), ...(f.pontos ? ['Sessão', 'Horários', 'Página'].map(nome => ({ nome, ok: true, em: em(f.pontos > 1 ? '16:36:39' : '15:46:47') })) : [])]
    });
    const vagas = Object.fromEntries(ucs.filter(u => f.esgotadas[u.nome]).map(u => [u.codigo, { nome: u.nome, em: em(f.vagasEm[u.nome]), turmas: Object.fromEntries(u.turmas.map(t => [t.codigo, { vagas: t.codigo === f.esgotadas[u.nome] ? 0 : t.vagas, estado: '' }])) }]));
    escrever('ao-vivo.json', { versao: 1, pid: 1, origem: 'inscrever', ensaio: false, emCurso: canal.ativo, atualizadoEm: em(canal.atualizadoEm), vagas, ligacao: { ...canal.ligacao, amostras: canal.ms.map(ms => ({ em: '', estado: 200, ms })) },
        alvoEm: em(`${motor.HORA_H}:00`), cadeiras: Object.entries(f.tempos).map(([nome, tempos]) => ({ nome, etapa: Object.keys(tempos).at(-1), desde: '', tempos: Object.fromEntries(Object.entries(tempos).map(([etapa, hms]) => [etapa, em(hms)])), ...(f.emCurso?.uc === nome && f.emCurso.turma ? { turma: f.emCurso.turma } : {}) })) });
    const registo = escrever('agendador.log', f.registo.map(r => `${em(r.hora)} ${r.texto}\n`).join(''));
    const agora = new Date(em(f.agora));
    const estado = lerDadosReais({ caminhoAgendador: agendador, caminhoEstado: path.join(pasta, 'estado.json'), caminhoRegisto: registo, caminhoLock: path.join(pasta, 'x.lock'), caminhoConfig: path.join(pasta, 'config.json'), agora, fuso: 'UTC', pidVivo: () => true, versaoInstalada: null });
    return juntarPainel(estado, criarPainel({ raiz: pasta, env: {}, agora: () => agora, verificacao: () => ({ disponivel: true, ativa: true, ultima: null }) })());
}

const VIVAS = teclasVivas({ comEnsaio: true, comAutopiloto: true, comConfiguracoes: true, comResultado: true });
for (const real of [true, false]) {
    test(`571: a hora H do site é a que o sniper desenha com os ficheiros desse momento (${real ? 'gravação real' : 'simulação'})`, () => {
        const pasta = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-site-')));
        try {
            let e = motor.irPara('hora', { real }), vistos = 0;
            for (;;) {
                const estado = comFicheiros(e, pasta);
                for (const tamanho of [...TAMANHOS, ...(vistos % 5 ? [] : [{ colunas: 216, linhas: 62 }])]) iguais(ecras.quadroDe(e, tamanho), renderToString(h(EcraEstado, { ...tamanho, estado, vivas: VIVAS }), { columns: tamanho.colunas }), `instante ${e.instante} a ${tamanho.colunas}×${tamanho.linhas}`);
                vistos++;
                e = e.instante ? e : motor.tecla(e, 'Enter');
                if (vistos === 1) continue;
                if (motor.espera(e) === null) break;
                e = motor.passar(e);
            }
            assert.equal(motor.etapaDe(e), 'resultado');
            assert.ok(vistos > 15, `só ${vistos} instantes`);
        } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
    });
}

// ── Do primeiro ecrã ao último «sim» ──
const { EcraBoasVindas, EcraArranque } = await import('../src/ecra-arranque.js');
const { EcraCredenciais } = await import('../src/ecra-credenciais.js');
const NADA = { existe: false, utilizador: false, palavraPasse: false };
const TECLAS = { Enter: '\r', Esc: '\u001B', cima: '\u001B[A', baixo: '\u001B[B', esquerda: '\u001B[D', direita: '\u001B[C', espaco: ' ' };
const desenhado = (no, colunas) => renderToString(no, { columns: colunas });

test('571: as boas-vindas, o arranque e as credenciais são os ecrãs da CLI', () => {
    for (const t of TAMANHOS) {
        const comum = { ...t, modo: 'simulacao', hora: '09:41' };
        let e = motor.inicio();
        for (let pagina = 0; pagina < 4; pagina++, e = motor.tecla(e, 'Enter')) iguais(ecras.quadroDe(e, t), desenhado(h(EcraBoasVindas, { ...comum, credenciais: NADA, turmasPorEscolher: 0, comAutomacao: true, comIA: true, pagina }), t.colunas), `boas-vindas ${pagina + 1}`);
        iguais(ecras.quadroDe(e, t), desenhado(h(EcraArranque, { ...comum, credenciais: NADA, comFluxo: true }), t.colunas), 'arranque');
        for (const passo of ['utilizador', 'palavra', 'feito']) {
            e = passarTudo(motor.tecla(e, 'Enter'));
            iguais(ecras.quadroDe(e, t), desenhado(h(EcraCredenciais, { ...comum, passo, ...(passo === 'utilizador' ? { texto: motor.UTILIZADOR } : {}) }), t.colunas), passo);
        }
    }
});

/** O iA verdadeiro, com um lançador que escreve o que o núcleo escreveria, e a demonstração a par: as mesmas teclas nos dois, e o mesmo ecrã depois de cada uma. */
async function percorrerOIA(tamanho, { preferencias = [], cenario = false, armar = 'sim' } = {}) {
    const f = { pedido: null, armou: 0 };
    const a = render(h(FluxoAutopiloto, {
        modo: 'simulacao', hora: '09:41', ...tamanho, semMovimento: true, aoTerminar() {}, aoEscolher() {}, aoSair() {},
        lancar: p => { f.pedido = p; return { cancelar() {}, pid: 1 }; },
        lerModoEnv: () => 'simulacao-escrita', escreverModo: () => ({ mudou: true }), lerConta: () => ({ utilizador: motor.UTILIZADOR }), armarGravacao: () => { f.armou++; return { mudou: true }; },
        lerAutomacao: () => ({ plano: { ok: true, passos: motor.PASSOS_DA_AUTOMACAO.map((texto, i) => ({ id: `p${i}`, texto })) }, alvo: { dia: motor.DIA_H, hora: motor.HORA_H }, estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false } }),
        executarAutomacao: () => ({ ok: true, despertar: motor.DESPERTAR, despertares: [motor.DESPERTAR] })
    }));
    let e = motor.irPara('ia'), ecrasVistos = 0;
    const conferir = async nome => {
        for (let i = 0; i < 25; i++) { if (texto(a.lastFrame()) === texto(ecras.quadroDe(e, tamanho))) break; await esperar(20); }
        iguais(ecras.quadroDe(e, tamanho), a.lastFrame(), `${nome} (${e.fase}) a ${tamanho.colunas}×${tamanho.linhas}`); ecrasVistos++;
    };
    const os2 = async (...teclas) => { for (const t of teclas) { a.stdin.write(TECLAS[t] ?? t); await esperar(); e = ecras.premir(e, t, tamanho); await conferir(`depois de «${t}»`); } };
    const acabar = async linhas => {
        const { fase } = e;
        for (const l of motor.LEITURAS[fase].registo) { f.pedido.aoLinha(l); e = motor.passar(e); await conferir('a trabalhar'); }
        for (const l of linhas(e)) f.pedido.aoLinha(l);
        f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(); e = passarTudo(e); await conferir(`fim de ${fase}`);
    };
    await conferir('o aviso');
    await os2('s', 'i', 'm', 'Enter');
    await acabar(motor.linhasDasUcs);
    await os2('baixo', 'espaco', 'espaco', 'Enter', ...preferencias, 'Enter');
    await acabar(motor.linhasDaProposta);
    await os2('baixo', 'baixo', 'cima', 'd', 'baixo', 'Esc');
    if (cenario) { await os2('c', 'baixo', 'Enter'); await acabar(motor.linhasDaProposta); }
    await os2('Esc', 'Enter');
    await acabar(motor.linhasDaProposta);
    await os2('s', 'i', 'm', 'Enter');
    await acabar(() => motor.LINHAS_DO_APLICAR);
    await os2('s', 'i', 'm');
    a.stdin.write('\r'); await esperar(200); e = passarTudo(motor.tecla(e, 'Enter')); await conferir('a automação instalada');
    await os2(...armar.split(''), 'Enter');
    a.unmount();
    return { e, armou: f.armou, ecrasVistos };
}

for (const tamanho of TAMANHOS) test(`571: o iA do site é o da CLI, tecla a tecla, a ${tamanho.colunas}×${tamanho.linhas}`, async () => {
    const { e, armou, ecrasVistos } = await percorrerOIA(tamanho, { preferencias: ['direita', 'direita', 'direita', 'direita', 'espaco', 'baixo', 'direita'], cenario: true });
    assert.equal(armou, 1); assert.equal(e.real, true); assert.ok(ecrasVistos > 35, `só ${ecrasVistos}`);
});
test('571: quem não escreve «sim» no fim fica em simulação, no site e na CLI', async () => {
    const { e, armou } = await percorrerOIA(TAMANHOS[0], { armar: 'nao' });
    assert.equal(armou, 0); assert.equal(e.real, false);
});

test('571: os cenários do site são os do núcleo, com os mesmos nomes', () => {
    for (const c of motor.CENARIOS) assert.equal(CENARIOS.find(x => x.id === c.id)?.rotulo, c.rotulo, c.id);
});

test('571: cada frase do registo da demonstração e dos estados de exemplo é uma que o núcleo escreve', () => {
    const src = path.join(import.meta.dirname, '../../src');
    const fontes = fs.readdirSync(src).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
    const doExemplo = ESTADOS_DEMO.filter(d => d.id !== 'sem-dados').flatMap(d => d.registo).filter(r => r.hora !== '--:--:--').map(r => r.texto); // os estados de exemplo da CLI
    for (const frase of [...[true, false].flatMap(real => motor.guiao(motor.irPara('hora', { real })).at(-1).registo.map(r => r.texto)), ...doExemplo]) {
        // só as palavras fixas da frase: os nomes, as turmas, as horas e os números são dados
        const fixa = frase.replace(/^\[[^\]]*\] /u, '').split(/"[^"]*"|\([^)]*\)|\b(?:TP|PL|T)\d\b|T-\d+|\d[\d:.,-]*(?:T[\d:.]+Z)?|: |—/u).map(x => x.trim().replace(/[.;]+$/u, '')).filter(x => /\p{L}{4}/u.test(x) && !motor.UCS.some(u => x.includes(u.nome)));
        if (motor.UCS.some(u => frase.startsWith(`${u.nome}:`))) continue; // o resumo final, uma linha por cadeira
        assert.ok(fixa.length, frase);
        for (const parte of fixa) assert.ok(fontes.includes(parte), `«${parte}», de «${frase}», não está no núcleo`);
    }
});

test('571: num telemóvel nada se corta na semana, e nenhuma linha passa da largura', () => {
    const e = { ...motor.irPara('ativar'), fase: 'proposta' }, hora = motor.irPara('resultado');
    for (const [estado, nome] of [[e, 'proposta'], [hora, 'hora H']]) for (const colunas of [40, 42, 44, 50, 60, 79]) {
        assert.ok(!texto(ecras.quadroDe(estado, ecras.tamanhoPara(estado, colunas))).split('\n').slice(0, 3).join('').includes('…'), `${nome} a ${colunas}: a situação no topo escreve-se inteira ou não se escreve`);
        const tamanho = ecras.tamanhoPara(estado, colunas), linhas = texto(ecras.quadroDe(estado, tamanho)).split('\n');
        assert.ok(linhas.length <= tamanho.linhas, `${nome} a ${colunas}: ${linhas.length} linhas em ${tamanho.linhas}`);
        assert.ok(linhas.every(l => [...l].length <= tamanho.colunas), `${nome} a ${colunas}`);
        const i = linhas.findIndex(l => /seg\S* +ter\S* +qua\S* +qui\S* +sex/u.test(l));
        assert.ok(i > 0, `${nome} a ${colunas}: sem semana`);
        assert.ok(!linhas.slice(i, i + 10).some(l => /[A-Z]\S*…/u.test(l)), `${nome} a ${colunas}: ${linhas.slice(i, i + 10).join('\n')}`);
    }
});

test('571: as imagens do Início são os ecrãs de agora', async () => {
    const { ecrasDoInicio } = await import('../../site/scripts/ecras-do-inicio.mjs');
    const ecrasDoSite = ecrasDoInicio();
    assert.deepEqual(ecrasDoSite.map(e => `${e.nome}.svg`).sort(), fs.readdirSync(path.join(import.meta.dirname, '../../site/public/demo')).filter(f => f.endsWith('.svg')).sort());
    const inicioDoSite = fs.readFileSync(path.join(import.meta.dirname, '../../site/src/pages/index.astro'), 'utf8');
    for (const { nome } of ecrasDoSite) assert.ok(inicioDoSite.includes(`'${nome}'`), `${nome} não se mostra`);
    for (const { nome, svg } of ecrasDoSite) assert.ok(fs.readFileSync(path.join(import.meta.dirname, `../../site/public/demo/${nome}.svg`), 'utf8') === svg, `${nome}.svg está desatualizado: npm --prefix site run demo`);
});

test('571: um toque no ecrã da demonstração faz o que a tecla faz', () => {
    const t = TAMANHOS[0], celula = (e, palavra, daLinha = () => true) => { const linhas = texto(ecras.quadroDe(e, t)).split('\n'), y = linhas.findLastIndex(l => l.includes(palavra) && daLinha(l)); assert.ok(y >= 0, palavra); return [linhas[y].indexOf(palavra), y]; };
    const tocar = (e, ...onde) => ecras.toqueEm(e, ...celula(e, ...onde), t);
    const ucs = passarTudo(motor.tecla(motor.tecla(motor.irPara('ia'), 'sim'), 'Enter')), prefs = motor.tecla(ucs, 'Enter');
    motor.UCS.forEach((u, i) => assert.equal(tocar(ucs, u.nome), `uc:${i}`));
    assert.equal(tocar(ucs, 'Enter'), 'Enter');
    assert.equal(tocar(prefs, 'sex'), 'dia:4');
    assert.equal(ecras.toqueEm(prefs, 1, 1, t), null);
    const cenarios = { ...motor.irPara('ativar'), fase: 'cenarios' };
    assert.equal(tocar(cenarios, cenarios.cenarios[0].rotulo), 'cen:1');
    const estado = motor.irPara('hora');
    assert.equal(tocar(estado, 'Registo'), '6');
    assert.equal(tocar({ ...estado, foco: 6 }, 'Registo'), null);
    assert.equal(tocar(estado, 'BD', l => /BD .*(?:em mira|inscrit|simulad|assegurad)/.test(l)), 'alvo:2');
    assert.equal(tocar(estado, 'Ensaio'), 'e');
    assert.equal(tocar(estado, 'ajuda'), '?');
});

test('571: num telemóvel, o «sim» que se escreve fica à vista', () => {
    const e = motor.tecla({ ...motor.irPara('ativar'), fase: 'proposta', texto: '' }, 'sim');
    for (const colunas of [40, 42, 50]) assert.match(texto(ecras.quadroDe(e, ecras.tamanhoPara(e, colunas))).replace(/[│\s]+/gu, ' '), /para guardar a configuração: sim▏/, `${colunas}`);
});
