// Lançamento do autopiloto (I4b-2a): arranca `src/autopiloto-cli.js --listar` (o mesmo de `npm run autopiloto -- --listar`) como processo filho e
// entrega as linhas que ele escreve. O `--listar` entra no site real com a conta do dono, só lê a página da lista de inscrições (nenhuma UC) e não
// escreve nada. Esta CLI não o altera, só o lança (depois do «sim»), lê a lista de UCs e pára-o se o dono cancelar; o mecanismo é o do ensaio.
// Não lê o `config.json` (regra 2). As linhas vêm do site (nomes): já chegam limpas de escapes, e aqui cortam-se e limita-se o número.
import { fileURLToPath } from 'node:url';
import { lancarEnsaio, semHora } from './ensaio.js';

export const SCRIPT_DO_AUTOPILOTO = fileURLToPath(new URL('../../src/autopiloto-cli.js', import.meta.url));

const LINHA_DE_UC = /^UC ((?=\S*\d)[\w.-]{1,20}) (.+)$/;
const LINHA_DE_NOTA = /^NOTA ((?=\S*\d)[\w.-]{1,20}) (.+)$/; // R525 (D434): o semestre e a fase de cada UC
const LINHA_DE_SUGERIDAS = /^SUGERIDAS (-|[\w.-]{1,20}(?:,[\w.-]{1,20})*)$/;
const ERRO = /^Erro: (.+)$/;
const AGENDADOR_ATIVO = /^O agendador está em execução/;
const MAXIMO_DE_UCS = 100;
const MAXIMO_DE_LINHAS_DA_PROPOSTA = 300; // R565: vinte cadeiras com três tipos de turma
const MAXIMO_DE_AULAS = 400; // como no núcleo
const MAXIMO_DA_LINHA = 200;
/** Beta D7: a linha do núcleo (`LINHA_INEVITAVEL` em `src/autopiloto.js`) que diz que a sobreposição é inevitável; o teste confere que são iguais. */
export const LINHA_INEVITAVEL = 'Não há nenhuma combinação sem sobreposições.';
const PROPOSTA_ESCRITA = /^Proposta escrita em .+\. O config\.json não foi alterado\.$/;
const LINHA_DE_DIFF = /^DIFF ([+~-]) (.+)$/;
const LINHA_DE_DOCENTE = /^DOCENTE (.+)$/;
const LINHA_DE_CENARIO = /^CENARIO ([a-z-]{1,30}) ([^|]{1,40}) \| (.+)$/; // R526 (item 2): um cenário com outro compromisso
const LINHA_DE_AULA = /^AULA (seg|ter|qua|qui|sex|sáb|dom) (\d{2}:\d{2}) (\d{2}:\d{2}) ([01]) (.{1,40})$/; // R526 (item 3): uma aula da semana
const LINHA_DAS_QUE_ALTERNAM = /^ALTERNAM (seg|ter|qua|qui|sex|sáb|dom) \| ([^|]{1,40}) \| ([^|]{1,40})$/; // R565: a mesma hora, em semanas diferentes
const LINHA_DE_TURMA = /^TURMA ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| (\d+|\?) \|(.*)$/; // R560: a turma escolhida em campos: sigla, UC, tipo, código, vagas, planos B
const LINHA_DE_FORA = /^FORA ([^|]+) \| ([^|]+) \| ([^|]+)$/; // R562: uma UC pedida que ficou de fora: sigla, UC, porquê
const HORA_H = /^Hora H: (\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2})?)$/; // A4b (D320): o momento comum a todas as UCs, escrito pelo núcleo (A4a)
const CONFIG_ESCRITO = /^Config escrito\. Cópia anterior: (.+)\.$/;
const NAO_ESCREVI = /^Nada escrito: (.+)$/;
const HORA_H_ESCRITA = /^Hora H escrita: (\d{4}-\d{2}-\d{2} \d{2}:\d{2})\.$/; // Beta D4: a que o núcleo confirmou ter escrito
const MAXIMO_DO_NOME = 80;

/** @param {string[]} linhas @returns {{ codigo: string, nome: string }[]} */
export function ucsDoRegisto(linhas) {
    const vistas = new Set();
    const ucs = [];
    for (const linha of linhas.map(semHora)) {
        const achado = LINHA_DE_UC.exec(linha);
        if (!achado || vistas.has(achado[1])) continue;
        vistas.add(achado[1]);
        ucs.push({ codigo: achado[1], nome: achado[2].slice(0, MAXIMO_DO_NOME) });
        if (ucs.length >= MAXIMO_DE_UCS) break;
    }
    for (const linha of linhas.map(semHora)) {
        const nota = LINHA_DE_NOTA.exec(linha);
        const uc = nota && ucs.find(u => u.codigo === nota[1]);
        if (uc && !uc.nota) uc.nota = nota[2].slice(0, MAXIMO_DO_NOME);
    }
    return ucs;
}

