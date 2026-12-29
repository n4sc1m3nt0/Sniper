'use strict';
/**
 * I4b-1 (C3.10): o fluxo do autopiloto, sem ecrã nem browser: lê a plataforma (fonte injetável, só leitura), propõe (`propostaDeTurmas`) e, se a
 * proposta for boa, escreve **só** `config.proposto.json`. Quem muda o `config.json` é o `aplicarProposta`, com o «sim» do utilizador (D205).
 * Falha fechado: uma leitura que não ficou completa não propõe nada (uma UC por ler podia sobrepor-se às outras) e nada se escreve.
 */
const { contar } = require('./plural');
const { escreverIcsDaProposta, NOME_DO_ICS } = require('./icsDaProposta');
const { guardarUniversoDoIA } = require('./universoDoRetrato');
const { cenariosDaProposta, preferenciasDoCenario, opcoesDoCenario, linhasDosCenarios, CENARIOS } = require('./cenarios');
const { guardarRetrato, pastaDosRetratos } = require('./retratosGuardados');
const { lerPlataforma } = require('./lerPlataforma');
const { propostaDeTurmas } = require('./proposta');
const { gravarProposta } = require('./configurar');
const { lerDatasDaLista } = require('./datasLista');
const { agendadorAtivo: agendadorAtivoReal } = require('./lock');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.resolve(__dirname, '..');
const { diffDeConfig, aplicarProposta, PASTA_DE_COPIAS } = require('./aplicarProposta');
const { caminhoConfig, lerJson } = require('./config');
const { lerCalendario, linhasDeAvisosIcs } = require('./calendarioIcs');
const { NOME_DA_PROPOSTA } = require('./configurar');
const { comVagasVistas } = require('./ordemDasUCs');
const { chave } = require('./choques');
const { conflitos } = require('./horarios');
const { robustez, linhaDaRobustez } = require('./robustez');
const { fraseDaLeitura, cadeirasPorLer } = require('./motivosDaLeitura');
const { resumoDaSituacao, ucsDoAlvo, notaDaUC, semSemanasEmComum } = require('./situacao');

/**
 * @typedef {{ estado: string, motivo?: string, lidoEm: string, retrato: ReturnType<typeof import('./retrato').montarRetrato> | null, proposta: ReturnType<typeof propostaDeTurmas> | null, caminho: string | null, situacao?: string[], cenarios?: ReturnType<typeof import('./cenarios').cenariosDaProposta>, cenario?: string, ensaio?: string | null, calendario?: string | null }} ResultadoDoAutopiloto
 */

/**
 * @param {{ fonte: import('./lerPlataforma').FonteDeLeitura, preferencias?: import('./otimizador').PreferenciasHorario & { calendarioIcs?: string }, inscritas?: any[], ucs?: string[], pasta?: string, agendadorAtivo?: () => { ativo: boolean, pid?: number }, agora?: () => Date, orcamento?: number, guardarPreferencias?: boolean, aceitarSobreposicoes?: boolean, cenario?: string }} pedido
 * @returns {Promise<ResultadoDoAutopiloto>}
 */
