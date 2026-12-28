/**
 * Anonimizador (C0.2, fatia b). Lê uma pasta de capturas/ (HTML e feeds JSON
 * escritos por `npm run capturar`) e escreve versões sem dados pessoais em
 * test/fixtures/real/.
 *
 *   npm run anonimizar -- capturas/2026-11-24_101500
 *
 * O nome e o número do aluno (C0.6) lêem-se do cabeçalho das páginas, «Nome - número»,
 * que está em todas; `--nome` e `--numero` só servem para o que a leitura não vê, e se
 * não baterem com o lido recusa-se. Se as páginas trouxerem alunos diferentes, recusa
 * também. Nenhum dos dois valores se imprime. O `.env` não se lê (não traz o nome).
 *
 * O que muda (D9, D10): nome e número do aluno, nomes dos docentes ("Docente 1",
 * "Docente 2", ... pela ordem dos --docente), imagens (src de <img> e data:
 * base64) e o valor dos parâmetros `args` dos URLs. Os ids das turmas e das UCs
 * ficam como estão (D12).
 *
 * Docentes (C0.6): os `--docente` já não são precisos. `descobrirDocentes` lê-os
 * sozinho: no feed, o «Docente(s):» de cada evento (separados por « e »); no HTML, a
 * coluna «Docente(s)» das tabelas (separados por `<br>`), o «Docente Responsável:» e os
 * tooltips do horário (mesmo formato do feed). Os `--docente` dados à mão juntam-se
 * aos descobertos. Não lê `listaDocentesAula`, `listaPessoas`, `siglasDocentes`, `numAluno` nem
 * `matrId` do feed: vêm vazios ou a 0 em todos os eventos reais (1152, 10 UCs, 2026-11-26) e
 * ninguém sabe a forma que têm quando trazem dados; por isso, se algum vier preenchido, recusa
 * (R70, falhar fechado) e diz qual campo e em quantos eventos, sem imprimir o valor.
 *
 * Falha fechado (D11): se depois de anonimizar ainda restar o nome, o número,
 * algo com forma de email ou um número de 10 dígitos, não escreve NADA e diz em
 * que ficheiro e linha, sem imprimir o valor. Os PNG não são copiados (os dados
 * dentro de uma imagem não se anonimizam com segurança) e o MANIFESTO também não.
 *
 * Só lê a pasta de origem e só escreve na pasta de saída. Não usa a rede.
 */
const { contar } = require('./plural');
const fs = require('fs');
const path = require('path');

const MARCADOR_NUMERO = '0000000000';
const SAIDA_POR_DEFEITO = path.join('test', 'fixtures', 'real');

const fold = (/** @type {string} */ s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const escapar = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tokens = (/** @type {string} */ nome) => fold(nome).split(/\s+/).filter(Boolean);

/** @param {string[]} argv */
function lerArgumentos(argv) {
    /** @type {{ pasta: any, nome: any, numero: any, docentes: string[], saida: any }} */
    const o = { pasta: null, nome: null, numero: null, docentes: [], saida: SAIDA_POR_DEFEITO };
    const valor = (/** @type {number} */ i, /** @type {string} */ flag) => {
        if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Error(`${flag} precisa de um valor`);
        return argv[i + 1];
    };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--nome') o.nome = valor(i++, a);
        else if (a === '--numero') o.numero = valor(i++, a);
        else if (a === '--docente') o.docentes.push(valor(i++, a));
        else if (a === '--saida') o.saida = valor(i++, a);
        else if (a.startsWith('--')) throw new Error(`Argumento desconhecido: ${a}`);
        else if (o.pasta === null) o.pasta = a;
        else throw new Error('Só pode haver uma pasta de capturas');
    }
    if (!o.pasta) throw new Error('Falta a pasta de capturas (ex.: capturas/2026-11-24_101500)');
    if (o.numero !== null && !/^\d{5,}$/.test(o.numero)) throw new Error('--numero só leva dígitos (5 ou mais)');
    return o;
}

/**
 * Troca, sem distinguir maiúsculas nem acentos, as ocorrências de `termo` (tokens separados por espaços ou &nbsp;).
 * @param {string} texto
 * @param {string} termo
 * @param {string} marcador
 */
function substituir(texto, termo, marcador) {
    const t = texto.normalize('NFC');
    const f = fold(t);
    if (f.length !== t.length) throw new Error('texto com normalização inesperada; recusado por segurança');
    const re = new RegExp(tokens(termo).map(escapar).join('(?:\\s|&nbsp;)+'), 'g');
    let out = '', ultimo = 0;
    for (const m of f.matchAll(re)) {
        out += t.slice(ultimo, m.index) + marcador;
        ultimo = m.index + m[0].length;
    }
    return out + t.slice(ultimo);
}

