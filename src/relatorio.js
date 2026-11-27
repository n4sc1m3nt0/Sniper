const fs = require('node:fs');
const path = require('node:path');
const { posMortem } = require('./posmortem');
const { caminhoSaida, ficheirosDeSaida } = require('./saidas');

/**
 * @param {{ resultados: any, logs?: string[], pedidos?: any[], posmortem?: boolean }} dados
 */
function montarRelatorio({ resultados, logs = [], pedidos = [], posmortem = false }) {
    const datas = logs.map(l => Date.parse(l.slice(0, 24))).filter(Number.isFinite);
    // C0.5: sem `Math.min(...datas)`: o spread rebenta com logs de centenas de milhares de linhas.
    const minimo = datas.reduce((a, b) => Math.min(a, b), Infinity);
    const maximo = datas.reduce((a, b) => Math.max(a, b), -Infinity);
    const inicio = datas.length ? new Date(minimo).toISOString() : null;
    const fim = datas.length ? new Date(maximo).toISOString() : null;
    const linhas = [
        '# Relatório da execução', '',
        `Início: ${inicio || 'não registado'}`,
        `Fim: ${fim || 'não registado'}`,
        `Duração: ${datas.length > 1 ? `${Math.round((maximo - minimo) / 1000)} s` : 'indisponível'}`,
        `Pedidos medidos: ${pedidos.length}`,
        `Latência média: ${pedidos.length ? `${Math.round(pedidos.reduce((s, p) => s + p.duracaoMs, 0) / pedidos.length)} ms` : 'indisponível'}`,
        '', '## Resultado por UC', ''
    ];
    for (const resultado of resultados || []) {
        linhas.push(`- **${resultado.uc}:** ${resultado.sucesso ? `OK — ${resultado.turma || 'turma não indicada'}` : `falhou — ${resultado.motivo || 'motivo não registado'}`}`);
    }
    if (posmortem) linhas.push('', posMortem({ resultados: resultados || [], pedidos }).texto.trimEnd());
    linhas.push('', '## Pedidos mais lentos', '');
    for (const pedido of [...pedidos].sort((a, b) => b.duracaoMs - a.duracaoMs).slice(0, 20)) {
        linhas.push(`- ${pedido.metodo} ${pedido.caminho}: ${pedido.duracaoMs} ms, HTTP ${pedido.status ?? 'sem resposta'}${pedido.erro ? ` (${pedido.erro})` : ''}`);
    }
    linhas.push('', '## Eventos do log', '');
    linhas.push(...logs.slice(-100).map(l => `- ${l}`));
    return `${linhas.join('\n')}\n`;
}

function main() {
    const pasta = process.cwd();
    const maisRecente = ficheirosDeSaida(pasta, /^resultado-.*\.json$/)
        .map(caminho => ({ caminho, mtime: fs.statSync(caminho).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime)[0]?.caminho;
    if (!maisRecente) throw new Error('Não encontrei resultado-*.json em outputs/ nem nesta pasta.');
    const ficheiroResultados = path.basename(maisRecente);
    const id = ficheiroResultados.slice('resultado-'.length, -'.json'.length);
    const origem = path.dirname(maisRecente); // o log e os pedidos estão ao lado do resultado
    const resultados = JSON.parse(fs.readFileSync(maisRecente, 'utf8'));
    const ficheiroLog = path.join(origem, `execucao-${id}.log`);
    const ficheiroPedidos = path.join(origem, `pedidos-${id}.json`);
    const logs = fs.existsSync(ficheiroLog) ? fs.readFileSync(ficheiroLog, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    const pedidos = fs.existsSync(ficheiroPedidos) ? JSON.parse(fs.readFileSync(ficheiroPedidos, 'utf8')) : [];
    const texto = montarRelatorio({ resultados, logs, pedidos, posmortem: process.argv.includes('--posmortem') });
    const destino = caminhoSaida(`relatorio-${id}.md`, pasta); // B3: em outputs/, fora da raiz
    fs.writeFileSync(destino, texto);
    console.log(`Relatório criado: ${path.relative(pasta, destino)}`);
}

if (require.main === module) {
    try { main(); } catch (err) { console.error(`Erro ao gerar relatório: ${/** @type {Error} */ (err).message}`); process.exitCode = 1; }
}

module.exports = { montarRelatorio, main };
