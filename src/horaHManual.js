'use strict';
/**
 * Beta D4 (decisão 21 da R440, U5): a hora H que o aluno escreve na CLI quando a lista ainda não diz quando abrem as inscrições (a lista do
 * 2.º semestre vem sem datas). Formato «AAAA-MM-DD HH:MM», no fuso do computador, como o resto do config. Falha fechado: um formato errado,
 * uma data que não existe, uma hora impossível ou um momento já passado são recusados com a razão; nunca se adivinha.
 * Puro: sem ficheiros, sem rede.
 */

const FORMATO = /^(\d{4})-(\d{2})-(\d{2}) (\d{1,2}):(\d{2})$/;
const dois = (/** @type {number} */ n) => String(n).padStart(2, '0');

/**
 * @param {string} texto
 * @param {Date} [agora]
 * @returns {{ diaExecucao: string, horaExecucao: string }}
 */
function lerHoraHManual(texto, agora = new Date()) {
    const achado = FORMATO.exec(String(texto).trim());
    if (!achado) throw new Error('A hora H escreve-se AAAA-MM-DD HH:MM (por exemplo 2027-02-03 10:00).');
    const [ano, mes, dia, hora, minuto] = achado.slice(1).map(Number);
    if (hora > 23 || minuto > 59) throw new Error('A hora H tem uma hora impossível (de 00:00 a 23:59).');
    const momento = new Date(ano, mes - 1, dia, hora, minuto);
    if (momento.getFullYear() !== ano || momento.getMonth() !== mes - 1 || momento.getDate() !== dia) throw new Error(`O dia ${achado[1]}-${achado[2]}-${achado[3]} não existe.`);
    if (momento.getTime() <= agora.getTime()) throw new Error('A hora H já passou: escreve o momento em que as inscrições vão abrir.');
    return { diaExecucao: `${achado[1]}-${achado[2]}-${achado[3]}`, horaExecucao: `${dois(hora)}:${achado[5]}` };
}

module.exports = { lerHoraHManual };