const colapsar = (/** @type {string} */ s) => s.replace(/\s+/g, ' ').trim();

/** Nomes que uma célula HTML ou um texto do feed contém: separados por <br>, quebra de linha ou « e ». @param {string} bruto */
function nomesDeTexto(bruto) {
    return bruto
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .split(/\n|\s+e\s+/)
        .map(colapsar)
        .filter(n => n.length >= 3 && /\p{L}{2}/u.test(n));
}

/** Junta listas de nomes sem repetir (ignora maiúsculas, acentos e espaços a mais), pela ordem em que aparecem. @param {string[][]} listas */
function juntarNomes(...listas) {
    const vistos = new Set(), saida = /** @type {string[]} */ ([]);
    for (const nome of listas.flat()) {
        const chave = fold(colapsar(nome));
        if (!chave || vistos.has(chave)) continue;
        vistos.add(chave);
        saida.push(colapsar(nome));
    }
    return saida;
}

const ROTULO_DOCENTES = /<b>\s*Docente\(s\):\s*<\/b>\s*([^<]*)/gi;

/** @param {string} texto */
function docentesDoFeed(texto) {
    let dados;
    try { dados = JSON.parse(texto); } catch { return []; }
    /** @type {string[]} */
    const nomes = [];
    (function visitar(/** @type {unknown} */ v) {
        if (typeof v === 'string') {
            for (const m of v.matchAll(ROTULO_DOCENTES)) nomes.push(...nomesDeTexto(m[1]));
        } else if (Array.isArray(v)) v.forEach(visitar);
        else if (v && typeof v === 'object') Object.values(v).forEach(visitar);
    })(dados);
    return nomes;
}

/** @param {string} texto */
function docentesDoHtml(texto) {
    // Os tooltips do horário trazem «<b>Docente(s):</b> A e B», como o feed.
    const nomes = [...texto.matchAll(ROTULO_DOCENTES)].flatMap(m => nomesDeTexto(m[1]));
    const responsavel = /Docente\s+Respons\S{1,8}vel:\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/gi;
    for (const m of texto.matchAll(responsavel)) nomes.push(...nomesDeTexto(m[1]));

    // Só as linhas sem outra linha lá dentro: as páginas reais põem tabelas dentro de células.
    const linhas = /<tr\b[^>]*>((?:(?!<tr\b)[\s\S])*?)<\/tr>/gi;
    let coluna = -1, fimAnterior = 0;
    for (const m of texto.matchAll(linhas)) {
        if (/<table\b/i.test(texto.slice(fimAnterior, m.index))) coluna = -1;
        fimAnterior = m.index + m[0].length;
        const celulas = [...m[1].matchAll(/<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/gi)];
        const cabecalho = celulas.findIndex(c => c[1].toLowerCase() === 'th' && /^\s*docente\(?s?\)?\s*(\/|<|$)/i.test(c[2].replace(/<[^>]*>/g, '')));
        if (cabecalho >= 0) coluna = cabecalho;
        else if (coluna >= 0 && celulas[coluna] && celulas[coluna][1].toLowerCase() === 'td') nomes.push(...nomesDeTexto(celulas[coluna][2]));
    }
    return nomes;
}

/**
 * O cabeçalho de cada página traz uma linha «Nome Completo - 2021123456<br>». O nome
 * tem de ter pelo menos duas palavras e o número pelo menos 7 dígitos, para não apanhar
 * linhas como «Sala - C5.4<br>». Os `<span>` com «Aluno» do cabeçalho não se usam:
 * numa página anonimizada não se distingue o nome do rótulo.
 * @param {string} texto
 * @returns {{ nome: string, numero: string } | null}
 */
