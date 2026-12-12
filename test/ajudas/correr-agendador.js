'use strict';
// C5.4h1: corre o `main()` do agendador num processo à parte, na pasta atual (uma pasta temporária do teste), contra o mock.
// Não muda nenhum código do produto: só substitui, ANTES de carregar `src/agendar.js`, as duas verificações que dependem da máquina
// (o macOS, a corrente, o sono) e as esperas de horas (T-60, T-10, T-2), por variáveis de ambiente do teste:
//   TESTE_HOST=ok     o computador passa nas verificações (senão corre a verdadeira, que no Linux recusa)
//   TESTE_PONTOS=ok   os pontos de controlo dão verde sem esperar (senão correm os verdadeiros, que com a hora H no passado dão NO-GO)
const path = require('node:path');
const RAIZ = path.join(__dirname, '..', '..');

if (process.env.TESTE_HOST === 'ok') {
    const host = require(path.join(RAIZ, 'src', 'hostGuard.js'));
    host.inspecionarHost = () => ({ ok: true, verificacoes: [{ nome: 'Simulado', ok: true, detalhe: 'ok' }] });
}
if (process.env.TESTE_PONTOS === 'ok') {
    const pontos = require(path.join(RAIZ, 'src', 'pontosControlo.js'));
    pontos.executarPontosDeControlo = async ({ antesDoPonto }) => { if (antesDoPonto) await antesDoPonto('T-60'); return { ok: true }; };
}
const { main } = require(path.join(RAIZ, 'src', 'agendar.js'));
main({ saida: linha => console.log(`LOG ${linha}`), erro: texto => console.log(`ERRO ${texto}`), terminal: { log: t => console.log(`FILHO ${t}`), error: t => console.log(`FILHO ${t}`) } })
    .then(() => { console.log('FIM ok'); }, err => { console.log(`FIM erro ${err.message}`); process.exitCode = 1; });