async function prepararProposta({ fonte, preferencias, inscritas, ucs, pasta = '.', agendadorAtivo, agora, orcamento, guardarPreferencias = false, aceitarSobreposicoes = false, cenario }) {
    // P2c-2b-2: o calendário pessoal lê-se antes de abrir a plataforma; sem ele (em falta, ilegível, fora da regra) não se propõe.
    /** @type {string | undefined} */
    let calendarioIcs;
    const nomeDoCalendario = preferencias?.calendarioIcs;
    if (nomeDoCalendario !== undefined && nomeDoCalendario !== '') {
        const calendario = lerCalendario(nomeDoCalendario, pasta);
        if (calendario.estado !== 'ok') return { estado: 'leitura-incompleta', motivo: `calendário: ${calendario.motivo}`, lidoEm: (agora ?? (() => new Date()))().toISOString(), retrato: null, proposta: null, caminho: null };
        calendarioIcs = calendario.texto;
    }
    const leitura = await lerPlataforma({ fonte, agendadorAtivo, agora });
    const hoje = (agora ?? (() => new Date()))(); // R525 (D434): a fase de cada UC conta-se a partir de hoje
    const porLer = cadeirasPorLer(leitura.retrato);
    if (!leitura.retrato || (leitura.estado !== 'completo' && !(leitura.motivo === 'leitura-falhou' && naoInterferem(porLer, leitura.retrato, ucs, hoje)))) {
        return { estado: 'leitura-incompleta', motivo: leitura.motivo, lidoEm: leitura.lidoEm, retrato: leitura.retrato, proposta: null, caminho: null };
    }
    const situacao = [...resumoDaSituacao(leitura.retrato.ucs, hoje), ...(porLer.length ? [`Não foi possível ler ${porLer.map(u => u.nome).join(', ')}, de outro semestre: não altera esta proposta.`] : [])];
    // R526 (item 2): com um cenário escolhido, a proposta usa o compromisso dele (as preferências que se guardam são as do aluno)
    const opcoes = { preferencias: cenario ? preferenciasDoCenario(cenario, preferencias ?? {}) : preferencias, inscritas, ucs, orcamento, calendarioIcs, aceitarSobreposicoes, agora: hoje, ...(cenario ? opcoesDoCenario(cenario) : {}) };
    const lida = propostaDeTurmas(leitura.retrato, opcoes); // Beta D7: o «sim» próprio
    const proposta = lida.config ? { ...lida, config: comVagasVistas(lida.config, leitura.retrato) } : lida; // R557 (D484)
    const cenarios = cenario ? [] : cenariosDaProposta(leitura.retrato, proposta, opcoes);
    try { guardarRetrato(leitura.retrato, { pasta: path.join(pasta, path.relative(RAIZ, pastaDosRetratos(process.env, RAIZ))), agora: hoje }); } catch (_) { /* R563: o ponto de partida da verificação diária; sem ele a proposta segue */ }
    let ensaio = /** @type {string | null} */ (null); // R526 (item 7): as tuas UCs para o `sniper ensaio`; se não se escrever, a proposta segue sem isso
    try { ensaio = proposta.estado === 'ok' ? guardarUniversoDoIA(leitura.retrato, pasta) : null; } catch (_) { ensaio = null; }
    let calendario = /** @type {string | null} */ (null); // R526 (item 11): o .ics do horário proposto
    try { calendario = proposta.estado === 'ok' ? escreverIcsDaProposta(leitura.retrato, proposta, pasta, hoje) : null; } catch (_) { calendario = null; }
    // Beta D2: com o passo das preferências, a proposta leva-as, para o mesmo «sim» as guardar no config.json.
    const paraGravar = proposta.config && guardarPreferencias ? { ...proposta.config, preferenciasHorario: preferencias ?? {} } : proposta.config;
    const caminho = proposta.estado === 'ok' && paraGravar ? gravarProposta(paraGravar, pasta) : null;
    return { estado: proposta.estado, lidoEm: leitura.lidoEm, retrato: leitura.retrato, proposta, caminho, situacao, cenarios, ensaio, calendario, ...(cenario ? { cenario: CENARIOS.find(c => c.id === cenario)?.rotulo } : {}) };
}

/**
 * R564: as páginas que falharam são todas de outro semestre, e nenhuma foi pedida? As aulas delas não calham nas mesmas semanas.
 * @param {{ codigo: string, regime?: string }[]} porLer @param {NonNullable<ResultadoDoAutopiloto['retrato']>} retrato @param {string[] | undefined} pedidas @param {Date} hoje
 */
function naoInterferem(porLer, retrato, pedidas, hoje) {
    const alvo = pedidas ?? ucsDoAlvo(retrato.ucs, hoje);
    const doAlvo = retrato.ucs.filter(u => alvo.includes(u.codigo));
    return doAlvo.length > 0 && porLer.every(u => !alvo.includes(u.codigo) && doAlvo.every(a => semSemanasEmComum(a.regime, u.regime)));
}

/**
 * I4b-2a: só a lista de UCs (uma página, sem abrir nenhuma UC), para o ecrã deixar escolher antes da leitura completa. Só lê; falha fechado.
 * R525 (D434): cada UC leva a nota do semestre e da fase, e `sugeridas` são as do semestre a preparar (o ecrã começa com essas marcadas).
 * @param {{ fonte: import('./lerPlataforma').FonteDeLeitura, agendadorAtivo?: () => { ativo: boolean, pid?: number }, agora?: () => Date }} pedido
 * @returns {Promise<{ estado: 'ok' | 'recusado' | 'falhou', motivo?: string, ucs: { codigo: string, nome: string, nota?: string }[], sugeridas?: string[] }>}
 */
async function listarUcs({ fonte, agendadorAtivo = agendadorAtivoReal, agora = () => new Date() }) {
    if (agendadorAtivo()?.ativo) return { estado: 'recusado', motivo: 'agendador-ativo', ucs: [] };
    if (!fonte || typeof fonte.lista !== 'function') return { estado: 'falhou', motivo: 'fonte-invalida', ucs: [] };
    let html;
    try { html = await fonte.lista(); } catch (_) { return { estado: 'falhou', motivo: 'lista-falhou', ucs: [] }; }
    const lidas = lerDatasDaLista(html).ucs;
    const hoje = agora();
    const ucs = lidas.map(u => ({ codigo: u.codigo, nome: u.nome, nota: notaDaUC(u, hoje) }));
    return ucs.length ? { estado: 'ok', ucs, sugeridas: ucsDoAlvo(lidas, hoje) } : { estado: 'falhou', motivo: 'sem-tabela', ucs: [] };
}

