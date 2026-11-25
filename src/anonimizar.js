/**
 * Anonimizador (C0.2, fatia b). Lê uma pasta de capturas/ (HTML e feeds JSON
 * escritos por `npm run capturar`) e escreve versões sem dados pessoais em
 * test/fixtures/real/.
 *
 *   npm run anonimizar -- capturas/2026-11-24_101500 --nome "Nome Completo" --numero 2021123456 --docente "Nome Docente"
 *
 * O que muda (D9, D10): nome e número do aluno, nomes dos docentes ("Docente 1",
 * "Docente 2", ... pela ordem dos --docente), imagens (src de <img> e data:
 * base64) e o valor dos parâmetros `args` dos URLs. Os ids das turmas e das UCs
 * ficam como estão (D12).
 *
 * Falha fechado (D11): se depois de anonimizar ainda restar o nome, o número,
 * algo com forma de email ou um número de 10 dígitos, não escreve NADA e diz em
 * que ficheiro e linha, sem imprimir o valor. Os PNG não são copiados (os dados
 * dentro de uma imagem não se anonimizam com segurança) e o MANIFESTO também não.
 *
 * Só lê a pasta de origem e só escreve na pasta de saída. Não usa a rede.
 */
const fs = require('fs');
const path = require('path');

const MARCADOR_NUMERO = '0000000000';
const SAIDA_POR_DEFEITO = path.join('test', 'fixtures', 'real');

const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const escapar = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tokens = nome => fold(nome).split(/\s+/).filter(Boolean);

function lerArgumentos(argv) {
    /** @type {{ pasta: any, nome: any, numero: any, docentes: string[], saida: any }} */
    const o = { pasta: null, nome: null, numero: null, docentes: [], saida: SAIDA_POR_DEFEITO };
    const valor = (i, flag) => {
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
    if (!o.nome || tokens(o.nome).length < 1) throw new Error('Falta --nome "Nome Completo" do aluno');
    if (!o.numero || !/^\d{5,}$/.test(o.numero)) throw new Error('Falta --numero (só dígitos) do aluno');
    return o;
}

/** Troca, sem distinguir maiúsculas nem acentos, as ocorrências de `termo` (tokens separados por espaços ou &nbsp;). */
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

/**
 * @param {string} texto
 * @param {{ nome: any, numero: any, docentes?: string[] }} dados
 */
function anonimizarTexto(texto, { nome, numero, docentes = [] }) {
    let t = substituir(texto, nome, 'Aluno');
    t = t.split(numero).join(MARCADOR_NUMERO);
    docentes.forEach((d, i) => { t = substituir(t, d, `Docente ${i + 1}`); });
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
    const palavras = [...tokens(nome), ...docentes.flatMap(tokens)].filter(p => p.length >= 4);
    const nomes = new Set(tokens(nome).filter(p => p.length >= 4));
    const achados = [];
    texto.split('\n').forEach((linha, i) => {
        const f = fold(linha);
        const add = tipo => achados.push({ tipo, linha: i + 1 });
        const pal = palavras.filter(p => f.includes(p));
        if (pal.some(p => nomes.has(p))) add('nome');
        if (pal.some(p => !nomes.has(p))) add('docente');
        if (linha.includes(numero)) add('numero');
        if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(linha)) add('email');
        const dez = (linha.match(/(?<!\d)\d{10}(?!\d)/g) || []).filter(n => n !== numero && n !== MARCADOR_NUMERO);
        if (dez.length) add('10-digitos');
    });
    return achados;
}

/**
 * @param {{ pasta: any, saida: any, nome: any, numero: any, docentes?: string[] }} dados
 */
function anonimizarPasta({ pasta, saida, nome, numero, docentes = [] }) {
    const origem = path.resolve(pasta), destino = path.resolve(saida);
    const rel = path.relative(origem, destino);
    if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) throw new Error('A pasta de saída não pode ficar dentro da pasta de capturas');

    const ficheiros = fs.readdirSync(origem, { withFileTypes: true }).filter(e => e.isFile()).map(e => e.name);
    const usaveis = ficheiros.filter(f => /\.(html|json)$/i.test(f) && f !== 'MANIFESTO.json');
    const ignorados = ficheiros.filter(f => !usaveis.includes(f));
    if (!usaveis.length) throw new Error(`Não há nenhum HTML nem feed JSON em ${pasta}`);

    const opcoes = { nome, numero, docentes };
    const resultado = [], problemas = [];
    for (const f of usaveis) {
        const texto = anonimizarTexto(fs.readFileSync(path.join(origem, f), 'utf8'), opcoes);
        for (const r of procurarResiduos(texto, opcoes)) problemas.push(`${f}: ${r.tipo} (linha ${r.linha})`);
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
    return { escritos: resultado.map(([f]) => f), ignorados };
}

module.exports = { lerArgumentos, anonimizarTexto, procurarResiduos, anonimizarPasta };

if (require.main === module) {
    try {
        const o = lerArgumentos(process.argv.slice(2));
        const { escritos, ignorados } = anonimizarPasta(o);
        console.log(`Escritos em ${o.saida}: ${escritos.length} ficheiro(s).`);
        if (ignorados.length) console.log(`Não copiados (de propósito): ${ignorados.join(', ')}`);
        if (!o.docentes.length) console.log('Aviso: não deste nenhum --docente; se houver nomes de docentes no HTML ou no feed, ficaram como estão. Revê antes de fazer commit.');
        console.log('Revê os ficheiros antes de fazer commit: a verificação automática só apanha o que sabe procurar.');
    } catch (err) {
        console.error('Erro:', /** @type {Error} */ (err).message);
        process.exit(1);
    }
}
