'use strict';
/**
 * A hora H daqui a `ms`, ao segundo certo, no formato do `config.json`: a hora de Portugal continental, que é a do InforEstudante.
 * @param {number} ms
 * @returns {{ diaExecucao: string, horaExecucao: string }}
 */
function horaDeCoimbra(ms) {
    const d = new Date(Math.ceil((Date.now() + ms) / 1000) * 1000);
    /** @type {Record<string, string>} */
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    return { diaExecucao: `${p.year}-${p.month}-${p.day}`, horaExecucao: `${p.hour}:${p.minute}:${p.second}` };
}

module.exports = { horaDeCoimbra };
