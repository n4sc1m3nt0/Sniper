// R544 (D469): o email com as notas de uma release. As notas escrevem-se à mão, para quem usa o sniper, em docs/notas/<versão>.md (o
// formato está em docs/notas/LEIA-ME.md); o CHANGELOG é para quem o desenvolve. Aqui leem-se e viram email, com o aspeto do site:
// tabelas e estilos em linha, porque os programas de email ignoram o resto, e nada de fora (imagens, tipos de letra). Não envia nada:
// quem envia é o `avisar-versao.js`.
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SITE = 'https://rodrigonascimento.dev';
const REMETENTE = 'sniper <avisos@mail.rodrigonascimento.dev>';
const VERSAO = /^\d+\.\d+\.\d+(?:-beta\.\d+)?$/;
const PASTA = 'docs/notas';
const TECNICOS = 'Detalhes técnicos'; // R549: a última secção, para quem quer saber como; o email não a leva

// As cores do site (site/src/styles/site.css); o teste confere que são as mesmas.
const COR = { fundo: '#0E0F12', superficie: '#17181D', superficie2: '#1F2026', texto: '#EDEDF0', secundario: '#9C9DA6', linha: '#26272E', marca: '#F0386B', botao: '#E11D5C' };
const FAIXA = [COR.marca, '#FF5E57', '#FF8A3D'];
const SANS = "font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const MONO = "font-family:'JetBrains Mono',ui-monospace,Menlo,Consolas,'Courier New',monospace;";
const TABELA = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

/** @typedef {{ titulo: string, introducao: string[], seccoes: { titulo: string, pontos: string[] }[], tecnicos: string[] }} Notas */
/** @typedef {{ email: string, nome?: string | null }} Pessoa */