/**
 * O que o `--listar` disse: as UCs, e se recusou (agendador ativo) ou falhou. Sem linhas de UC não inventa nada.
 * @param {string[]} linhas
 * @returns {{ ucs: { codigo: string, nome: string, nota?: string }[], recusa: 'agendador-ativo' | null, erro: string | null, sugeridas: string[] | null }}
 */
export function resumoDoAutopiloto(linhas) {
    const resumo = { ucs: ucsDoRegisto(linhas), recusa: null, erro: null, sugeridas: null };
    for (const linha of linhas.map(semHora)) {
        const sugeridas = LINHA_DE_SUGERIDAS.exec(linha); // R525: só as que estão na lista; sem a linha, `null` (o ecrã marca todas)
        if (sugeridas) { resumo.sugeridas = sugeridas[1] === '-' ? [] : sugeridas[1].split(',').filter(c => resumo.ucs.some(u => u.codigo === c)); continue; }
        const erro = ERRO.exec(linha);
        if (!erro) continue;
        if (AGENDADOR_ATIVO.test(erro[1])) resumo.recusa = 'agendador-ativo';
        else resumo.erro = erro[1].slice(0, 400); // R564: a lista das cadeiras por ler vem no fim da frase
    }
    return resumo;
}

/**
 * I4b-2b: o que o autopiloto disse depois da linha «PROPOSTA»: o texto da proposta (sem o progresso da leitura, sem as linhas «DIFF»), se a proposta foi escrita
 * (a linha do núcleo que diz que o config.json não foi alterado) e o diff. Sem a linha «PROPOSTA» não há nada: não inventa. O texto vem do site: corta-se.
 * @param {string[]} linhas
 * @returns {{ escrita: boolean, horaH: string | null, inevitavel: boolean, linhas: string[], diff: { estado: 'mudancas' | 'igual' | 'indisponivel', itens: { sinal: '+' | '-' | '~', texto: string }[] } | null, docentes: string[], aulas: { dia: string, inicio: string, fim: string, fixa: boolean, rotulo: string }[], turmas: { sigla: string, uc: string, tipo: string, codigo: string, vagas: number | null, planosB: string[] }[], fora: { sigla: string, uc: string, motivo: string }[], cenarios: { id: string, rotulo: string, mudancas: string }[] }}
 */
/**
 * R526 (item 8): a prontidão que o `--prontidao` escreveu: o veredicto, os itens e o que fazer em cada um. Sem a linha «PRONTIDAO», `null`.
 * @param {string[]} linhas
 * @returns {{ veredicto: string, avisos: number, itens: { estado: string, texto: string, fazer: string | null }[] } | null}
 */
export function resumoDaProntidaoDoIA(linhas) {
    const texto = linhas.map(semHora);
    const i = texto.findIndex(l => /^PRONTIDAO (go|no-go|incompleto) \d+$/.test(l));
    if (i < 0) return null;
    const [, veredicto, avisos] = texto[i].split(' ');
    const itens = [];
    for (const l of texto.slice(i + 1)) {
        const item = /^ITEM (verde|amarelo|vermelho|por-ver) (.+)$/.exec(l);
        if (item && itens.length < 20) itens.push({ estado: item[1], texto: item[2].slice(0, MAXIMO_DA_LINHA), fazer: null });
        else if (l.startsWith('FAZER ') && itens.length) itens[itens.length - 1].fazer = l.slice(6, 6 + MAXIMO_DA_LINHA);
    }
    return { veredicto, avisos: Number(avisos), itens };
}

