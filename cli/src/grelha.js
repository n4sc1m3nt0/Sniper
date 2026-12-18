// R526 (item 3): a grelha semanal da proposta do iA, em texto. Puro: recebe as aulas («AULA …» já lidas) e a largura, devolve as linhas.
// Uma coluna por dia (seg a sex, e o sábado só se houver aulas), uma linha por hora inteira, da primeira à última hora com aulas.
// Aulas na mesma hora juntam-se com «/»; as turmas em que o aluno já está inscrito levam «*». O texto corta-se com «…» à largura da coluna.

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const minutos = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

const caber = (texto, largura) => (texto.length <= largura ? texto.padEnd(largura) : `${texto.slice(0, Math.max(0, largura - 1))}…`);

/**
 * @param {{ dia: string, inicio: string, fim: string, fixa: boolean, rotulo: string }[]} aulas
 * @param {number} largura
 * @returns {string[]}
 */
export function grelhaDaSemana(aulas, largura) {
    const validas = (aulas ?? []).filter(a => DIAS.includes(a.dia) && minutos(a.fim) > minutos(a.inicio));
    if (!validas.length) return [];
    const dias = DIAS.slice(0, validas.some(a => a.dia === 'sáb') ? 6 : 5);
    const primeira = Math.floor(Math.min(...validas.map(a => minutos(a.inicio))) / 60);
    const ultima = Math.ceil(Math.max(...validas.map(a => minutos(a.fim))) / 60) - 1;
    const coluna = Math.max(4, Math.floor((largura - 4) / dias.length) - 1);
    const cabeca = `    ${dias.map(d => caber(d, coluna)).join(' ')}`.trimEnd();
    const linhas = [cabeca];
    for (let hora = primeira; hora <= ultima; hora++) {
        const celulas = dias.map(dia => {
            const aqui = validas.filter(a => a.dia === dia && minutos(a.inicio) < (hora + 1) * 60 && minutos(a.fim) > hora * 60);
            return caber(aqui.map(a => `${a.fixa ? '*' : ''}${a.rotulo}`).join('/'), coluna);
        });
        linhas.push(`${String(hora).padStart(2, '0')}h ${celulas.join(' ')}`.trimEnd().slice(0, largura));
    }
    return linhas;
}