/** As linhas que o `--listar` escreve e a CLI lê: «UC código nome» e o total. O nome vem do site: uma linha só. */
function linhasDaListaDeUcs(/** @type {{ codigo: string, nome: string, nota?: string }[]} */ ucs, /** @type {string[] | undefined} */ sugeridas = undefined) {
    const notas = ucs.filter(u => u.nota).map(u => `NOTA ${u.codigo} ${String(u.nota).replace(/\s+/g, ' ').trim()}`); // R525 (D434)
    const sugestao = sugeridas ? [`SUGERIDAS ${sugeridas.length ? sugeridas.join(',') : '-'}`] : [];
    return [...ucs.map(u => `UC ${u.codigo} ${String(u.nome).replace(/\s+/g, ' ').trim()}`), ...notas, ...sugestao, `UCs: ${ucs.length}`];
}

const umaLinha = (/** @type {unknown} */ t) => String(t).replace(/\s+/g, ' ').trim();

/**
 * Beta D3 (U3): o porquê de cada UC de fora, em português, e o que fazer a seguir. O código do núcleo (`proposta.excluidas`) nunca vai cru para o ecrã.
 * @type {Record<string, { frase: string, passo: string | null }>}
 */
const MOTIVOS_DE_FORA = {
    'nao-pedida': { frase: 'não selecionada', passo: null },
    'inscricoes-fechadas': { frase: 'inscrições encerradas', passo: null }, // R525
    'sem-pagina': { frase: 'não foi possível ler a página', passo: 'Uma página não foi lida: corre o iA outra vez; se voltar a acontecer, o site pode ter mudado: escolhe essa UC à mão no site.' },
    'sem-turmas': { frase: 'ainda não foram publicadas turmas', passo: 'Turmas ou horários por publicar: tenta mais perto da abertura das inscrições.' },
    'pagina-desconhecida': { frase: 'o formato da página não foi reconhecido', passo: 'Página não reconhecida: corre o iA outra vez; se se repetir, escolhe essas turmas à mão no site.' }, // R562
    'sem-horario': { frase: 'ainda não foram publicados horários', passo: 'Turmas ou horários por publicar: tenta mais perto da abertura das inscrições.' },
    'horario-desconhecido': { frase: 'o formato dos horários não foi reconhecido', passo: 'Horários não reconhecidos: escolhe essas turmas à mão no site.' }, // R564
    'turmas-sem-horario': { frase: 'sem horário publicado', passo: null },
    'turmas-desconhecidas': { frase: 'algumas turmas não foram reconhecidas; confirma no InforEstudante', passo: null },
    'nome-repetido': { frase: 'há outra cadeira com o mesmo nome nesta proposta', passo: 'Duas cadeiras com o mesmo nome: trata de uma com o iA e da outra à mão no site.' },
    'sem-ligacao': { frase: 'sem ligação para inscrição na lista do site', passo: 'Sem ligação para inscrição: confirma no InforEstudante se a inscrição nessa cadeira depende da secretaria.' },
    'tipo-sem-perfil': { frase: 'o formato dos códigos das turmas não foi reconhecido', passo: 'Códigos não reconhecidos: escolhe essas turmas à mão no ecrã Turmas.' }
};
/** R566 (D499): o que o sniper não soube ler. O relatório de compatibilidade mostra a forma, sem dados pessoais. */
const POR_RECONHECER = new Set(['pagina-desconhecida', 'horario-desconhecido', 'tipo-sem-perfil', 'turmas-desconhecidas']);
const linhasDoRelatorioSugerido = (/** @type {ResultadoDoAutopiloto} */ r) => ((r.proposta?.excluidas ?? []).some(x => POR_RECONHECER.has(x.motivo))
    ? ['Há formatos não reconhecidos: o comando /compatibilidade descreve-os num relatório sem dados pessoais, que podes enviar.'] : []);
const maiuscula = (/** @type {string} */ t) => t.charAt(0).toUpperCase() + t.slice(1);
const fraseDeFora = (/** @type {string} */ motivo) => MOTIVOS_DE_FORA[motivo]?.frase ?? `motivo desconhecido (${umaLinha(motivo)})`;

/** @typedef {{ uc: string, motivo: string, tipo?: string, turmas?: string[] }} DeFora */
/** R564: «Nome» ou «Nome (PL)», quando só falta uma parte. @param {DeFora} x */
const nomeDeFora = x => umaLinha(x.uc) + (x.tipo ? ` (${umaLinha(x.tipo)})` : '');
/** @param {DeFora} x */
const porqueDeFora = x => (x.motivo === 'turmas-sem-horario' ? `${(x.turmas ?? []).map(umaLinha).join(', ')} ${fraseDeFora(x.motivo)}` : fraseDeFora(x.motivo));
/** Só uma parte da cadeira ficou de fora. @param {DeFora} x */
const soUmaParte = x => Boolean(x.tipo || x.turmas);

