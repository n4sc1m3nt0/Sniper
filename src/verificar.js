/**
 * Verificação ANTES do dia das inscrições (só leitura — não marca nada, não
 * grava nada). Para cada UC do config.json lê os horários reais de cada turma
 * e diz-te se a 1.ª opção de cada UC se sobrepõe a outra UC do config ou a
 * aulas em que já estás inscrito. Corre-o de manhã no dia, e sempre que a
 * faculdade alterar turmas:
 *
 *   npm run verificar
 */
require('dotenv').config();
const { contar } = require('./plural');
const fs = require('fs');
const { chromium } = require('playwright');
const { lerConfig, perfisDaUC } = require('./config');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { guardarSessao } = require('./escritaPrivada');
const { entrarNaPaginaDaUC, garantirNaListaDeInscricoes, navegarComRetries } = require('./nucleo');
const { normalizar, tipoTurma, obterEventos, conflitos, resumoSlots } = require('./horarios');
const { cadeiasDeRecurso } = require('./cadeiasDeRecurso');
const { lerChoques } = require('./choques');
const { registarMedidaDasCadeias } = require('./prontidaoEstado');
const { acompanhar } = require('./aoVivo');

const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
const HEADLESS = process.env.HEADLESS !== 'false';
const SEMANAS = Number(process.env.SEMANAS || 24);
const log = (/** @type {unknown[]} */ ...a) => console.log(...a);

/**
 * R535: uma UC por tipos de aula (`perfis`: TP + PL, a forma que o iA escreve) dá um grupo por tipo, porque o bot inscreve uma turma de cada
 * tipo: cada um tem a sua 1.ª opção e as suas reservas, e a TP compara-se com a PL da mesma UC. Uma UC com `opcoes` dá um só grupo.
 * @param {{ nome: string, opcoes?: string[], perfis?: Record<string, string[]> }} uc
 * @param {import('./horarios').EventoHorario[]} eventos o feed da página da UC
 */
function gruposDaUC(uc, eventos) {
    const nome = normalizar(uc.nome);
    return perfisDaUC(uc).map(({ perfil, opcoes }) => ({
        uc: { nome: perfil ? `${uc.nome} (${perfil})` : uc.nome },
        nome,
        opcoes: /** @type {string[]} */ (opcoes).map(codigo => ({
            codigo,
            eventos: eventos.filter(e => !e.inscrita && e.uc === nome && (e.turma || '').toUpperCase() === codigo.toUpperCase())
        }))
    }));
}

