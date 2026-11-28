// Dados do ecrã de estado (D76, R104): lê o estado e o fim do registo, só leitura.
// A classificação segue a do pós-mortem do núcleo: uma simulação nunca conta como inscrição.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const requerer = createRequire(import.meta.url);
const { carregarEstado } = requerer('../../src/estado.js');
const { faseDe } = requerer('../../src/maquinaEstados.js');

const BYTES_DO_FIM = 16384;
const POR_RESOLVER = new Set(['incerta', 'falhada', 'parcial', 'pendente']);

/** @param {any} r */
function categoria(r) {
    if (r.simulado) return 'simulada';
    const fase = faseDe(r);
    if (fase === 'confirmada') return 'confirmada';
    if (fase === 'incerta') return 'incerta';
    if (r.parcial) return 'parcial';
    if (fase === 'falhada' || r.desistir) return 'falhada';
    return 'pendente';
}

const ESTADO_DA_CATEGORIA = { confirmada: 'feito', incerta: 'incerto', falhada: 'falhou' };

/** @param {string} cat @param {any} r */
function detalheDe(cat, r) {
    if (cat === 'simulada') return 'simulada, nada gravado';
    if (cat === 'parcial') return `parcial · faltam ${(r.faltam || []).join(', ') || 'tipos por indicar'}`;
    if (cat === 'confirmada') return r.turma ? `turma ${r.turma}` : '';
    return r.motivo || '';
}

/** @param {{ ucs?: Record<string, any>, atualizadoEm?: string | null }} estado */
export function resumoDoEstado(estado) {
    const analisadas = Object.values(estado.ucs || {})
        .map(r => ({ r, cat: categoria(r) }))
        .sort((a, b) => String(a.r.uc).localeCompare(String(b.r.uc), 'pt'));
    return {
        itens: analisadas.map(({ r, cat }) => ({ nome: String(r.uc), estado: ESTADO_DA_CATEGORIA[cat] || 'porFazer', detalhe: detalheDe(cat, r) })),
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
function lerFim(caminho, bytes = BYTES_DO_FIM) {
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
    const registo = ultimasLinhas(lerFim(caminhoRegisto), linhasDeRegisto, largura);
    try {
        return { erro: null, resumo: resumoDoEstado(carregarEstado(caminhoEstado)), registo };
    } catch (err) {
        return { erro: /** @type {Error} */ (err).message, resumo: null, registo };
    }
}