/** As UCs de fora numa frase cada («nome: porquê»), sem as que o aluno não marcou. @param {DeFora[]} excluidas */
function frasesDeFora(excluidas) {
    return excluidas.filter(x => x.motivo !== 'nao-pedida').map(x => `${nomeDeFora(x)}: ${porqueDeFora(x)}`);
}

/** O caso vazio: o porquê de cada UC e o que fazer, sem conselhos repetidos. @param {{ uc: string, motivo: string }[]} excluidas */
function linhasDaPropostaVazia(excluidas) {
    const linhas = ['Nenhuma UC com turmas e horário para propor. Nada foi escrito.'];
    const fora = frasesDeFora(excluidas);
    if (!fora.length) return [...linhas, 'Nenhuma das UCs pedidas está na lista de UCs da tua conta.'];
    linhas.push(...fora.map(f => `  ${f}`));
    const passos = [...new Set(excluidas.map(x => MOTIVOS_DE_FORA[x.motivo]?.passo ?? (x.motivo in MOTIVOS_DE_FORA ? null : 'Um motivo que o sniper não conhece: corre o iA outra vez e, se se repetir, guarda o registo.')).filter(Boolean))];
    if (passos.length) linhas.push('O que fazer:', ...passos.map(p => `  ${p}`));
    return linhas;
}

/** I4b-2b: o diff do que o «sim» mudaria, em linhas que a CLI lê: «DIFF + uc: para», «DIFF - uc: de», «DIFF ~ uc: de -> para», «DIFF igual», «DIFF indisponivel». */
function linhasDoDiff(/** @type {ReturnType<typeof diffDeConfig> | null} */ diff) {
    if (!diff) return ['DIFF indisponivel'];
    if (diff.igual) return ['DIFF igual'];
    return [
        ...diff.adicionadas.map(d => `DIFF + ${umaLinha(d.uc)}: ${umaLinha(d.para)}`),
        ...(diff.horaH ? [`DIFF ~ Hora H: ${umaLinha(diff.horaH.de || 'sem hora')} -> ${umaLinha(diff.horaH.para)}`] : []),
        ...(diff.preferencias ? [`DIFF ~ Preferências: ${umaLinha(diff.preferencias.de)} -> ${umaLinha(diff.preferencias.para)}`] : []),
        ...(diff.ordem ? [`DIFF + Ordem das cadeiras: primeiro as que têm menos ${diff.porVagas ? 'vagas' : 'turmas à escolha'} (${diff.ordem.map(umaLinha).join(', ')})`] : []),
        ...(diff.choques ? ['DIFF ~ Horários: choques entre turmas atualizados'] : []),
        ...diff.removidas.map(d => `DIFF - ${umaLinha(d.uc)}: ${umaLinha(d.de)}`),
        ...diff.alteradas.map(d => `DIFF ~ ${umaLinha(d.uc)}: ${umaLinha(d.de)} -> ${umaLinha(d.para)}`)
    ];
}

/** O diff da proposta contra o config.json atual (só leitura). Sem proposta ou com o config.json ilegível devolve `null`; sem config.json compara com vazio. */
function diffDaProposta(/** @type {{ config?: { unidadesCurriculares: any[] } | null }} */ proposta, caminho = caminhoConfig()) {
    if (!proposta?.config || !Array.isArray(proposta.config.unidadesCurriculares)) return null;
    if (!fs.existsSync(caminho)) return diffDeConfig(undefined, proposta.config);
    try {
        const atual = lerJson(fs.readFileSync(caminho, 'utf8'));
        return atual && typeof atual === 'object' && !Array.isArray(atual) ? diffDeConfig(atual, proposta.config) : null;
    } catch (_) { return null; }
}

const MAXIMO_DA_PROPOSTA = 1_000_000;

/**
 * I4b-2b: o «sim» (D205). Lê a `config.proposto.json` que o autopiloto escreveu e chama o `aplicarProposta` com `sim: true`; é o único sítio que o diz.
 * Quem o chama já pediu o «sim» ao utilizador. Falha fechado: sem proposta legível, nada se escreve.
 * Beta D4: `horaH` é a hora H que o aluno escreveu na CLI; só conta quando a proposta não traz nenhuma (a lista ganha).
 * @param {{ pasta?: string, caminho?: string, pastaDeCopias?: string, agora?: Date, horaH?: { diaExecucao: string, horaExecucao: string } }} [opcoes]
 * @returns {{ escrito: boolean, linhas: string[] }}
 */