async function main() {
    const config = lerConfig();
    const ucs = /** @type {{ nome: string, opcoes: string[], perfis?: Record<string, string[]> }[]} */ (config.unidadesCurriculares); // R535: valida e aceita `perfis`

    const browser = await chromium.launch({ headless: HEADLESS });
    const context = fs.existsSync('auth.json')
        ? await browser.newContext({ storageState: 'auth.json' })
        : await browser.newContext();
    const page = acompanhar(await context.newPage(), 'horarios');

    try {
        await navegarComRetries(page, `${BASE_URL}/nonio/`, () => {});
        if (page.url().toLowerCase().includes('login')) {
            await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
            await guardarSessao(context);
        }
        await irParaListaDeInscricoes(page);

        const inscritas = new Map();
        const dados = /** @type {ReturnType<typeof gruposDaUC>} */ ([]);
        for (const uc of ucs) {
            await garantirNaListaDeInscricoes(page, () => {});
            if (!(await entrarNaPaginaDaUC(page, uc, () => {}))) {
                throw new Error(`UC "${uc.nome}" fora da lista.`);
            }
            await page.waitForLoadState('domcontentloaded');
            const eventos = await obterEventos(page, SEMANAS);
            for (const e of eventos) {
                if (e.inscrita) inscritas.set(`${e.id}|${e.inicioStr}`, e);
            }
            dados.push(...gruposDaUC(uc, eventos));
        }

        const inscritasLista = [...inscritas.values()];
        let problemas = 0;

        log(`\nHorários lidos para as próximas ${SEMANAS} semanas. Turmas já inscritas noutras UCs: ${new Set(inscritasLista.map(e => e.titulo.split('(')[0])).size}.\n`);

        for (const d of dados) {
            log(`■ ${d.uc.nome}`);
            d.opcoes.forEach((o, idx) => {
                const rotulo = `  ${idx === 0 ? '1.ª' : `${idx + 1}.ª`} opção ${o.codigo}`;
                if (o.eventos.length === 0) {
                    log(`${rotulo}: SEM AULAS no feed (turma inexistente ou fora do período lido) ⚠`);
                    if (idx === 0) problemas++;
                    return;
                }
                const tipo = tipoTurma(o.codigo);
                const contraInscritas = inscritasLista.filter(e => e.uc !== d.nome || tipoTurma(e.turma) !== tipo);
                const lista = [];
                for (const c of conflitos(o.eventos, contraInscritas)) {
                    lista.push(`com ${c.nomeB.trim()} (já inscrito) ${c.dia} ${c.horaB}, ${c.vezes}x desde ${c.primeira}`);
                }
                for (const outro of dados) {
                    if (outro === d) continue;
                    const primeira = outro.opcoes[0];
                    for (const c of conflitos(o.eventos, primeira.eventos)) {
                        lista.push(`com ${outro.uc.nome} ${primeira.codigo} ${c.dia} ${c.horaB}, ${c.vezes}x desde ${c.primeira}`);
                    }
                }
                if (lista.length === 0) {
                    log(`${rotulo} [${resumoSlots(o.eventos)}]: sem sobreposições ✓`);
                } else {
                    log(`${rotulo} [${resumoSlots(o.eventos)}]: SOBREPÕE-SE ⚠`);
                    lista.forEach(l => log(`      - ${l}`));
                    if (idx === 0) problemas++;
                }
            });
        }

        log(problemas === 0
            ? '\nResultado: as 1.ªs opções não se sobrepõem entre si nem às aulas já inscritas. ✓'
            : `\nResultado: ${contar(problemas, 'UC')} com 1.ª opção com problema (sobreposição ou sem aulas). Ajusta o config.json.`);

        // P3: as cadeias de recurso. Se a 1.ª opção esgotar, o bot tenta a seguinte: qualquer opção pode acabar ao lado de qualquer outra.
        const cadeias = cadeiasDeRecurso(dados.map(d => ({ nome: d.nome, opcoes: d.opcoes })), inscritasLista, lerChoques(config));
        // P5c-2 (D270): a vista da prontidão (`npm run prontidao`) lê este resultado; nunca derruba o verificar.
        registarMedidaDasCadeias(cadeias);
        log('\nCadeias de recurso (todas as opções de cada UC contra todas as das outras e contra as aulas já inscritas):');
        if (cadeias.seguro) {
            log('  Nenhuma combinação possível tem sobreposições. ✓');
        } else {
            const rotulo = (/** @type {{ uc: string, codigo: string, posicao: number }} */ e) => `${e.uc} ${e.codigo} (${e.posicao}.ª opção)`;
            for (const c of cadeias.combinacoes) log(`  ⚠ ${rotulo(c.a)} com ${rotulo(c.b)}: ${c.dia} ${c.horaA} / ${c.horaB}, ${c.vezes}x desde ${c.primeira}`);
            for (const c of cadeias.contraInscritas) log(`  ⚠ ${rotulo(c)} com ${c.com} (já inscrito): ${c.dia} ${c.horaA} / ${c.horaB}, ${c.vezes}x desde ${c.primeira}`);
            for (const e of cadeias.semAulas) log(`  ⚠ ${rotulo(e)}: sem aulas no feed, não se pode verificar`);
            log('  Estas combinações só acontecem se as opções antes delas esgotarem; o iA não as escolhe por ti: reordena ou troca opções no config.json.');
        }
    } finally {
        await browser.close();
    }
}

if (require.main === module) {
    // C5.1a-3 (N2): regra 5 antes de abrir o browser com a conta.
    try { require('./lock').recusarSeAgendadorAtivo('verificar'); } catch (err) { console.error('Erro:', /** @type {Error} */ (err).message); process.exit(1); }
    main().catch(err => { console.error('Erro:', err.message); process.exit(1); });
}

module.exports = { main, gruposDaUC };
