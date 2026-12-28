const { contar } = require('./plural');
const { carregarEstado } = require('./estado');
const { faseDe } = require('./maquinaEstados');

function main() {
    const estado = carregarEstado();
    const entradas = Object.values(estado.ucs).sort((a, b) => (a.uc || '').localeCompare(b.uc || ''));
    console.log(`Estado do bot — atualizado em ${estado.atualizadoEm || 'sem registos'}`);
    if (!entradas.length) {
        console.log('Ainda não há progresso guardado em estado.json.');
        return;
    }
    console.log('UC | Fase | Turma | Atualizado | Motivo');
    for (const item of entradas) {
        // fases: pendente, selecionada, gravada, confirmada, incerta, falhada (ver src/maquinaEstados.js)
        const fase = item.simulado ? 'simulada' : faseDe(item) + (item.parcial ? ' (parcial)' : '');
        console.log(`${item.uc} | ${fase} | ${item.turma || '—'} | ${item.atualizadoEm || '—'} | ${item.motivo || '—'}`);
    }
    const incertas = entradas.filter(item => faseDe(item) === 'incerta');
    if (incertas.length) console.log(`\nATENÇÃO: ${contar(incertas.length, 'UC incerta', 'UCs incertas')}: o sniper só volta a gravar depois de reconciliar com a lista de inscrições; verifica à mão: ${incertas.map(i => i.uc).join(', ')}.`);
}

if (require.main === module) {
    try { main(); } catch (err) { console.error(`Não foi possível ler o estado: ${/** @type {Error} */ (err).message}`); process.exitCode = 1; }
}

module.exports = { main };
