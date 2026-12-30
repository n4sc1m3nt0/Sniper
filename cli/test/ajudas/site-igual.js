import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';

// R571 (D505): comparar o ecrã da demonstração do site com o da CLI, célula a célula. A hora H corre em ficheiros próprios (`varrimento-site-*.test.js`), por causa do limite de tempo.
process.env.FORCE_COLOR = '3';
const { renderToString } = await import('ink');
const { EcraEstado } = await import('../../src/app.js');
const { teclasVivas } = await import('../../src/ecra-estado.js');
const { lerDadosReais } = await import('../../src/dados-reais.js');
const { juntarPainel } = await import('../../src/dados-dos-paineis.js');
const motor = await import('../../../site/src/demonstracao/motor.mjs');
const ecras = await import('../../../site/src/demonstracao/ecras.mjs');
const requerer = createRequire(import.meta.url);
const { criarPainel } = requerer('../../../src/painel.js');
const { resumoSlots } = requerer('../../../src/horarios.js');

export const TAMANHOS = [{ colunas: 120, linhas: 36 }, { colunas: 100, linhas: 34 }, { colunas: 80, linhas: 30 }];
const DIAS = { seg: '08', ter: '09', qua: '10', qui: '11', sex: '12' };
const em = hms => `${motor.DIA_H}T${hms}${hms.includes('.') ? '' : '.000'}Z`;
const HEX = (r, g, b) => `#${[r, g, b].map(n => Number(n).toString(16).padStart(2, '0')).join('')}`;
/** As linhas do ecrã em pedaços da mesma cor: `[texto, frente, fundo, negrito]`. O Ink só escreve cores de 24 bits, negrito e os seus fins. */
function linhasDoQuadro(quadro) {
    let frente = null, fundo = null, forte = false;
    return quadro.split('\n').map(l => {
        const pedacos = [];
        for (const p of l.split(/(\u001B\[[0-9;]*m)/u)) {
            const m = /^\u001B\[([0-9;]*)m$/u.exec(p);
            if (!m) { if (p) pedacos.push([p, frente, fundo, forte]); continue; }
            const n = m[1].split(';').map(Number);
            if (n[0] === 38) frente = HEX(...n.slice(2)); else if (n[0] === 48) fundo = HEX(...n.slice(2));
            else if (n[0] === 39) frente = null; else if (n[0] === 49) fundo = null; else if (n[0] === 1) forte = true; else if (n[0] === 22) forte = false; else if (n[0] === 0) { frente = fundo = null; forte = false; }
        }
        return pedacos;
    });
}
/** As linhas pintadas, sem depender da ordem dos códigos de cor. */
const celulas = quadro => linhasDoQuadro(quadro).map(l => { const juntas = []; for (const [t, ...cor] of l) { const antes = juntas.at(-1); if (antes && JSON.stringify(antes[1]) === JSON.stringify(cor)) antes[0] += t; else juntas.push([t, cor]); } return juntas; });
export const texto = quadro => celulas(quadro).map(l => l.map(p => p[0]).join('').trimEnd()).join('\n').trimEnd();
export function iguais(doSite, daCli, nome) {
    assert.equal(texto(doSite), texto(daCli), nome);
    assert.deepEqual(celulas(doSite), celulas(daCli), `${nome}: as cores`);
}

/** R594: o que o canal ao vivo guarda de corridas anteriores, e a resposta do site quando esta abriu. */
const medidasDe = e => { const { passos, passosAntes, medianaNaAbertura } = motor.estadoDaCli(e).painel.aoVivo; return JSON.parse(JSON.stringify({ passos, passosAntes, medianaNaAbertura })); };
/** Escreve os ficheiros do sniper no instante dado e devolve o estado que a CLI tira deles. */
function comFicheiros(e, pasta) {
    const f = motor.guiao(e)[e.instante], real = e.real !== false, canal = motor.canalDe(f);
    const escrever = (nome, v) => { const c = path.join(pasta, nome); fs.mkdirSync(path.dirname(c), { recursive: true }); fs.writeFileSync(c, typeof v === 'string' ? v : JSON.stringify(v)); return c; };
    const ucs = e.proposta.escolhas.map(x => motor.UCS.find(u => u.nome === x.uc));
    escrever('config.json', { diaExecucao: motor.DIA_H, horaExecucao: motor.HORA_H, unidadesCurriculares: e.proposta.escolhas.map(x => ({ nome: x.uc, perfis: { [x.tipo]: [x.turma, ...x.alternativas].map(t => t.codigo) } })) });
    const eventos = t => t.aulas.map(a => { const ev = { titulo: `XPTO${t.codigo}(Sala ${t.codigo.at(-1)})`, inicioStr: `2027-02-${DIAS[a.dia]} ${a.inicio}`, fimStr: `2027-02-${DIAS[a.dia]} ${a.fim}` }; const minutos = s => Date.parse(`${s.replace(' ', 'T')}:00Z`) / 60000; return { ...ev, inicio: minutos(ev.inicioStr), fim: minutos(ev.fimStr) }; });
    const retrato = escrever('retratos/padrao/ultimo.json', { versao: 1, lidoEm: em(motor.CORRIDA.leitura), ucs: ucs.map(u => ({ nome: u.nome, codigo: u.codigo, turmas: u.turmas.map(t => ({ codigo: t.codigo, vagas: t.vagas, estado: null, docentes: motor.fundoDa(e).turmas[u.nome].find(x => x.codigo === t.codigo).docentes, eventos: eventos(t), horario: resumoSlots(eventos(t)) })) })) });
    escrever('retratos/padrao/vagas.json', motor.fundoDa(e).leituras.map(l => ({ em: l.em, vagas: Object.fromEntries(Object.entries(l.vagas).map(([k, n]) => { const [uc, turma] = k.split('|'); return [`${motor.UCS.find(u => u.nome === uc).codigo}|${turma}`, n]; })) })));
    fs.utimesSync(retrato, new Date(em(motor.CORRIDA.leitura)), new Date(em(motor.CORRIDA.leitura)));
    escrever('estado.json', { versao: 1, ucs: Object.fromEntries(Object.entries(f.feitas).map(([uc, turma]) => [uc, real ? { uc, fase: 'confirmada', sucesso: true, turma } : { uc, fase: 'pendente', sucesso: true, simulado: true, turma }])) });
    const prontos = f.pontos ? ['Computador', 'Rede e relógio', 'Sessão', 'Horários', 'Página', 'Monitor e avisos'] : ['Rede e relógio', 'Computador'];
    const agendador = escrever('agendador.estado.json', {
        versao: 1, fase: f.fase, modo: real ? 'gravacao' : 'simulacao', horaH: em(`${motor.HORA_H}:00`), pid: motor.CORRIDA.pid, iniciadoEm: em(motor.CORRIDA.inicio), atualizadoEm: em(f.fimEm ?? f.agora), cadeiras: ucs.map(u => u.nome),
        prontidao: prontos.map(nome => ({ nome, ok: true })), ...(f.pontos ? { pontos: motor.PONTOS.map(([nome], i) => ({ nome, feito: i < f.pontos })) } : {}), desvioRelogioMs: motor.CORRIDA.desvioMs, incertezaRelogioMs: motor.CORRIDA.incertezaMs,
        verificacoes: [...motor.HOST.map(([nome, detalhe]) => ({ nome, ok: true, detalhe, em: em(motor.PONTOS[f.pontos - 1]?.[1] ?? '14:02:41') })), ...(f.pontos ? ['Sessão', 'Horários', 'Página'].map(nome => ({ nome, ok: true, em: em(f.pontos > 1 ? '16:36:39' : '15:46:47') })) : [])]
    });
    const vagas = Object.fromEntries(ucs.filter(u => f.esgotadas[u.nome]).map(u => [u.codigo, { nome: u.nome, em: em(f.vagasEm[u.nome]), turmas: Object.fromEntries(u.turmas.map(t => [t.codigo, { vagas: t.codigo === f.esgotadas[u.nome] ? 0 : t.vagas, estado: '' }])) }]));
    escrever('ao-vivo.json', { versao: 1, pid: 1, origem: 'inscrever', ensaio: false, emCurso: canal.ativo, atualizadoEm: em(canal.atualizadoEm), vagas, ligacao: { ...canal.ligacao, amostras: canal.amostras }, acontecimentos: motor.acontecimentosDe(e, f),
        alvoEm: em(`${motor.HORA_H}:00`), ...medidasDe(e), cadeiras: Object.entries(f.tempos).map(([nome, tempos]) => ({ nome, etapa: Object.keys(tempos).at(-1), desde: '', tempos: Object.fromEntries(Object.entries(tempos).map(([etapa, hms]) => [etapa, em(hms)])), ...(f.emCurso?.uc === nome && f.emCurso.turma ? { turma: f.emCurso.turma } : {}) })) });
    const registo = escrever('agendador.log', f.registo.map(r => `${em(r.hora)} ${r.texto}\n`).join(''));
    const agora = new Date(em(f.agora));
    const estado = lerDadosReais({ caminhoAgendador: agendador, caminhoEstado: path.join(pasta, 'estado.json'), caminhoRegisto: registo, caminhoLock: path.join(pasta, 'x.lock'), caminhoConfig: path.join(pasta, 'config.json'), agora, fuso: 'UTC', pidVivo: () => true, versaoInstalada: null });
    const instante = Date.parse(em(`${motor.HORA_H}:00`)) + (f.ms ?? 0); // o relógio da previsão
    const ler = criarPainel({ raiz: pasta, env: {}, agora: () => agora, verificacao: () => ({ disponivel: true, ativa: true, ultima: null }) });
    return juntarPainel({ ...estado, instante }, { ...ler(), fundo: { ...ler.fundo(), computador: motor.fundoDa(e).computador } });
}

const VIVAS = teclasVivas({ comEnsaio: true, comAutopiloto: true, comConfiguracoes: true, comResultado: true });
/** A hora H inteira: cada instante da demonstração contra o ecrã que a CLI desenha com os ficheiros desse momento. @param {boolean} real */
export function horaHIgual(real) {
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
}
