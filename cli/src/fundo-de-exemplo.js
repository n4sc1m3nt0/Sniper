// R594 (D534): o que os painéis ampliados mostram a mais, com dados de exemplo, na mesma forma em que o núcleo o publica (`fundo`, em `src/painel.js`). Só para a demonstração, no sniper e no site.
import { acaso } from './dados-dos-paineis.js';

const DIA = 86_400_000, QUANTAS = 9;
/** Quantas vagas uma turma perde por dia: umas quase nada, outras depressa. @param {number} i */
const porDia = i => [1.3, 0.4, 0, 0.7, 1.9, 0.2][Math.floor(acaso(i * 7 + 3) * 6)];
/** As vagas que uma turma tinha `dias` dias antes da última leitura. */
const antes = (vagas, i, dias) => vagas + Math.round(porDia(i) * dias);
/** O maior número de vagas já lido numa turma: o da leitura mais antiga. */
export const maximaDeExemplo = (vagas, i) => antes(vagas, i, QUANTAS - 1);
/** As turmas de todas as cadeiras, por ordem, com o número de cada uma. */
const numeradas = cadeiras => cadeiras.flatMap(c => c.turmas.map(t => ({ nome: c.nome, t }))).map((x, i) => ({ ...x, i }));

/** @param {{ nome: string, turmas: { codigo: string, tipo: string | null, vagas: number, horario: string, sala: string, aulas: { dia: string, inicio: string, fim: string }[] }[] }[]} cadeiras @param {string} lidoEm a hora da última leitura */
export function fundoDeExemplo(cadeiras, lidoEm) {
    const todas = numeradas(cadeiras), ultima = Date.parse(lidoEm);
    return {
        turmas: Object.fromEntries(cadeiras.map(c => [c.nome, todas.filter(x => x.nome === c.nome).map(({ t, i }) => ({ ...t, maxima: maximaDeExemplo(t.vagas, i), estado: null, docentes: [`Docente ${1 + i % 9}`] }))])),
        leituras: Array.from({ length: QUANTAS }, (_, k) => QUANTAS - 1 - k).map(dias => ({ em: new Date(ultima - dias * DIA).toISOString(), vagas: Object.fromEntries(todas.map(({ nome, t, i }) => [`${nome}|${t.codigo}`, antes(t.vagas, i, dias)])) })),
        computador: { sistema: 'macOS', arquitetura: 'arm64', node: '24.4.1', processadores: 10, carga: 1.4, memoriaTotal: 16 * 2 ** 30, ligadoHaMs: 3 * DIA + 5 * 3_600_000 }
    };
}
/** As respostas de exemplo com a hora a que chegaram: a última na hora dada, as outras antes, uma a cada 180 ms. */
export const comHoras = (amostras, ultimaEm) => { const fim = Date.parse(ultimaEm); return amostras.map((a, k) => ({ ...a, em: Number.isFinite(fim) ? new Date(fim - (amostras.length - 1 - k) * 180).toISOString() : '' })); };