export function resumoDaProposta(linhas) {
    const texto = linhas.map(semHora);
    const inicio = texto.lastIndexOf('PROPOSTA');
    const resumo = { escrita: false, horaH: null, inevitavel: false, linhas: [], diff: null, docentes: [], aulas: [], turmas: [], fora: [], alternam: [], cenarios: [] };
    if (inicio < 0) return resumo;
    for (const linha of texto.slice(inicio + 1)) {
        if (linha.startsWith('CENARIO ')) { const c = LINHA_DE_CENARIO.exec(linha); if (c && resumo.cenarios.length < 5) resumo.cenarios.push({ id: c[1], rotulo: c[2].trim(), mudancas: c[3].slice(0, MAXIMO_DA_LINHA) }); continue; }
        if (linha.startsWith('AULA ')) { const a = LINHA_DE_AULA.exec(linha); if (a && resumo.aulas.length < MAXIMO_DE_AULAS) resumo.aulas.push({ dia: a[1], inicio: a[2], fim: a[3], fixa: a[4] === '1', rotulo: a[5] }); continue; }
        if (linha.startsWith('ALTERNAM ')) { const a = LINHA_DAS_QUE_ALTERNAM.exec(linha); if (a && resumo.alternam.length < MAXIMO_DE_AULAS) resumo.alternam.push({ dia: a[1], a: a[2], b: a[3] }); continue; }
        if (linha.startsWith('TURMA ')) { const t = LINHA_DE_TURMA.exec(linha); if (t && resumo.turmas.length < 100) resumo.turmas.push({ sigla: t[1], uc: t[2], tipo: t[3], codigo: t[4], vagas: t[5] === '?' ? null : Number(t[5]), planosB: t[6].split(',').map(c => c.trim()).filter(Boolean) }); continue; }
        if (linha.startsWith('FORA ')) { const f = LINHA_DE_FORA.exec(linha); if (f && resumo.fora.length < 60) resumo.fora.push({ sigla: f[1], uc: f[2], motivo: f[3].slice(0, MAXIMO_DA_LINHA) }); continue; }
        const docente = LINHA_DE_DOCENTE.exec(linha);
        if (docente) { if (resumo.docentes.length < 200 && !/[|;]/.test(docente[1])) resumo.docentes.push(docente[1].slice(0, 80)); continue; }
        if (linha === 'DIFF igual') { resumo.diff = { estado: 'igual', itens: [] }; continue; }
        if (linha === 'DIFF indisponivel') { resumo.diff = { estado: 'indisponivel', itens: [] }; continue; }
        const d = LINHA_DE_DIFF.exec(linha);
        if (d) {
            resumo.diff ??= { estado: 'mudancas', itens: [] };
            if (resumo.diff.itens.length < MAXIMO_DE_LINHAS_DA_PROPOSTA) resumo.diff.itens.push({ sinal: /** @type {'+' | '-' | '~'} */ (d[1]), texto: d[2].slice(0, MAXIMO_DA_LINHA) });
            continue;
        }
        const hora = HORA_H.exec(linha);
        if (hora) { resumo.horaH = hora[1]; continue; } // A4b: tem linha própria no ecrã, fora do texto das turmas (que se corta)
        if (PROPOSTA_ESCRITA.test(linha)) resumo.escrita = true;
        if (linha === LINHA_INEVITAVEL) resumo.inevitavel = true; // Beta D7: o ecrã pede o «sim» próprio
        if (linha.trim() && resumo.linhas.length < MAXIMO_DE_LINHAS_DA_PROPOSTA) resumo.linhas.push(linha.slice(0, MAXIMO_DA_LINHA));
    }
    return resumo;
}

/**
 * I4b-2b: o que o `--aplicar` disse: escrito (e a cópia da versão anterior) ou o motivo de não escrever. Sem linhas não inventa nada.
 * @param {string[]} linhas
 * @returns {{ escrito: boolean, copia: string | null, motivo: string | null, horaH: string | null }}
 */
export function resumoDoAplicar(linhas) {
    const resumo = { escrito: false, copia: null, motivo: null, horaH: null };
    for (const linha of linhas.map(semHora)) {
        const ok = CONFIG_ESCRITO.exec(linha);
        if (ok) { resumo.escrito = true; resumo.copia = ok[1] === 'nenhuma' ? null : ok[1].slice(0, MAXIMO_DA_LINHA); continue; }
        const verificacao = /^Verificação diária: (ativa|não foi possível ativá-la)\.$/.exec(linha); // R563
        if (verificacao) { resumo.verificacao = verificacao[1] === 'ativa'; continue; }
        const hora = HORA_H_ESCRITA.exec(linha);
        if (hora) { resumo.horaH = hora[1]; continue; }
        const nao = NAO_ESCREVI.exec(linha);
        if (nao) { resumo.motivo = nao[1].slice(0, 100); continue; }
        const erro = ERRO.exec(linha);
        if (erro) resumo.motivo = AGENDADOR_ATIVO.test(erro[1]) ? 'agendador-ativo' : erro[1].slice(0, 100);
    }
    return resumo;
}

/**
 * @param {Parameters<typeof lancarEnsaio>[0]} pedido o mesmo pedido do `lancarEnsaio`; o script por omissão é o do autopiloto; `argumentos` por omissão é `--listar` (a lista de UCs), e o ecrã dá `--ucs …` (a proposta) ou `--aplicar` (o «sim»)
 * @returns {{ cancelar: () => void, pid: number | undefined }}
 */
export function lancarAutopiloto(pedido) {
    return lancarEnsaio({ ...pedido, script: pedido.script ?? SCRIPT_DO_AUTOPILOTO, argumentos: pedido.argumentos ?? ['--listar'] });
}
