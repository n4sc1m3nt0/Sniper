'use strict';
/**
 * Beta D5, 2.ª parte (decisão 15 da R440): um universo sintético de cursos, gerado a partir de uma seed, para provar «qualquer aluno» sem dados
 * de outros alunos. Cada universo tem de 3 a 7 UCs; cada UC de 1 a 3 tipos de turma (T, TP, PL, OT, e o «T/TP» da D6 em vez de T e TP), cada tipo de 1 a 6 turmas com códigos às
 * vezes salteados (TP1, TP3, TP10), um horário semanal de 1 a 3 horas entre as 8h e as 20h, de segunda a sexta, e algumas turmas sem vagas.
 *
 * - `gerarUniverso(seed)`: as UCs no formato do mock (`mock/servidor.js` serve-as com `MOCK_UNIVERSO=<seed>`).
 * - `fonteDoUniverso(ucs)`: a lista, as páginas e o feed com a forma do site real (como as fixtures anonimizadas), em memória, para os testes de
 *   propriedades passarem pelo mesmo leitor que o iA usa (`montarRetrato`) sem browser.
 * Puro e determinístico: a mesma seed dá sempre o mesmo universo. Sem rede, sem ficheiros.
 */

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
const TIPOS = ['T', 'TP', 'PL', 'OT'];

/** mulberry32: um gerador pequeno e repetível. @param {number} seed */
function aleatorio(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * @typedef {{ codigo: string, prof: string, horario: string, disabled?: boolean, vagas?: number }} TurmaDoMock
 * @typedef {{ slug: string, nome: string, tabelas: { tipo: string, turmas: TurmaDoMock[] }[] }} UCDoMock
 */

/**
 * @param {number} seed
 * @returns {UCDoMock[]}
 */
function gerarUniverso(seed) {
    const r = aleatorio(seed);
    const inteiro = (/** @type {number} */ min, /** @type {number} */ max) => min + Math.floor(r() * (max - min + 1));
    const dois = (/** @type {number} */ n) => String(n).padStart(2, '0');
    // R482 (D403): Fisher-Yates com o gerador da semente. Um `sort(() => r() - 0.5)` dependia do algoritmo de ordenação do V8, e a mesma
    // semente dava universos diferentes no Node 22 e no Node 26.
    const baralhar = (/** @type {string[]} */ lista) => {
        for (let i = lista.length - 1; i > 0; i--) {
            const j = Math.floor(r() * (i + 1));
            [lista[i], lista[j]] = [lista[j], lista[i]];
        }
        return lista;
    };
    /** @type {UCDoMock[]} */
    const ucs = [];
    const nUcs = inteiro(3, 7);
    for (let u = 1; u <= nUcs; u++) {
        const sorteados = baralhar([...TIPOS]).slice(0, inteiro(1, 3)).sort((a, b) => TIPOS.indexOf(a) - TIPOS.indexOf(b));
        // D6 (decisão 17): metade das UCs que sorteiam T e TP juntam-nos num só tipo «T/TP», como a Estatística no site real (fixture 08).
        const juntar = sorteados.includes('T') && sorteados.includes('TP') && r() < 0.5;
        const tipos = juntar ? ['T/TP', ...sorteados.filter(t => t !== 'T' && t !== 'TP')] : sorteados;
        const tabelas = tipos.map(tipo => {
            const n = inteiro(1, 6);
            /** @type {TurmaDoMock[]} */
            const turmas = [];
            let numero = 0;
            for (let i = 0; i < n; i++) {
                numero += r() < 0.2 ? inteiro(2, 8) : 1; // às vezes salta números: TP1, TP3, TP10
                const duracao = inteiro(1, 3);
                const inicio = inteiro(8, 20 - duracao);
                turmas.push({ codigo: `${tipo}${numero}`, prof: `Docente ${inteiro(1, 40)}`, horario: `${DIAS[inteiro(0, 4)]} ${dois(inicio)}h-${dois(inicio + duracao)}h`, ...(r() < 0.15 ? { disabled: true } : {}) });
            }
            return { tipo, turmas };
        });
        ucs.push({ slug: `s${seed}u${u}`, nome: `UC Sintética ${seed}-${u}`, tabelas });
    }
    return ucs;
}

const codigoDaUC = (/** @type {number} */ i) => String(1000001 + i).padStart(8, '0');

/**
 * A lista, as páginas e o feed na forma do site real, para o leitor do iA. As aulas são semanais, 12 semanas a partir de 1/2/2027 (uma segunda).
 * @param {UCDoMock[]} ucs
 * @returns {{ listaHtml: string, paginas: { html: string, feed: any[] }[] }}
 */
function fonteDoUniverso(ucs) {
    const linhasDaLista = ucs.map((uc, i) => `<tr><td>${codigoDaUC(i)}</td><td>${uc.nome}</td><td>-</td><td><a href="#">Inscrições</a></td></tr>`).join('');
    const listaHtml = `<table><tr><th>Código</th><th>Nome</th><th>Turmas</th><th>Inscrições</th></tr>${linhasDaLista}</table>`;
    let id = 400000;
    const paginas = ucs.map((uc, i) => {
        /** @type {any[]} */
        const feed = [];
        const tabelas = uc.tabelas.map(tabela => {
            const linhas = tabela.turmas.map(t => {
                const idTurma = String(++id);
                const m = /^(\w{3}) (\d{2})h-(\d{2})h$/.exec(t.horario);
                if (m) {
                    for (let semana = 0; semana < 12; semana++) {
                        const dia = new Date(Date.UTC(2027, 1, 1 + semana * 7 + DIAS.indexOf(m[1])));
                        const data = dia.toISOString().slice(0, 10);
                        feed.push({ id: idTurma, title: `${tabela.tipo}`, allDay: false, start: `${data} ${m[2]}:00`, end: `${data} ${m[3]}:00`, description: `${uc.nome} (${codigoDaUC(i)})`, text: `<b>Turma:</b> ${t.codigo}<br/><b>Docente(s):</b> ${t.prof}` });
                    }
                }
                const inscrever = t.disabled ? '<span class="remember">Sem vagas</span>' : `<input type="checkbox" name="inscrever" alt="${tabela.tipo}" value="${idTurma}">`;
                return `<tr><td>${t.codigo}</td><td>${t.prof}</td><td>12</td><td>${t.disabled ? 0 : t.vagas ?? 20}</td><td><input type="checkbox" name="visibilidade" alt="${tabela.tipo}" value="${idTurma}"></td><td>${inscrever}</td></tr>`;
            }).join('');
            return `<table><tr><th>Turma</th><th>Docente(s)</th><th>Número Aulas</th><th>Vagas</th><th>Ver Horário</th><th>Inscrever</th></tr>${linhas}</table>`;
        }).join('');
        return { html: `<table><tr><td class="subtitle">${uc.nome} - ${codigoDaUC(i)}</td></tr></table>${tabelas}`, feed };
    });
    return { listaHtml, paginas };
}

module.exports = { gerarUniverso, fonteDoUniverso, aleatorio };