/** Lê umas notas. O que não cabe no formato é um erro: nunca se envia um email com um pedaço a menos. @param {string} texto @returns {Notas} */
function lerNotas(texto) {
    /** @type {Notas} */
    const n = { titulo: '', introducao: [], seccoes: [], tecnicos: [] };
    for (const [i, crua] of texto.split(/\r?\n/).entries()) {
        const l = crua.trim();
        if (!l) continue;
        const erro = () => new Error(`as notas não se leem na linha ${i + 1} («${l.slice(0, 60)}»): o formato está em ${PASTA}/LEIA-ME.md`);
        const seccao = n.seccoes.at(-1);
        if (l.startsWith('# ') && !n.titulo) n.titulo = l.slice(2).trim();
        else if (!n.titulo) throw erro();
        else if (l.startsWith('## ')) n.seccoes.push({ titulo: l.slice(3).trim(), pontos: [] });
        else if (l.startsWith('- ') && seccao) seccao.pontos.push(l.slice(2).trim());
        else if (!seccao && !/^(#|- )/.test(l)) n.introducao.push(l);
        else throw erro();
    }
    if (!n.titulo || !n.seccoes.length || n.seccoes.some(s => !s.pontos.length)) throw new Error(`as notas precisam de um título e de uma secção com pontos: o formato está em ${PASTA}/LEIA-ME.md`);
    const i = n.seccoes.findIndex(s => s.titulo === TECNICOS);
    if (i < 0) return n;
    if (i !== n.seccoes.length - 1 || i === 0) throw new Error(`nas notas, a secção «${TECNICOS}» é a última e vem depois do que mudou: o formato está em ${PASTA}/LEIA-ME.md`);
    n.tecnicos = n.seccoes.splice(i)[0].pontos;
    return n;
}

// R547 (D476): o que se publica não diz quem pediu, quem aprovou nem como se trabalha no projeto. Os nomes de ficheiros entre acentos
// graves não contam, exceto o CLAUDE.md.
const INTERNAS = /(?<![\p{L}\p{N}_-])(?:donos?|a pedido d\p{L}*|agentes?|claude)(?![\p{L}\p{N}_-])/iu;

/** As linhas com expressões internas do projeto, prontas para um erro. @param {string} texto @returns {string[]} */
function expressoesInternas(texto) {
    return String(texto).split(/\r?\n/).flatMap((l, i) => {
        const visivel = l.replace(/`(?!CLAUDE\.md)[^`]*`/g, ' ');
        return INTERNAS.test(visivel) || l.includes('`ok`') ? [`linha ${i + 1}: «${l.trim().slice(0, 120)}»`] : [];
    });
}

/** Recusa um texto que não se pode publicar. @param {string} texto @param {string} qual */
function exigirNotasPublicaveis(texto, qual) {
    const achadas = expressoesInternas(texto);
    if (achadas.length) throw new Error(`${qual} têm expressões internas do projeto (quem pediu, quem aprovou): ${achadas.join('; ')}`);
}

/** As notas de uma versão, ou null se ninguém as escreveu. @param {string} raiz @param {string} versao */
function notasDaVersao(raiz, versao) {
    if (!VERSAO.test(versao)) throw new Error(`«${versao}» não é uma versão`);
    const ficheiro = path.join(raiz, PASTA, `${versao}.md`);
    if (!fs.existsSync(ficheiro)) return null;
    const texto = fs.readFileSync(ficheiro, 'utf8');
    exigirNotasPublicaveis(texto, `As notas de ${PASTA}/${versao}.md`);
    return lerNotas(texto);
}

/**
 * As notas de uma versão como se publicam: o título (que vai para a entrada do histórico), o texto inteiro e o corpo sem o título.
 * Todas as versões publicadas as têm (R548, D477). @param {string} raiz @param {string} versao
 */
function notasParaPublicar(raiz, versao) {
    const notas = notasDaVersao(raiz, versao);
    if (!notas) throw new Error(`falta ${PASTA}/${versao}.md: cada versão publicada leva notas escritas para quem usa o sniper (o formato está em ${PASTA}/LEIA-ME.md)`);
    const texto = fs.readFileSync(path.join(raiz, PASTA, `${versao}.md`), 'utf8');
    return { notas, titulo: notas.titulo, texto, corpo: texto.replace(/^\s*# .*\n\s*/, '') };
}

/** @param {string} t */
const escapar = t => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c);
/** @param {unknown} t */
const linha = t => String(t ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
/** O **negrito** e o `código` das notas. @param {string} t */
const rico = t => escapar(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:#FFFFFF;">$1</strong>')
    .replace(/`(.+?)`/g, `<code style="${MONO}font-size:14px;color:#FFFFFF;background-color:${COR.superficie2};padding:1px 5px;border-radius:5px;">$1</code>`);
/** @param {string} t */
const simples = t => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`(.+?)`/g, '$1');

/**
 * O email de uma pessoa.
 * @param {{ versao: string, canal: string, notas: Notas, pessoa: Pessoa }} a
 */
function emailDasNotas({ versao, canal, notas, pessoa }) {
    const v = linha(versao);
    const beta = canal !== 'stable';
    const curta = beta ? v.replace(/^\d+\.\d+\.\d+-/, '') : v;
    const nome = linha(pessoa.nome).slice(0, 80);
    const ola = nome ? `Olá, ${nome}.` : 'Olá.';
    const titulo = linha(notas.titulo);
    const conta = `${SITE}/conta#perfil`;
    const pagina = `${SITE}/releases#v-${v}`;
    const instala = 'Não tens de fazer nada: esta versão instala-se sozinha da próxima vez que abrires o sniper.';
    const porque = 'Recebes estas notas porque tens os emails de versões novas ligados na tua conta.';

    const text = [
        `sniper ${v}`, '', titulo, '', ola,
        ...notas.introducao.flatMap(p => ['', simples(p)]),
        ...notas.seccoes.flatMap(s => ['', s.titulo, ...s.pontos.map(p => `- ${simples(p)}`)]),
        '', instala, '', `Todas as notas: ${pagina}`, '', `${porque} Para os desligar: ${conta}`
    ].join('\n');

    const paragrafo = (/** @type {string} */ t) => `<p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:${COR.texto};">${t}</p>`;
    const seccao = (/** @type {Notas['seccoes'][number]} */ s) => [
        `<h2 style="margin:28px 0 12px;font-size:18px;line-height:1.3;font-weight:700;color:#FFFFFF;">${escapar(s.titulo)}</h2>`,
        `<table ${TABELA} width="100%">`,
        ...s.pontos.map(p => `<tr><td valign="top" width="20" style="padding:0 0 12px;font-size:16px;line-height:1.6;color:${COR.marca};">&bull;</td>`
            + `<td valign="top" style="padding:0 0 12px;${SANS}font-size:16px;line-height:1.6;color:${COR.texto};">${rico(p)}</td></tr>`),
        '</table>'
    ].join('\n');
    const html = `<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapar(titulo)}</title>
</head>
<body style="margin:0;padding:0;background-color:${COR.fundo};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${COR.fundo};">${escapar(simples(notas.introducao[0] ?? notas.seccoes[0].pontos[0]))}</div>
<table ${TABELA} width="100%" bgcolor="${COR.fundo}" style="background-color:${COR.fundo};">
<tr><td align="center" style="padding:32px 12px;">
<table ${TABELA} width="100%" style="max-width:580px;">
<tr><td style="padding:0 4px 18px;${MONO}font-size:20px;font-weight:800;letter-spacing:-0.03em;"><a href="${SITE}" style="color:${COR.marca};text-decoration:none;">sniper</a></td>
<td align="right" style="padding:0 4px 18px;${MONO}font-size:13px;color:${COR.secundario};">${escapar(curta)}</td></tr>
<tr><td colspan="2"><table ${TABELA} width="100%"><tr>${FAIXA.map(c => `<td width="33%" height="3" bgcolor="${c}" style="background-color:${c};height:3px;font-size:0;line-height:0;">&nbsp;</td>`).join('')}</tr></table></td></tr>
<tr><td colspan="2" bgcolor="${COR.superficie}" style="background-color:${COR.superficie};border:1px solid ${COR.linha};border-top:0;border-radius:0 0 16px 16px;padding:32px 24px;${SANS}">
<h1 style="margin:0 0 20px;font-size:28px;line-height:1.2;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF;">${escapar(titulo)}</h1>
${paragrafo(escapar(ola))}
${notas.introducao.map(p => paragrafo(rico(p))).join('\n')}
${notas.seccoes.map(seccao).join('\n')}
<table ${TABELA} width="100%" style="margin-top:16px;"><tr><td bgcolor="${COR.superficie2}" style="background-color:${COR.superficie2};border-radius:10px;padding:14px 16px;${SANS}font-size:15px;line-height:1.55;color:${COR.texto};">${instala}</td></tr></table>
<table ${TABELA} style="margin-top:24px;"><tr><td bgcolor="${COR.botao}" style="background-color:${COR.botao};border-radius:10px;"><a href="${escapar(pagina)}" style="display:inline-block;padding:13px 22px;${SANS}font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;">Ver as notas completas</a></td></tr></table>
</td></tr>
<tr><td colspan="2" style="padding:22px 4px 0;${SANS}font-size:13px;line-height:1.6;color:${COR.secundario};">${porque} <a href="${conta}" style="color:${COR.secundario};text-decoration:underline;">Desligar estes emails</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
    return { from: REMETENTE, to: [pessoa.email], subject: `sniper ${curta}: ${titulo}`, text, html, headers: { 'List-Unsubscribe': `<${conta}>` } };
}

module.exports = { lerNotas, expressoesInternas, exigirNotasPublicaveis, notasDaVersao, notasParaPublicar, emailDasNotas, PASTA, TECNICOS };
