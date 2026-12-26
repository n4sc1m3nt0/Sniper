'use strict';
// R545: corre o `main()` do agendador num processo à parte, com os processos filhos VERDADEIROS (as verificações e o `inscrever`), contra o mock.
// Só encurta as antecedências dos pontos, dá o computador por bom e guarda os avisos num ficheiro em vez de os enviar. É o teste que faltava:
// com os pontos ou os filhos trocados por dublês, ninguém via que as verificações recusavam correr por o próprio agendador estar a correr.
//   TESTE_ANTECEDENCIAS=60000,30000,5000   os ms de T-60, T-10 e T-2
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.join(__dirname, '..', '..');

const host = require(path.join(RAIZ, 'src', 'hostGuard.js'));
host.inspecionarHost = () => ({ ok: true, verificacoes: [{ nome: 'Simulado', ok: true, detalhe: 'ok' }] });
const avisos = require(path.join(RAIZ, 'src', 'notificacoes.js'));
avisos.enviarPush = async (_config, titulo, corpo) => { fs.appendFileSync('avisos.txt', `${titulo} | ${String(corpo).replace(/\n/g, ' / ')}\n`); return process.env.TESTE_PUSH !== 'falha'; };
const { PONTOS, TEMPOS } = require(path.join(RAIZ, 'src', 'pontosControlo.js'));
if (TEMPOS) Object.assign(TEMPOS, { folgaMs: 1000, minimoParaOBrowserMs: 5000, repetirMs: 1000, repetirNoBrowserMs: 1000 });
(process.env.TESTE_ANTECEDENCIAS || '').split(',').filter(Boolean).forEach((ms, i) => { PONTOS[i][1] = Number(ms); });

const { main } = require(path.join(RAIZ, 'src', 'agendar.js'));
main({ saida: linha => console.log(`LOG ${linha}`), erro: texto => console.log(`ERRO ${texto}`), terminal: { log: t => console.log(`FILHO ${t}`), error: t => console.log(`FILHO ${t}`) } })
    .then(() => { console.log('FIM ok'); }, err => { console.log(`FIM erro ${err.message}`); process.exitCode = 1; });