function aplicarPropostaEscrita({ pasta = '.', caminho = caminhoConfig(), pastaDeCopias = PASTA_DE_COPIAS, agora = new Date(), horaH } = {}) {
    const recusa = (/** @type {string} */ motivo) => ({ escrito: false, linhas: [`Nada escrito: ${motivo}`] });
    const ficheiro = path.join(pasta, NOME_DA_PROPOSTA);
    let texto;
    try {
        if (fs.statSync(ficheiro).size > MAXIMO_DA_PROPOSTA) return recusa('proposta-ilegivel');
        texto = fs.readFileSync(ficheiro, 'utf8');
    } catch (_) { return recusa('sem-proposta'); }
    let config;
    try { config = JSON.parse(texto); } catch (_) { return recusa('proposta-ilegivel'); }
    /** @type {string[]} */
    const notas = [];
    if (horaH && config && typeof config === 'object') { // Beta D4: a hora H do aluno só entra se a lista não disse nada (nem global, nem por UC)
        const daLista = Boolean(config.diaExecucao || config.horaExecucao) || (Array.isArray(config.unidadesCurriculares) && config.unidadesCurriculares.some((/** @type {any} */ uc) => uc?.diaExecucao || uc?.horaExecucao));
        if (daLista) notas.push('A lista já diz quando abrem as inscrições: a hora H que escreveste não conta.');
        else { config = { ...config, diaExecucao: horaH.diaExecucao, horaExecucao: horaH.horaExecucao }; notas.push(`Hora H escrita: ${horaH.diaExecucao} ${horaH.horaExecucao}.`); }
    }
    const r = aplicarProposta({ config }, { caminho, pastaDeCopias, sim: true, agora });
    if (!r.escrito) return recusa(r.motivo ?? 'desconhecido');
    return { escrito: true, linhas: [`Config escrito. Cópia anterior: ${r.copia ?? 'nenhuma'}.`, ...notas] };
}

/**
 * O texto que o terminal (e depois o ecrã da CLI) mostra.
 * @param {ResultadoDoAutopiloto} r
 * @returns {string[]}
 */
function linhasDoAutopiloto(r) {
    const avisos = r.proposta && 'calendario' in r.proposta && r.proposta.calendario ? linhasDeAvisosIcs(r.proposta.calendario.avisos) : [];
    const situacao = (r.situacao ?? []).map(l => `Situação: ${umaLinha(l)}`); // R525 (D434): primeiro, em que altura estamos
    const doCenario = /** @type {any} */ (r).cenario ? [`Cenário: ${/** @type {any} */ (r).cenario}.`] : []; // R526 (item 2)
    const doCalendario = r.calendario ? [`Calendário do horário proposto: ${NOME_DO_ICS} (abre-o para o juntar ao teu calendário).`] : []; // R526 (item 11)
    const doEnsaio = r.ensaio ? ['Para ensaiar o dia D com estas UCs (no mock, sem tocar no site): sniper ensaio.'] : []; // R526 (item 7)
    return [...situacao, ...doCenario, ...linhasDaProposta(r), ...linhasDoRelatorioSugerido(r), ...avisos, ...doCalendario, ...doEnsaio, ...linhasDosDocentes(r), ...linhasDasAulas(r), ...linhasDasQueAlternam(r), ...linhasDasTurmas(r), ...linhasDasDeFora(r), ...linhasDosCenarios(/** @type {any} */ (r).cenarios ?? [])]; // D291: os eventos do .ics que não contaram, no fim (a CLI guarda todas as linhas depois de «PROPOSTA»)
}

/** Um número no nome, romano ou não: fica inteiro na sigla («Clínica VII», «Opção 12»). */
const ROMANO = /^(?:\d{1,2}|X{0,2}(?:IX|IV|V?I{1,3}|V)|X{1,2})$/;
const LETRAS_DA_SIGLA = 5;
/**
 * R526 (item 3): a sigla de uma UC para a grelha: as iniciais das palavras com maiúscula, com os numerais romanos inteiros; uma palavra só
 * fica com as 3 primeiras letras. @param {string} nome
 */
function siglaDaUC(nome) {
    const palavras = umaLinha(nome).split(' ').filter(Boolean);
    const fortes = palavras.filter(w => ROMANO.test(w) || /^\p{Lu}/u.test(w));
    const numeros = fortes.filter(w => ROMANO.test(w)).join('');
    const nomes = fortes.filter(w => !ROMANO.test(w));
    if (nomes.length <= 1) return ([...(nomes[0] ?? palavras.find(w => !ROMANO.test(w)) ?? '')].slice(0, 3).join('') + numeros) || '?';
    if (nomes.length > LETRAS_DA_SIGLA) return nomes.slice(0, LETRAS_DA_SIGLA).map(w => w[0]).join('') + numeros; // R565
    return fortes.map(w => (ROMANO.test(w) ? w : w[0])).join('');
}

/**
 * R564 (D495): uma sigla diferente para cada cadeira da proposta. «Sistemas Digitais» e «Sistemas Distribuídos» davam ambas «SD»: a mesma cor na semana
 * e, à mesma hora, uma aula só. As repetidas levam mais letras da última palavra que as distingue; se nem assim, um número.
 * @param {ResultadoDoAutopiloto} r @returns {Map<string, string>}
 */
