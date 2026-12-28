require('dotenv').config();
const { contar } = require('./plural');
const fs = require('node:fs');
const path = require('node:path');
const { caminhoSaida } = require('./saidas');
const { chromium } = require('playwright');
const { lerConfig, perfisDaUC } = require('./config');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { navegarComRetries, entrarNaPaginaDaUC, garantirNaListaDeInscricoes } = require('./nucleo');
const { normalizar, obterEventos, tipoTurma } = require('./horarios');
const { otimizarOpcoes } = require('./otimizador');
const { validarIndisponiveis, eventosIndisponiveis, eventosDeHoras } = require('./indisponiveis');
const { lerIcs } = require('./leitorIcs');
const { lerCalendario, linhasDeAvisosIcs } = require('./calendarioIcs');

/** D302: os docentes de uma turma, a união dos das suas aulas, sem repetidos e por ordem. */
function docentesDasAulas(/** @type {{ docentes?: string[] }[]} */ aulas) {
    return [...new Set(aulas.flatMap(a => a.docentes ?? []))].sort((a, b) => a.localeCompare(b));
}

/** @typedef {import('./horarios').EventoHorario & { docentes?: string[] }} Aula */

/**
 * R536: um curso por tipo de aula da UC (`perfis`: TP + PL), porque se inscreve uma turma de cada; uma UC com `opcoes` dá um só.
 * @param {any} uc
 * @param {Aula[]} eventos o feed da página da UC
 */
function cursosDaUC(uc, eventos) {
    const nome = normalizar(uc.nome);
    return perfisDaUC(uc).map(({ perfil, opcoes }) => ({
        nome: perfil ? `${uc.nome} (${perfil})` : uc.nome,
        opcoes: /** @type {string[]} */ (opcoes).map(codigo => {
            const aulas = eventos.filter(e => !e.inscrita && e.uc === nome && (e.turma || '').toUpperCase() === codigo.toUpperCase());
            return { codigo, eventos: aulas.map(({ docentes, ...resto }) => resto), docentes: docentesDasAulas(aulas) };
        })
    }));
}

/**
 * R536: as aulas inscritas que ficam. A turma inscrita da mesma UC e do mesmo tipo é a que a escolha ia substituir, por isso não ocupa o horário
 * (a mesma regra das cadeias de recurso).
 * @param {Aula[]} inscritas
 * @param {any[]} ucs as `unidadesCurriculares` do config
 */
function aulasFixas(inscritas, ucs) {
    const aEscolher = new Set(ucs.flatMap(uc => perfisDaUC(uc).flatMap(g => /** @type {string[]} */ (g.opcoes).map(codigo => `${normalizar(uc.nome)}|${tipoTurma(codigo)}`))));
    return inscritas.filter(e => !aEscolher.has(`${e.uc}|${tipoTurma(e.turma)}`));
}

/**
 * @param {any} config
 * @param {NodeJS.ProcessEnv} [env]
 */
async function obterDadosReais(config, env = process.env) {
    const base = env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    const browser = await chromium.launch({ headless: true });
    try {
        const context = fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext();
        const page = await context.newPage();
        await navegarComRetries(page, `${base}/nonio/`, () => {});
        if (page.url().toLowerCase().includes('login')) await loginAutomatico(page, env.INFORESTUDANTE_USER, env.INFORESTUDANTE_PASS);
        await irParaListaDeInscricoes(page);
        const cursos = [];
        const inscritas = new Map();
        for (const uc of config.unidadesCurriculares) {
            await garantirNaListaDeInscricoes(page, () => {});
            if (!(await entrarNaPaginaDaUC(page, uc, () => {}))) throw new Error(`UC "${uc.nome}" fora da lista.`);
            /** @type {Aula[]} */
            const eventos = await obterEventos(page, 24, { comDocentes: true }); // D302: os docentes só servem ao custo; não vão para o ficheiro de saída
            for (const e of eventos) if (e.inscrita) inscritas.set(`${e.id}|${e.inicioStr}`, e);
            cursos.push(...cursosDaUC(uc, eventos));
        }
        return { cursos, inscritas: [...inscritas.values()] };
    } finally {
        await browser.close();
    }
}

/**
 * R289: como a proposta (P2c-1), junta as horas indisponíveis às aulas já inscritas como aulas fixas antes de otimizar; uma lista inválida lança.
 * D289 (R294): com o texto de um `.ics` (`calendarioIcs`) junta também as horas ocupadas dele, na janela das datas das aulas; um evento que o leitor
 * recusa lança, nomeando-o (uma hora que se perde faria escolher uma turma em cima do emprego do dono).
 * @param {any[]} cursos
 * @param {any[]} inscritas
 * @param {any} [preferencias]
 * @param {string} [calendarioIcs]
 * @returns {import('./otimizador').Resultado & { calendarioAvisos?: string[] }}
 */