function descobrirAluno(texto) {
    const m = texto.match(/^[ \t]*(\p{L}[\p{L}'.\- ]*?\p{L})[ \t]+-[ \t]+(\d{7,})[ \t]*<br\s*\/?>[ \t]*$/mu);
    if (!m || tokens(m[1]).length < 2) return null;
    return { nome: colapsar(m[1]), numero: m[2] };
}

/**
 * Descobre os nomes dos docentes que uma página ou um feed trazem.
 * @param {string} texto
 * @param {'html' | 'json'} tipo
 * @returns {string[]}
 */
function descobrirDocentes(texto, tipo) {
    return juntarNomes(tipo === 'json' ? docentesDoFeed(texto) : docentesDoHtml(texto));
}

/** Campos de cada evento do feed que podiam trazer pessoas e que o anonimizador não sabe ler. */
const CAMPOS_DO_FEED_POR_LER = ['listaDocentesAula', 'listaPessoas', 'siglasDocentes', 'numAluno', 'matrId'];

/** Vazio, nulo, 0, falso, texto vazio ou lista vazia: sem dados. */
const semDados = (/** @type {unknown} */ valor) => valor === undefined || valor === null || valor === false || valor === 0 || valor === '' || (Array.isArray(valor) && valor.length === 0);

/**
 * Os campos do feed que vêm preenchidos e que não se sabem anonimizar (R70).
 * Devolve [{campo, eventos}], nunca o valor. JSON inválido ou que não é uma lista: [].
 * @param {string} texto
 * @returns {{ campo: string, eventos: number }[]}
 */
function camposDoFeedPorLer(texto) {
    let feed;
    try { feed = JSON.parse(texto); } catch { return []; }
    if (!Array.isArray(feed)) return [];
    return CAMPOS_DO_FEED_POR_LER
        .map(campo => ({ campo, eventos: feed.filter(e => e && typeof e === 'object' && !semDados(e[campo])).length }))
        .filter(x => x.eventos > 0);
}

/**
 * @param {string} texto
 * @param {{ nome: any, numero: any, docentes?: string[] }} dados
 */
function anonimizarTexto(texto, { nome, numero, docentes = [] }) {
    let t = substituir(texto, nome, 'Aluno');
    t = t.split(numero).join(MARCADOR_NUMERO);
    // O nome mais comprido primeiro («Ana Costa Silva» antes de «Ana Costa»); o número é o da ordem dada.
    docentes
        .map((d, i) => ({ d, i }))
        .sort((a, b) => tokens(b.d).length - tokens(a.d).length || a.i - b.i)
        .forEach(({ d, i }) => { t = substituir(t, d, `Docente ${i + 1}`); });
    return t
        .replace(/data:[\w.+-]+\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g, 'data:,')
        .replace(/(<img\b[^>]*?\bsrc\s*=\s*)(["'])[^"']*\2/gi, '$1$2/img-anonima.png$2')
        .replace(/([?&;]args=)[^&"'\s<>]*/g, '$1ANON');
}

/** Procura o que não podia ter ficado. Devolve [{tipo, linha}], nunca o valor encontrado. */
/**
 * @param {string} texto
 * @param {{ nome: any, numero: any, docentes?: string[] }} dados
 */
function procurarResiduos(texto, { nome, numero, docentes = [] }) {
    const nomes = new Set(tokens(nome).filter(p => p.length >= 4));
    const inteira = (/** @type {string} */ p, /** @type {string} */ f) => new RegExp(`(?<![a-z0-9])${escapar(p)}(?![a-z0-9])`).test(f);
    /** @type {{ tipo: string, linha: number, quem?: string[] }[]} */
    const achados = [];
    texto.split('\n').forEach((linha, i) => {
        const f = fold(linha);
        const add = (/** @type {string} */ tipo, /** @type {string[] | undefined} */ quem = undefined) => achados.push(quem ? { tipo, linha: i + 1, quem } : { tipo, linha: i + 1 });
        if ([...nomes].some(p => inteira(p, f))) add('nome');
        // Os docentes não são dados sensíveis (ROADMAP, C0.6): diz-se qual ficou. O aluno nunca.
        const quem = docentes.filter(d => tokens(d).some(p => p.length >= 4 && !nomes.has(p) && inteira(p, f)));
        if (quem.length) add('docente', quem);
        if (linha.includes(numero)) add('numero');
        if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(linha)) add('email');
        const dez = (linha.match(/(?<!\d)\d{10}(?!\d)/g) || []).filter(n => n !== numero && n !== MARCADOR_NUMERO);
        if (dez.length) add('10-digitos');
    });
    return achados;
}

/** O aluno do cabeçalho de todas as páginas; recusa se houver mais de um (sem dizer quais). @param {Iterable<[string, string]>} originais */
function alunoDasPaginas(originais) {
    const vistos = new Map();
    for (const [f, texto] of originais) {
        if (/\.json$/i.test(f)) continue;
        const a = descobrirAluno(texto);
        if (a) vistos.set(`${fold(a.nome)}|${a.numero}`, a);
    }
    if (vistos.size > 1) throw new Error('As páginas trazem alunos diferentes no cabeçalho; separa-as por pasta ou usa --nome e --numero');
    return [...vistos.values()][0] || null;
}

/**
 * @param {{ pasta: any, saida: any, nome?: any, numero?: any, docentes?: string[] }} dados
 */
function anonimizarPasta(dados) {
    let { pasta, saida, nome, numero, docentes = [] } = dados;
    const origem = path.resolve(pasta), destino = path.resolve(saida);
    const rel = path.relative(origem, destino);
    if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) throw new Error('A pasta de saída não pode ficar dentro da pasta de capturas');

    const ficheiros = fs.readdirSync(origem, { withFileTypes: true }).filter(e => e.isFile()).map(e => e.name);
    const usaveis = ficheiros.filter(f => /\.(html|json)$/i.test(f) && f !== 'MANIFESTO.json');
    const ignorados = ficheiros.filter(f => !usaveis.includes(f));
    if (!usaveis.length) throw new Error(`Não há nenhum HTML nem feed JSON em ${pasta}`);

    const originais = usaveis.map(f => /** @type {[string, string]} */ ([f, fs.readFileSync(path.join(origem, f), 'utf8')]));
    const lido = alunoDasPaginas(originais);
    // Dados à mão e lidos têm de bater: se o --nome fosse outro, o nome das páginas ficava lá sem ninguém o procurar.
    if (lido && ((nome && fold(colapsar(nome)) !== fold(lido.nome)) || (numero && numero !== lido.numero))) {
        throw new Error('O --nome ou o --numero não bate com o do cabeçalho das páginas; corrige-o ou tira-o (as páginas já dizem quem é)');
    }
    nome = nome || (lido && lido.nome) || null;
    numero = numero || (lido && lido.numero) || null;
    if (!nome) throw new Error('Falta o nome do aluno: não o achei no cabeçalho («Nome - número») das páginas; usa --nome "Nome Completo"');
    if (!numero) throw new Error('Falta o número do aluno: não o achei no cabeçalho («Nome - número») das páginas; usa --numero N');
    const alunoLido = { nome: !dados.nome, numero: !dados.numero };
    const descobertos = originais.flatMap(([f, t]) => descobrirDocentes(t, /\.json$/i.test(f) ? 'json' : 'html'));
    const todos = juntarNomes(docentes, descobertos);
    const opcoes = { nome, numero, docentes: todos };
    const resultado = [], problemas = [];
    for (const [f, original] of originais) {
        if (/\.json$/i.test(f)) {
            for (const c of camposDoFeedPorLer(original)) problemas.push(`${f}: campo-do-feed-por-anonimizar «${c.campo}» (${c.eventos} evento${c.eventos === 1 ? '' : 's'}; não sei anonimizá-lo, diz-me a forma)`);
        }
        const texto = anonimizarTexto(original, opcoes);
        for (const r of procurarResiduos(texto, opcoes)) problemas.push(`${f}: ${r.tipo}${r.quem ? ` «${r.quem.join('», «')}»` : ''} (linha ${r.linha})`);
        if (/\.json$/i.test(f)) {
            try { JSON.parse(texto); } catch { problemas.push(`${f}: json-invalido`); }
        }
        resultado.push([f, texto]);
    }
    if (problemas.length) {
        throw new Error(`Anonimização recusada; nada foi escrito em ${saida}. Ficou algo pessoal:\n  ${problemas.join('\n  ')}`);
    }
    fs.mkdirSync(destino, { recursive: true });
    for (const [f, texto] of resultado) fs.writeFileSync(path.join(destino, f), texto);
    return { escritos: resultado.map(([f]) => f), ignorados, docentes: todos, alunoLido };
}

module.exports = { lerArgumentos, anonimizarTexto, procurarResiduos, anonimizarPasta, descobrirDocentes, descobrirAluno, camposDoFeedPorLer };

if (require.main === module) {
    try {
        const o = lerArgumentos(process.argv.slice(2));
        const { escritos, ignorados, docentes, alunoLido } = anonimizarPasta(o);
        console.log(`Escritos em ${o.saida}: ${contar(escritos.length, 'ficheiro')}.`);
        if (ignorados.length) console.log(`Não copiados (de propósito): ${ignorados.join(', ')}`);
        console.log(`Aluno: nome ${alunoLido.nome ? 'lido das páginas' : 'dado por --nome'}, número ${alunoLido.numero ? 'lido das páginas' : 'dado por --numero'} (não se imprimem).`);
        console.log(`Docentes anonimizados: ${docentes.length} (${o.docentes.length} dados com --docente, os outros descobertos nas páginas e nos feeds).`);
        if (!docentes.length) console.log('Aviso: não achei nenhum docente e não deste nenhum --docente; se houver nomes de docentes no HTML ou no feed, ficaram como estão. Revê antes de fazer commit.');
        console.log('Revê os ficheiros antes de fazer commit: a verificação automática só apanha o que sabe procurar.');
    } catch (err) {
        console.error('Erro:', /** @type {Error} */ (err).message);
        process.exit(1);
    }
}