function siglasDaProposta(r) {
    const nomes = [...new Set([...(r.proposta?.escolhas ?? []), ...(r.proposta?.excluidas ?? []).filter(x => x.motivo !== 'nao-pedida')].map(x => x.uc))];
    /** @param {string} nome @param {number} letras */
    const comMais = (nome, letras) => {
        const palavras = umaLinha(nome).split(' ').filter(w => ROMANO.test(w) || /^\p{Lu}/u.test(w));
        const ultima = palavras.map(w => ROMANO.test(w)).lastIndexOf(false);
        return ultima < 0 ? siglaDaUC(nome) : palavras.map((w, i) => (ROMANO.test(w) ? w : w.slice(0, i === ultima ? letras : 1))).join('');
    };
    /** @type {Map<string, string>} */
    const siglas = new Map();
    for (const nome of nomes) {
        const iguais = nomes.filter(n => siglaDaUC(n) === siglaDaUC(nome));
        let sigla = siglaDaUC(nome);
        for (let letras = 2; letras <= 6 && iguais.length > 1; letras++) {
            sigla = comMais(nome, letras);
            if (iguais.every(n => n === nome || comMais(n, letras) !== sigla)) break;
        }
        const usadas = new Set(siglas.values());
        const base = sigla;
        for (let n = 2; usadas.has(sigla); n++) sigla = `${base}${n}`;
        siglas.set(nome, sigla);
    }
    return siglas;
}

/** R565: chega para um curso com horários que mudam de semana para semana; a CLI lê o mesmo número. */
const MAXIMO_DE_AULAS = 400;
const DIAS_DA_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/**
 * R526 (item 3): as aulas da proposta numa semana («AULA dia início fim fixa sigla código»), uma por hora semanal (as semanas não se repetem),
 * por dia e hora, para a CLI desenhar a grelha. `fixa` é 1 numa turma em que o aluno já está inscrito.
 * @param {ResultadoDoAutopiloto} r
 */
function linhasDasAulas(r) {
    if (!r.retrato || !r.proposta || !Array.isArray(r.proposta.escolhas)) return [];
    /** @type {Map<string, { d: number, i: string, linha: string }>} */
    const aulas = new Map();
    const siglas = siglasDaProposta(r);
    for (const e of r.proposta.escolhas) {
        const uc = r.retrato.ucs.find(u => u.nome === e.uc);
        const turma = uc?.turmas.find(t => t.codigo === e.codigo);
        if (!uc || !turma) continue;
        const fixa = turma.estado === 'escolhida' ? 1 : 0;
        for (const ev of turma.eventos ?? []) {
            const [dia, inicio] = String(ev.inicioStr ?? '').split(' ');
            const fim = String(ev.fimStr ?? '').split(' ')[1];
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dia ?? '') || !/^\d{2}:\d{2}$/.test(inicio ?? '') || !/^\d{2}:\d{2}$/.test(fim ?? '')) continue;
            const d = new Date(`${dia}T12:00:00Z`).getUTCDay();
            const linha = `AULA ${DIAS_DA_SEMANA[d]} ${inicio} ${fim} ${fixa} ${siglas.get(e.uc)} ${umaLinha(turma.codigo)}`;
            if (!aulas.has(linha)) aulas.set(linha, { d: (d + 6) % 7, i: inicio, linha });
        }
    }
    return [...aulas.values()].sort((a, b) => a.d - b.d || a.i.localeCompare(b.i)).slice(0, MAXIMO_DE_AULAS).map(a => a.linha);
}

/**
 * R565 (D496): as turmas que aparecem à mesma hora da semana mas em semanas diferentes (blocos, aulas quinzenais, trimestres): «ALTERNAM dia | sigla código | sigla código».
 * Sem isto a grelha, que mostra uma semana só, desenhava-as como um choque. @param {ResultadoDoAutopiloto} r
 */
function linhasDasQueAlternam(r) {
    if (!r.retrato || !r.proposta || !Array.isArray(r.proposta.escolhas)) return [];
    const siglas = siglasDaProposta(r);
    const turmas = r.proposta.escolhas.map(e => ({ rotulo: `${siglas.get(e.uc)} ${umaLinha(e.codigo)}`, eventos: r.retrato?.ucs.find(u => u.nome === e.uc)?.turmas.find(t => t.codigo === e.codigo)?.eventos ?? [] }));
    const naSemana = (/** @type {{ inicio: number, fim: number }} */ e) => ({ dia: new Date(e.inicio * 60000).getUTCDay(), de: e.inicio % 1440, ate: e.inicio % 1440 + e.fim - e.inicio });
    /** @type {Set<string>} */
    const linhas = new Set();
    turmas.forEach((a, i) => turmas.slice(i + 1).forEach(b => {
        const dias = new Set(a.eventos.map(naSemana).flatMap(x => b.eventos.map(naSemana).filter(y => x.dia === y.dia && x.de < y.ate && y.de < x.ate).map(y => DIAS_DA_SEMANA[y.dia])));
        const reais = new Set(conflitos(a.eventos, b.eventos).map(c => c.dia));
        for (const dia of dias) if (!reais.has(dia)) linhas.add(`ALTERNAM ${dia} | ${a.rotulo} | ${b.rotulo}`);
    }));
    return [...linhas];
}

