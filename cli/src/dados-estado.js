// Dados do ecrã de estado (D76, R104): lê o estado e o fim do registo, só leitura.
// A classificação segue a do pós-mortem do núcleo: uma simulação nunca conta como inscrição.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { limparLinha } from './ensaio.js'; // a mesma limpeza do ensaio e da consola, não uma segunda

const requerer = createRequire(import.meta.url);
const { carregarEstado } = requerer('../../src/estado.js');
const { categoria } = requerer('../../src/posmortem.js'); // a regra é do núcleo (D99)

const BYTES_DO_FIM = 16384;
const POR_RESOLVER = new Set(['incerta', 'falhada', 'parcial', 'pendente']);

const ESTADO_DA_CATEGORIA = { confirmada: 'feito', incerta: 'incerto', falhada: 'falhou' };

/** @param {string} cat @param {any} r */
function detalheDe(cat, r) {
    if (cat === 'simulada') return 'simulada, nada gravado';
    if (cat === 'parcial') return `parcial · faltam ${(r.faltam || []).join(', ') || 'tipos por indicar'}`;
    if (cat === 'confirmada') return r.turma ? `turma ${r.turma}` : '';
    return r.motivo || '';
}

const CONTROLO = /[\u0000-\u001F\u007F-\u009F]/g;
const limpo = valor => String(valor).replace(CONTROLO, ' ').replace(/ {2,}/g, ' ').trim();
const lista = valor => (Array.isArray(valor) ? valor.map(limpo).join(',') : '');

/**
 * Linha técnica de uma UC (tecla `d`, D95): só campos que o núcleo conhece, nunca o registo
 * inteiro (um campo novo ou estranho não chega ao ecrã) e sem caracteres de controlo.
 * @param {string} cat @param {any} r
 */
function tecnicoDe(cat, r) {
    const partes = [`fase ${limpo(r.fase ?? 'sem fase')}`, `categoria ${cat}`];
    if (r.turma) partes.push(`turma ${limpo(r.turma)}`);
    if (lista(r.turmas)) partes.push(`turmas ${lista(r.turmas)}`);
    if (lista(r.faltam)) partes.push(`faltam ${lista(r.faltam)}`);
    for (const marca of ['simulado', 'parcial', 'desistir', 'reconciliada']) if (r[marca] === true) partes.push(marca);
    if (Number.isFinite(r.gravacoesSemConfirmacao) && r.gravacoesSemConfirmacao > 0) partes.push(`gravações sem confirmação ${r.gravacoesSemConfirmacao}`);
    if (r.motivo) partes.push(`motivo: ${limpo(r.motivo)}`);
    return partes.join(' · ');
}

/** @param {{ ucs?: Record<string, any>, atualizadoEm?: string | null }} estado */
export function resumoDoEstado(estado) {
    const analisadas = Object.values(estado.ucs || {})
        .map(r => ({ r, cat: categoria(r) }))
        .sort((a, b) => String(a.r.uc).localeCompare(String(b.r.uc), 'pt'));
    return {
        itens: analisadas.map(({ r, cat }) => ({ nome: String(r.uc), estado: ESTADO_DA_CATEGORIA[cat] || 'porFazer', detalhe: detalheDe(cat, r), tecnico: tecnicoDe(cat, r) })),
        total: analisadas.length,
        confirmadas: analisadas.filter(a => a.cat === 'confirmada').length,
        incertas: analisadas.filter(a => a.cat === 'incerta').map(a => String(a.r.uc)),
        porResolver: analisadas.filter(a => POR_RESOLVER.has(a.cat)).length,
        atualizadoEm: estado.atualizadoEm || null
    };
}

/** Últimas `n` linhas não vazias, sem CR e cortadas à largura com «…». */
export function ultimasLinhas(texto, n, largura) {
    if (n <= 0) return [];
    return String(texto).split(/\r?\n/).filter(l => l.trim() !== '').slice(-n)
        .map(l => (l.length > largura ? `${l.slice(0, Math.max(0, largura - 1))}…` : l));
}

/** Só o fim do ficheiro (um registo pode ter muitos MB); sem o ficheiro devolve vazio. */
export function lerFim(caminho, bytes = BYTES_DO_FIM) {
    let fd;
    try {
        fd = fs.openSync(caminho, 'r');
        const { size } = fs.fstatSync(fd);
        const inicio = Math.max(0, size - bytes);
        const buffer = Buffer.alloc(size - inicio);
        fs.readSync(fd, buffer, 0, buffer.length, inicio);
        const texto = buffer.toString('utf8');
        return inicio > 0 ? texto.slice(texto.indexOf('\n') + 1) : texto; // a 1.ª linha pode vir cortada
    } catch {
        return '';
    } finally {
        if (fd !== undefined) fs.closeSync(fd);
    }
}

/**
 * Só leitura: nunca escreve no estado nem no registo. Um estado ilegível dá `erro`
 * (e nenhum resumo), nunca uma lista vazia que pareça «sem progresso».
 * @param {{ caminhoEstado?: string, caminhoRegisto?: string, linhasDeRegisto?: number, largura?: number }} [opcoes]
 */
export function lerDadosEstado({ caminhoEstado, caminhoRegisto = 'agendador.log', linhasDeRegisto = 8, largura = 100 } = {}) {
    // C5.3: o registo leva texto do site; limpa-se aqui, na leitura, antes de contar colunas (os escapes não gastam largura).
    const registo = ultimasLinhas(lerFim(caminhoRegisto).split(/\r?\n/).map(limparLinha).join('\n'), linhasDeRegisto, largura);
    try {
        return { erro: null, resumo: resumoDoEstado(carregarEstado(caminhoEstado)), registo };
    } catch (err) {
        return { erro: /** @type {Error} */ (err).message, resumo: null, registo };
    }
}
