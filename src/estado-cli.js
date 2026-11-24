const { carregarEstado } = require('./estado');

function main() {
    const estado = carregarEstado();
    const entradas = Object.values(estado.ucs).sort((a, b) => (a.uc || '').localeCompare(b.uc || ''));
    console.log(`Estado do bot — atualizado em ${estado.atualizadoEm || 'sem registos'}`);
    if (!entradas.length) {
        console.log('Ainda não há progresso guardado em estado.json.');
        return;
    }
    console.log('UC | Resultado | Turma | Atualizado | Motivo');
    for (const item of entradas) {
        const resultado = item.sucesso ? (item.simulado ? 'simulado' : 'concluída') : 'pendente/falhou';
        console.log(`${item.uc} | ${resultado} | ${item.turma || '—'} | ${item.atualizadoEm || '—'} | ${item.motivo || '—'}`);
    }
}

if (require.main === module) {
    try { main(); } catch (err) { console.error(`Não consegui ler o estado: ${err.message}`); process.exitCode = 1; }
}

module.exports = { main };
