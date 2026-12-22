'use strict';
// R539: a última medição da abertura (docs/MEDIR-ABERTURA.md), para os testes que prendem os números do README e do site à fonte.
const fs = require('node:fs');
const path = require('node:path');

/** Da abertura às três UCs prontas a gravar, em segundos com uma casa («1,8»). */
function segundosDasTresUcs() {
    const linhas = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'MEDIR-ABERTURA.md'), 'utf8').split('\n').filter(l => /^\| \*\*Depois\*\*/.test(l));
    const ms = Number(/\*\*\+(\d+) ms\*\* todas prontas a gravar/.exec(linhas[linhas.length - 1] ?? '')?.[1]);
    if (!(ms > 0)) throw new Error('não encontrei a medição das três UCs em docs/MEDIR-ABERTURA.md');
    return (Math.round(ms / 100) / 10).toFixed(1).replace('.', ',');
}

module.exports = { segundosDasTresUcs };