/**
 * R560 (D488): as turmas escolhidas, em campos («TURMA sigla | UC | tipo | código | vagas | planos B»), para a CLI fazer a tabela sem ler a frase.
 * @param {ResultadoDoAutopiloto} r
 */
function linhasDasTurmas(r) {
    if (!r.proposta || !Array.isArray(r.proposta.escolhas)) return [];
    const campo = (/** @type {unknown} */ x) => umaLinha(x).replaceAll('|', '/') || '?';
    const siglas = siglasDaProposta(r);
    return r.proposta.escolhas.map(e => `TURMA ${[siglas.get(e.uc), e.uc, e.tipo, e.codigo, e.vagas ?? '?', [...e.alternativas, ...(e.condicionais ?? [])].map(a => a.codigo).join(', ')].map((x, i) => (i === 5 ? String(x).replaceAll('|', '/') : campo(x))).join(' | ')}`);
}

/**
 * R526 (item 1): os docentes das UCs da proposta, um por linha («DOCENTE nome»), para a CLI deixar escolher quem preferir e quem evitar.
 * Os nomes com «|» ou «;» ficam de fora (são os separadores de `--docentes`). Os docentes não são dados sensíveis (C0.6).
 * @param {ResultadoDoAutopiloto} r
 */
function linhasDosDocentes(r) {
    if (!r.retrato || !r.proposta || !Array.isArray(r.proposta.escolhas)) return [];
    const nomes = new Set(r.proposta.escolhas.map(e => e.uc));
    const docentes = new Set(r.retrato.ucs.filter(u => nomes.has(u.nome)).flatMap(u => u.turmas.flatMap(t => t.docentes ?? [])).map(umaLinha).filter(n => n && !/[|;]/.test(n)));
    return [...docentes].sort((a, b) => a.localeCompare(b, 'pt')).slice(0, 200).map(n => `DOCENTE ${n.slice(0, 80)}`);
}

/** R562 (D491): as UCs pedidas que ficaram de fora («FORA sigla | UC | porquê»), para a CLI lhes dar uma linha na tabela. @param {ResultadoDoAutopiloto} r */
function linhasDasDeFora(r) {
    if (!r.proposta || !r.proposta.escolhas?.length) return [];
    const campo = (/** @type {unknown} */ x) => umaLinha(x).replaceAll('|', '/') || '?';
    const siglas = siglasDaProposta(r);
    return (r.proposta.excluidas ?? []).filter(x => x.motivo !== 'nao-pedida').map(x => `FORA ${campo(siglas.get(x.uc))} | ${campo(nomeDeFora(x))} | ${maiuscula(campo(porqueDeFora(x)))}`);
}

/** R525 (D435): a partir de quantas vagas uma escolha avisa que tem poucas. */
const POUCAS_VAGAS = 5;

/** Beta D7: a linha que diz que a sobreposição é inevitável; a CLI reconhece-a (`cli/src/autopiloto.js`) para pedir o «sim» próprio. */
const LINHA_INEVITAVEL = 'Não há nenhuma combinação sem sobreposições.';

/** Uma sobreposição numa linha. R289: «Indisponível: nome» já tem «:». @param {import('./proposta').Sobreposicao} s */
const linhaDaSobreposicao = s => `${s.a} × ${s.b}${String(s.b).includes(':') ? ' —' : ':'} ${s.dia} ${s.horaA} / ${s.horaB} (${s.vezes}×, desde ${s.primeira})`;

