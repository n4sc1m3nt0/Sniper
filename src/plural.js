// R560: «1 UC», «3 UCs»: uma contagem escrita como se diz, em vez de «3 UC(s)».
/** @param {number} n @param {string} um @param {string} [varios] */
const contar = (n, um, varios = `${um}s`) => `${n} ${n === 1 ? um : varios}`;
module.exports = { contar };
