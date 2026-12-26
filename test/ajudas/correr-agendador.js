'use strict';
// C5.4h1: corre o `main()` do agendador num processo à parte, na pasta atual (uma pasta temporária do teste), contra o mock. Não muda nenhum código do
// produto: só substitui, ANTES de carregar `src/agendar.js`, o que depende da máquina (o macOS, a corrente, o sono), as antecedências de minutos e os avisos,
// que ficam no `avisos.txt` em vez de sair para a rede. Os processos filhos (as verificações e o `inscrever`) são os que estiverem na pasta (R545: trocá-los
// aqui escondeu durante 290 rondas que as verificações se recusavam a correr por o próprio agendador estar a correr).
//   TESTE_HOST=ok                          o computador passa nas verificações (senão corre a verdadeira, que no Linux recusa)
//   TESTE_HOST=mal                         falta sempre a corrente
//   TESTE_HOST=sem-guarda                  um sistema que o agendador não suporta (como o Linux)
//   TESTE_ALARME=ok                        o alarme de silêncio responde (escreve em `alarme.txt`)
//   TESTE_ALARME=nao-desliga               responde ao ligar, mas falha ao desligar
//   TESTE_ANTECEDENCIAS=15000,8000,1200    os ms de T-60, T-10 e T-2 (e tempos curtos entre repetições)
//   TESTE_PUSH=falha                       nenhum aviso chega
//   TESTE_ERRO_NO_CICLO=1                  o primeiro ciclo rebenta com um erro que ninguém esperava
//   TESTE_SALTO=20000                      5 s depois de arrancar, já na espera pela hora, o relógio deste processo adianta-se de repente estes ms
//   TESTE_SALTO_COM=verificacoes.txt,3,-15000,0   o relógio deste processo salta -15000 ms, 0 ms depois de o ficheiro chegar às 3 linhas
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.join(__dirname, '..', '..');

if (process.env.TESTE_SALTO) {
    const relogio = Date.now, inicio = relogio();
    Date.now = () => relogio() + (relogio() - inicio > 5000 ? Number(process.env.TESTE_SALTO) : 0);
}
if (process.env.TESTE_SALTO_COM) {
    const [ficheiro, linhas, salto, demora] = process.env.TESTE_SALTO_COM.split(',');
    const relogio = Date.now;
    let desde = Infinity;
    Date.now = () => {
        if (desde === Infinity && fs.existsSync(ficheiro) && fs.readFileSync(ficheiro, 'utf8').split('\n').length > Number(linhas)) desde = relogio() + Number(demora);
        return relogio() + (relogio() >= desde ? Number(salto) : 0);
    };
}
if (process.env.TESTE_HOST === 'mal') {
    const host = require(path.join(RAIZ, 'src', 'hostGuard.js'));
    host.inspecionarHost = () => ({ ok: false, verificacoes: [{ nome: 'Sistema', ok: true, detalhe: 'ok' }, { nome: 'Corrente', ok: false, detalhe: 'sem corrente' }] });
}
if (process.env.TESTE_HOST === 'sem-guarda') {
    const host = require(path.join(RAIZ, 'src', 'hostGuard.js'));
    host.inspecionarHost = () => ({ ok: false, verificacoes: [{ nome: 'Sistema', ok: false, detalhe: 'não suportado' }] });
}
if (process.env.TESTE_HOST === 'ok') {
    const host = require(path.join(RAIZ, 'src', 'hostGuard.js'));
    host.inspecionarHost = () => ({ ok: true, verificacoes: [{ nome: 'Simulado', ok: true, detalhe: 'ok' }] });
}
const avisos = require(path.join(RAIZ, 'src', 'notificacoes.js'));
avisos.enviarPush = async (_config, titulo, corpo) => {
    fs.appendFileSync('avisos.txt', `${titulo} | ${String(corpo).replace(/\n/g, ' / ')}\n`);
    return process.env.TESTE_PUSH !== 'falha';
};
const { PONTOS, TEMPOS } = require(path.join(RAIZ, 'src', 'pontosControlo.js'));
const antecedencias = (process.env.TESTE_ANTECEDENCIAS || '').split(',').filter(Boolean);
if (antecedencias.length) {
    antecedencias.forEach((ms, i) => { PONTOS[i][1] = Number(ms); });
    Object.assign(TEMPOS, { folgaMs: 500, minimoParaOBrowserMs: Number(process.env.TESTE_MINIMO_NO_BROWSER || 500), repetirMs: 500, repetirNoBrowserMs: 500 });
}
if (process.env.TESTE_ALARME) {
    const heartbeat = require(path.join(RAIZ, 'src', 'heartbeat.js'));
    heartbeat.criarHeartbeat = () => ({ iniciar: async () => { fs.appendFileSync('alarme.txt', 'ligado\n'); return { ok: true }; }, terminar: async ok => { fs.appendFileSync('alarme.txt', `desligado ${ok}\n`); return process.env.TESTE_ALARME === 'ok' ? { ok: true, motivo: '' } : { ok: false, motivo: 'sem resposta' }; } });
}
if (process.env.TESTE_ERRO_NO_CICLO) {
    const heartbeat = require(path.join(RAIZ, 'src', 'heartbeat.js'));
    const criar = heartbeat.criarHeartbeat;
    let n = 0;
    heartbeat.criarHeartbeat = opcoes => { if (n++ === 0) throw new Error('erro de teste'); return criar(opcoes); };
}

const { main } = require(path.join(RAIZ, 'src', 'agendar.js'));
main({ saida: linha => console.log(`LOG ${linha}`), erro: texto => console.log(`ERRO ${texto}`), terminal: { log: t => console.log(`FILHO ${t}`), error: t => console.log(`FILHO ${t}`) } })
    .then(() => { console.log('FIM ok'); }, err => { console.log(`FIM erro ${err.message}`); process.exitCode = 1; });