function sugerirOpcoes(cursos, inscritas, preferencias = {}, calendarioIcs = undefined) {
    const erros = validarIndisponiveis(preferencias.indisponiveis);
    if (erros.length) throw new Error(erros.join(' '));
    const eventosDasTurmas = cursos.flatMap(c => c.opcoes.flatMap((/** @type {any} */ o) => o.eventos));
    const fixas = eventosIndisponiveis(preferencias.indisponiveis, eventosDasTurmas);
    /** @type {string[] | undefined} */
    let calendarioAvisos; // D290: os eventos do .ics que NÃO contaram como hora ocupada (livres, dia inteiro, sem fim); só com calendário
    if (typeof calendarioIcs === 'string') {
        const datas = eventosDasTurmas.map((/** @type {any} */ e) => (typeof e.inicioStr === 'string' ? e.inicioStr.slice(0, 10) : '')).filter((/** @type {string} */ d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
        const lido = datas.length ? lerIcs(calendarioIcs, { janela: { de: datas[0], ate: datas[datas.length - 1] } }) : { eventos: [], avisos: [], recusados: [] };
        if (lido.recusados.length > 0) throw new Error(`calendário: o leitor recusou ${lido.recusados.map((/** @type {any} */ r) => `${r.nome ?? 'um evento'} (${r.motivo})`).join('; ')}.`);
        fixas.push(...eventosDeHoras(lido.eventos));
        calendarioAvisos = lido.avisos;
    }
    const sugestao = otimizarOpcoes(cursos, [...inscritas, ...fixas], preferencias);
    return calendarioAvisos === undefined ? sugestao : { ...sugestao, calendarioAvisos };
}

/** @param {{ obter?: typeof obterDadosReais }} [dependencias] `obter` troca a leitura da plataforma (os testes injetam uma). */
async function main({ obter = obterDadosReais } = {}) {
    const config = lerConfig();
    /** @type {string | undefined} */
    let calendarioIcs; // D289: lido antes das credenciais e do browser; em falta, ilegível ou fora da regra, não se otimiza
    const nomeDoCalendario = config.preferenciasHorario?.calendarioIcs;
    if (nomeDoCalendario) {
        const calendario = lerCalendario(nomeDoCalendario);
        if (calendario.estado !== 'ok') throw new Error(`calendário: ${calendario.motivo}`);
        calendarioIcs = calendario.texto;
    }
    if (!process.env.INFORESTUDANTE_USER || !process.env.INFORESTUDANTE_PASS) throw new Error('Preenche as credenciais no .env antes de otimizar horários reais.');
    const { cursos, inscritas: todas } = await obter(config);
    const inscritas = aulasFixas(todas, config.unidadesCurriculares);
    const sugestao = sugerirOpcoes(cursos, inscritas, config.preferenciasHorario || {}, calendarioIcs);
    for (const linha of linhasDeAvisosIcs(sugestao.calendarioAvisos)) console.log(linha); // D290: o que o leitor de .ics não contou
    console.log(sugestao.semConflitos ? 'Combinação sem sobreposições encontrada:' : `Melhor combinação encontrada (${contar(sugestao.conflitos, 'conflito')}); rever antes de usar:`);
    for (const opcao of sugestao.opcoes) console.log(`- ${opcao.uc}: ${opcao.codigo || 'sem turma no feed'} — ${opcao.motivos.join('; ')}`);
    for (const motivo of sugestao.motivosDoHorario ?? []) console.log(`Horário: ${motivo}`); // P2d-2
    if (sugestao.conflitos > 0) console.log(`Total de conflitos na combinação: ${sugestao.conflitos}.`);
    console.log(`Pontuação de preferências (menor é melhor): ${sugestao.pontuacao}.`);
    const destino = caminhoSaida(`otimizacao-${Date.now()}.json`); // B3: em outputs/, fora da raiz
    fs.writeFileSync(destino, `${JSON.stringify({ sugestao, geradoEm: new Date().toISOString() }, null, 2)}\n`);
    console.log(`Sugestão guardada em ${path.relative(process.cwd(), destino)}; o config.json não foi alterado.`);
    return sugestao;
}

if (require.main === module) {
    // C5.1a-2 (N2): regra 5 antes de abrir o browser com a conta.
    try { require('./lock').recusarSeAgendadorAtivo('otimizar'); } catch (err) { console.error(`Erro ao otimizar: ${/** @type {Error} */ (err).message}`); process.exit(1); }
}

if (require.main === module) main().catch(err => { console.error(`Erro ao otimizar: ${err.message}`); process.exitCode = 1; });

module.exports = { obterDadosReais, cursosDaUC, aulasFixas, sugerirOpcoes, docentesDasAulas, main };