/** @param {ResultadoDoAutopiloto} r @returns {string[]} */
function linhasDaProposta(r) {
    if (r.estado === 'leitura-incompleta') return [`A leitura não ficou completa: ${umaLinha(fraseDaLeitura(r.motivo, cadeirasPorLer(r.retrato).map(u => u.nome)))}. Nada foi escrito.`];
    const proposta = r.proposta;
    if (!proposta) return ['Sem proposta. Nada foi escrito.'];
    /** @type {string[]} */
    const linhas = [];
    if (r.estado === 'vazia') return linhasDaPropostaVazia(proposta.excluidas ?? []); // Beta D3: o porquê de cada UC, não só «nenhuma»
    for (const e of proposta.escolhas) {
        const poucas = typeof e.vagas === 'number' && e.vagas > 0 && e.vagas <= POUCAS_VAGAS ? `; atenção: poucas vagas (${e.vagas})` : ''; // R525 (D435)
        linhas.push(`${e.uc} ${e.tipo}: ${e.codigo}  (${e.horario ?? 'sem horário'}; vagas ${e.vagas ?? '?'})  ${[...new Set(e.motivos)].join('; ')}${poucas}`);
        if (e.alternativas.length) linhas.push(`    alternativas: ${e.alternativas.map(a => a.codigo).join(', ')}`);
        if (e.condicionais?.length) linhas.push(`    e, se couberem à hora: ${e.condicionais.map(a => a.codigo).join(', ')}`); // R557
    }
    // P2d-2: porque o horário pesa (buracos, dia carregado, almoço), uma linha por motivo
    if ('motivosDoHorario' in proposta && Array.isArray(proposta.motivosDoHorario)) for (const m of proposta.motivosDoHorario) linhas.push(`Horário: ${umaLinha(m)}`);
    // P2b3: o orçamento de nós esgotou-se; esta é a melhor combinação achada, pode haver outra melhor
    if ('procuraCompleta' in proposta && proposta.procuraCompleta === false) linhas.push('Procura incompleta: esta é a melhor combinação encontrada, mas pode haver outra melhor. Com menos UCs a procura fica completa.');
    if (r.estado === 'recusada') {
        const recusadosIcs = 'calendario' in proposta && proposta.calendario ? proposta.calendario.recusados : [];
        if (recusadosIcs.length > 0) { // P2c-2b: o leitor de .ics recusou eventos; não se propõe às cegas
            linhas.push('Proposta recusada: não foi possível ler todas as horas do calendário, e uma hora ocupada que se perde faria escolher uma turma em cima dela.');
            for (const x of recusadosIcs) linhas.push(`  ${x.nome || 'evento sem nome'}: ${x.motivo}`);
            linhas.push('Nada foi escrito.');
            return linhas;
        }
        linhas.push('Proposta recusada: as turmas escolhidas sobrepõem-se.');
        for (const s of proposta.sobreposicoes) linhas.push(`  ${linhaDaSobreposicao(s)}`);
        if ('inevitavel' in proposta && proposta.inevitavel) linhas.push(LINHA_INEVITAVEL, 'Podes aceitá-las com um «sim» só para isto, se a tua faculdade o deixar.', 'Atenção: aulas sobrepostas podem ir contra as regras da faculdade.'); // Beta D7
        linhas.push('Nada foi escrito.');
        return linhas;
    }
    if ('abertas' in proposta && Array.isArray(proposta.abertas) && proposta.abertas.length) linhas.push(`Inscrições abertas agora em ${proposta.abertas.map(umaLinha).join(', ')}: não há hora H à espera; podes gravar já, com o teu «sim».`); // R525 (D434)
    const ucsDaConfig = proposta.config?.unidadesCurriculares ?? [];
    if (ucsDaConfig.length) { // R557 (D485)
        const cheias = new Set(proposta.escolhas.flatMap(e => [e, ...e.alternativas, ...(e.condicionais ?? [])].filter(x => x.estado === 'sem-vagas').map(x => chave(e.uc, String(x.codigo)))));
        linhas.push(linhaDaRobustez(robustez(proposta.config, { cheias }), ucsDaConfig.length));
    }
    if (proposta.config?.diaExecucao && proposta.config?.horaExecucao) linhas.push(`Hora H: ${proposta.config.diaExecucao} ${proposta.config.horaExecucao}`); // A4a (D320): o momento comum a todas as UCs
    for (const uc of proposta.config?.unidadesCurriculares ?? []) { // I5a-3: quando abre cada UC, só se a proposta lhe deu um momento próprio
        const abre = [uc.diaExecucao, uc.horaExecucao].filter(v => typeof v === 'string' && v).join(' ');
        if (abre) linhas.push(`Abre ${umaLinha(uc.nome)}: ${abre}`);
    }
    if ('sobreposicoesAceites' in proposta && proposta.sobreposicoesAceites) { // Beta D7: aceites com o «sim» próprio; ficam à vista
        for (const s of proposta.sobreposicoes) linhas.push(`Sobreposição aceite: ${linhaDaSobreposicao(s)}`);
        linhas.push('Aceitaste sobreposições: confirma com a tua faculdade que é permitido.');
    }
    const fora = frasesDeFora(proposta.excluidas.filter(x => !soUmaParte(x))); // Beta D3: em português, sem as que não marcaste
    const emFalta = frasesDeFora(proposta.excluidas.filter(soUmaParte)); // R564
    if (fora.length) linhas.push(`${contar(fora.length, 'UC')} de fora: ${fora.join('; ')}`);
    if (emFalta.length) linhas.push(`Em falta: ${emFalta.join('; ')}`);
    linhas.push(`Proposta escrita em ${r.caminho}. O config.json não foi alterado.`);
    return linhas;
}

module.exports = { siglaDaUC, siglasDaProposta, linhasDasAulas, linhasDasQueAlternam, LINHA_INEVITAVEL, prepararProposta, linhasDoAutopiloto, frasesDeFora, MOTIVOS_DE_FORA, listarUcs, linhasDaListaDeUcs, linhasDoDiff, diffDaProposta, aplicarPropostaEscrita };
