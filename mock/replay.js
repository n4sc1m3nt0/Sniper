const fs = require('node:fs');
const path = require('node:path');

const PASTA_FIXTURES = path.join(__dirname, '..', 'test', 'fixtures', 'real');

function resolverFixture(id, pasta = PASTA_FIXTURES) {
    if (typeof id !== 'string' || !/^(?:lista|\d{2}(?:-feed)?)$/.test(id)) return null;
    const ficheiros = fs.readdirSync(pasta);
    const nome = id === 'lista' ? ficheiros.find(f => f === 'lista.html')
        : id.endsWith('-feed')
            ? ficheiros.find(f => f.startsWith(`${id.slice(0, 2)}-`) && f.endsWith('-feed.json'))
            : ficheiros.find(f => f.startsWith(`${id}-`) && f.endsWith('.html') && !f.endsWith('-feed.html'));
    if (!nome) return null;
    const feed = nome.endsWith('.json');
    return { nome, tipo: feed ? 'application/json; charset=utf-8' : 'text/html; charset=utf-8', conteudo: fs.readFileSync(path.join(pasta, nome), 'utf8') };
}

module.exports = { resolverFixture };
