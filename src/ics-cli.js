/**
 * `npm run ics -- [ficheiros ou pastas] [--saida horario.ics]`
 *
 * Exporta o horário das turmas em que estás inscrito para um `.ics` (Calendário do macOS,
 * Google Calendar, Outlook). Lê só feeds já capturados (`*-feed.json`, p. ex. os de
 * `npm run capturar`); não abre o site, não faz login e não toca em `estado.json`
 * nem em `config.json`. Sem argumentos usa a captura mais recente de `capturas/` (a pasta AAAA-MM-DD_HHMMSS/ do `capturar`).
 * Códigos de saída: 0 feito; 1 dados inválidos ou sem aulas inscritas; 2 uso errado.
 * O `.ics` leva a tua UC, turma, sala e hora (sem docentes): está no `.gitignore`.
 */
const { contar } = require('./plural');
const fs = require('node:fs');
const path = require('node:path');
const { eventosInscritosDoFeed, gerarIcs } = require('./calendario');
const { caminhoSaida, PASTA_SAIDAS } = require('./saidas');

const NOME_POR_OMISSAO = 'horario.ics';

/**
 * @param {string[]} argv
 * @param {{ agora?: Date, cwd?: string, log?: (m: string) => void, erro?: (m: string) => void }} [io]
 * @returns {number} código de saída
 */
function executar(argv, { agora = new Date(), cwd = process.cwd(), log = console.log, erro = console.error } = {}) {
    /** @type {string | null} */
    let saida = null; // sem --saida, vai para outputs/ (B3)
    /** @type {string[]} */
    const caminhos = [];
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--saida') {
            saida = argv[++i] || '';
        } else {
            caminhos.push(argv[i]);
        }
    }
    if (saida !== null && !/\.ics$/i.test(saida)) {
        erro(`A saída tem de terminar em .ics (e não em «${saida}»).`);
        return 2;
    }
    if (!caminhos.length) {
        const padrao = path.join(cwd, 'capturas');
        if (!fs.existsSync(padrao)) {
            erro('Uso: npm run ics -- <ficheiro-feed.json ou pasta> [--saida horario.ics]\nSem argumentos usa a captura mais recente de capturas/, que não existe aqui (corre antes `npm run capturar`).');
            return 2;
        }
        // `capturar` guarda cada captura em capturas/AAAA-MM-DD_HHMMSS/: usa a mais recente com feeds.
        const recente = fs.readdirSync(padrao, { withFileTypes: true })
            .filter(d => d.isDirectory() && fs.readdirSync(path.join(padrao, d.name)).some(f => f.endsWith('-feed.json')))
            .map(d => d.name).sort().pop();
        if (!recente) {
            erro('A pasta capturas/ não tem nenhuma captura com feeds: corre antes `npm run capturar`.');
            return 2;
        }
        caminhos.push(path.join(padrao, recente));
    }

    /** @type {string[]} */
    const ficheiros = [];
    for (const c of caminhos) {
        const completo = path.resolve(cwd, c);
        if (!fs.existsSync(completo)) {
            erro(`Não existe: ${c}`);
            return 2;
        }
        if (fs.statSync(completo).isDirectory()) {
            ficheiros.push(...fs.readdirSync(completo).filter(f => f.endsWith('-feed.json')).sort().map(f => path.join(completo, f)));
        } else {
            ficheiros.push(completo);
        }
    }
    if (!ficheiros.length) {
        erro('Nenhum ficheiro *-feed.json nos caminhos dados.');
        return 2;
    }

    const feed = [];
    for (const f of ficheiros) {
        try {
            const dados = JSON.parse(fs.readFileSync(f, 'utf-8'));
            if (!Array.isArray(dados)) throw new Error('não é uma lista de eventos');
            feed.push(...dados);
        } catch (err) {
            erro(`Não foi possível ler ${path.basename(f)}: ${/** @type {Error} */ (err).message}. Nada foi escrito.`);
            return 1;
        }
    }

    const aulas = eventosInscritosDoFeed(feed);
    if (!aulas.length) {
        erro('Nenhuma aula de turmas inscritas nestes feeds (só entram as marcadas como inscritas pelo servidor). Nada foi escrito: confirma que o feed foi capturado com a sessão iniciada e com turmas gravadas.');
        return 1;
    }
    const destino = saida === null ? caminhoSaida(NOME_POR_OMISSAO, cwd) : path.resolve(cwd, saida);
    const mostrado = saida === null ? path.join(PASTA_SAIDAS, NOME_POR_OMISSAO) : saida;
    fs.writeFileSync(destino, gerarIcs(aulas, { agora }));
    const ucs = new Set(aulas.map(a => a.uc)).size;
    log(`${contar(aulas.length, 'aula')} de ${contar(ucs, 'UC')}, de ${contar(ficheiros.length, 'ficheiro')}, em ${mostrado}.`);
    return 0;
}

if (require.main === module) {
    process.exitCode = executar(process.argv.slice(2));
}

module.exports = { executar };
