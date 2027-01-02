/**
 * MOCK do InforEstudante — um servidor HTTP local a fingir de site real, para
 * testar `login.js` / `nucleo.js` / `inscrever.js` TAL COMO ESTÃO, sem
 * qualquer alteração de lógica (só o domínio é parametrizável, via
 * MOCK_BASE_URL — em produção nunca é definido, por isso o comportamento
 * real fica sempre intacto).
 *
 * Reproduz de propósito os casos especiais já descobertos hoje:
 *   1. Tabela-contentor aninhada à volta de cada tabela de turmas (o motivo
 *      original das "16 linhas em vez de 9").
 *   2. "Tecnologias da Informática e Computadores" com DUAS tabelas
 *      independentes (Práticas e Laboratórios + Teórico-Práticas).
 *   3. Nota de rodapé colada ao código, sem espaço: <sup><b>1)</b></sup>.
 *   4. Uma turma sem vagas (checkbox "Inscrever" desativada).
 *   5. Códigos que são prefixo uns dos outros na mesma tabela (TP10/TP11 ao
 *      lado de TP1), para testar a proteção contra colisões num DOM real.
 *   6. Abertura ATRASADA (a coluna "Inscrever" só aparece passados alguns
 *      segundos), para testar o mecanismo de rondas em vez de assumir que
 *      abre logo no primeiro pedido.
 *   7. Falhas opcionais: sessão expirada, HTTP 503/manutenção, aviso de
 *      múltiplos separadores, vaga esgotada ao gravar, erro ao gravar,
 *      inscrição já existente, conflito de horário e crash do servidor.
 *   8. Cenário `caos`: respostas HTTP 503 aleatórias e repetíveis por seed.
 *
 * Uso:
 *   node mock/servidor.js
 *   (por omissão, porta 4000 — muda com MOCK_PORT se precisares)
 *
 * Ativa cenários com MOCK_CENARIOS, separados por vírgulas:
 *   sessao-expirada, sessao-ao-gravar, 503, multiplos-separadores, vaga-esgotada, caos,
 *   erro-ao-gravar, ja-inscrita, conflito-horario, crash-reinicio, grava-so-uma, nao-pre-marca,
 *   503-apos-recusa (com vaga-esgotada: depois da recusa, os MOCK_LISTA_503_N GET seguintes à lista e os MOCK_UC_503_N à página da UC respondem 503; 0 por omissão)
 * R551: MOCK_LIMITE_POR_SEGUNDO (429 acima disso), MOCK_RETRY_AFTER (o prazo do 429, em segundos), MOCK_429_AO_GRAVAR (os primeiros N) e MOCK_LENTO_MS.
 * R554: MOCK_UC_MS (a demora da página de cada UC e do «Gravar») e MOCK_GUIOES_MS (um guião no fim das páginas, que demora isto).
 * Temporizações: MOCK_VAGA_ESGOTA_MS (0, imediato), MOCK_SESSAO_EXPIRA_MS (3000),
 * MOCK_CRASH_APOS_MS (1500). `ja-inscrita` usa MOCK_INSCRITAS para semear
 * a turma previamente gravada, por exemplo: {"am1":"TP1"}.
 *
 * Depois, noutro terminal, corre o bot real apontado para aqui:
 *   MOCK_BASE_URL=http://localhost:4000 HEADLESS=false DRY_RUN=false \
 *     TIMEOUT_ESPERA_MS=60000 INFORESTUDANTE_USER=qualquer \
 *     INFORESTUDANTE_PASS=qualquer node src/inscrever.js
 *
 * (Podes por o mesmo num ficheiro `.env.mock` e usar `dotenv -e .env.mock --`
 * se preferires não escrever tudo na linha de comandos.)
 */
const http = require('http');
const querystring = require('querystring');
const { resolverFixture } = require('./replay');

const PORTA = process.env.MOCK_PORT || 4000;
const MODO = process.env.MOCK_MODO || 'gerado';
const ATRASO_ABERTURA_MS = process.env.MOCK_DELAY_MS ? Number(process.env.MOCK_DELAY_MS) : 8000;
// Cenários opcionais, separados por vírgulas. Ex.: MOCK_CENARIOS=503,multiplos-separadores
const CENARIOS = new Set((process.env.MOCK_CENARIOS || '')
    .split(',').map(x => x.trim().toLowerCase()).filter(Boolean));
const MOCK_VAGA_ESGOTA_MS = Number(process.env.MOCK_VAGA_ESGOTA_MS ?? 0);
const MOCK_SESSAO_EXPIRA_MS = Number(process.env.MOCK_SESSAO_EXPIRA_MS ?? 3000);
const MOCK_CRASH_APOS_MS = Number(process.env.MOCK_CRASH_APOS_MS || 1500);
const MOCK_GRAVAR_DELAY_MS = Number(process.env.MOCK_GRAVAR_DELAY_MS || 0);
const MOCK_LIMITE_POR_SEGUNDO = Number(process.env.MOCK_LIMITE_POR_SEGUNDO || 0); // R551: acima disto responde 429; 0 = sem limite
const MOCK_RETRY_AFTER = process.env.MOCK_RETRY_AFTER; // o prazo do 429, em segundos; sem ele, não se diz
const MOCK_UC_MS = Number(process.env.MOCK_UC_MS || 0); // R554: a página de uma UC e o «Gravar» demoram isto (no site real, mais de 1 s; a lista, 70 ms)
const MOCK_GUIOES_MS = Number(process.env.MOCK_GUIOES_MS || 0); // R554: como no site, um guião depois do conteúdo, que demora isto e atrasa o fim da página
const MOCK_CALENDARIO_MS = Number(process.env.MOCK_CALENDARIO_MS || 0); // R555: como no site, cada página pede o calendário, que demora isto; o pedido seguinte da sessão espera por ele
let calendarioAte = 0;
const MOCK_LENTO_MS = Number(process.env.MOCK_LENTO_MS || 0); // cada resposta demora isto
/** @type {number[]} */
const pedidosRecentes = [];
let recusadosAoGravar = Number(process.env.MOCK_429_AO_GRAVAR || 0); // os primeiros «Gravar» levam 429
const MOCK_CHAOS_PERCENT = Math.max(0, Math.min(100, Number(process.env.MOCK_CHAOS_PERCENT || 10)));
let caosEstado = Number(process.env.MOCK_CHAOS_SEED || 20261123) >>> 0;
function aleatorioCaos() {
    caosEstado = (caosEstado * 1664525 + 1013904223) >>> 0;
    return caosEstado / 0x100000000;
}

// ---------------------------------------------------------------------------
// Estado em memória (reinicia sempre que o servidor reinicia)
// ---------------------------------------------------------------------------
/** @type {any} */
const estado = {
    aberto: false,
    turmasAtribuidas: process.env.MOCK_INSCRITAS ? JSON.parse(process.env.MOCK_INSCRITAS) : {}, // slug -> código de turma
    ucAtual: null,
    paginaAbertaEm: new Map(),
    crashDisparado: false,
    lista503Pendentes: 0, // cenário `503-apos-recusa`: quantos GET seguidos à lista ainda respondem 503
    uc503Pendentes: 0, //  e quantos GET seguidos à página da UC
    gravacoes: new Set(),
    sessaoCriadaEm: null
};

function temCenario(nome) { return CENARIOS.has(nome); }

setTimeout(() => {
    estado.aberto = true;
    console.log(`[mock] Inscrições "abriram" — a coluna "Inscrever" já aparece.`);
}, ATRASO_ABERTURA_MS);

console.log(`[mock] A abrir daqui a ${(ATRASO_ABERTURA_MS / 1000).toFixed(1)}s — usa isto para testar o mecanismo de rondas.`);

// ---------------------------------------------------------------------------
// Dados das UCs (nomes/códigos iguais ao config.json real, mais "vizinhas"
// de propósito para testar colisões de prefixo com um DOM real)
// ---------------------------------------------------------------------------
const UCS = [
    {
        slug: 'am1',
        nome: 'Análise Matemática I',
        tabelas: [
            { tipo: 'TP', turmas: [
                { codigo: 'TP1', prof: 'Prof. Alves', horario: 'Seg 09h-11h' },
                { codigo: 'TP2', prof: 'Prof. Alves', horario: 'Seg 11h-13h' },
                { codigo: 'TP3', prof: 'Prof. Costa', horario: 'Ter 09h-11h' }
            ] }
        ]
    },
    {
        slug: 'ed',
        nome: 'Estruturas Discretas',
        tabelas: [
            { tipo: 'TP', turmas: [
                { codigo: 'TP1', prof: 'Prof. Ribeiro', horario: 'Qua 09h-11h' },
                { codigo: 'TP2', prof: 'Prof. Ribeiro', horario: 'Qua 11h-13h', disabled: true },
                { codigo: 'TP3', prof: 'Prof. Sousa', horario: 'Qui 09h-11h' }
            ] }
        ]
    },
    {
        slug: 'iprp',
        nome: 'Introdução à Programação e Resolução de Problemas',
        tabelas: [
            { tipo: 'TP', turmas: [
                { codigo: 'TP1', prof: 'Prof. Martins', horario: 'Seg 14h-16h' },
                { codigo: 'TP2', prof: 'Prof. Martins', horario: 'Seg 16h-18h' },
                // Vizinhas de propósito: testam que "TP1" nunca é confundido
                // com "TP10"/"TP11" num DOM real (não só num teste de regex).
                { codigo: 'TP10', prof: 'Prof. Nunes', horario: 'Ter 14h-16h' },
                { codigo: 'TP11', prof: 'Prof. Nunes', horario: 'Ter 16h-18h' }
            ] }
        ]
    },
    {
        slug: 'tic',
        nome: 'Tecnologias da Informática e Computadores',
        // CASO ESPECIAL: duas tabelas independentes na mesma página.
        tabelas: [
            { tipo: 'PL', turmas: [
                // "PL1" tem nota de rodapé colada -> célula real fica "PL11)".
                { codigo: 'PL1', prof: 'Prof. Dias', horario: 'Qua 14h-16h', notaRodape: true },
                { codigo: 'PL9', prof: 'Prof. Dias', horario: 'Qua 16h-18h' },
                { codigo: 'PL10', prof: 'Prof. Fonseca', horario: 'Qui 14h-16h' },
                { codigo: 'PL11', prof: 'Prof. Fonseca', horario: 'Qui 16h-18h', disabled: true }
            ] },
            { tipo: 'TP', turmas: [
                { codigo: 'TP1', prof: 'Prof. Lima', horario: 'Sex 09h-11h' },
                { codigo: 'TP2', prof: 'Prof. Lima', horario: 'Sex 11h-13h' }
            ] }
        ]
    },
    {
        slug: 'alga',
        nome: 'Álgebra Linear e Geometria Analítica',
        tabelas: [
            { tipo: 'TP', turmas: [
                { codigo: 'TP1', prof: 'Prof. Pinto', horario: 'Seg 08h-10h' },
                { codigo: 'TP2', prof: 'Prof. Pinto', horario: 'Seg 10h-12h' },
                { codigo: 'TP3', prof: 'Prof. Rocha', horario: 'Ter 08h-10h' }
            ] }
        ]
    }
];

// Beta D5 (U14): como no site real, cada turma tem um id numérico: é o valor da caixa «Ver Horário» (`name="visibilidade"`), da caixa
// «Inscrever» da mesma linha e o `id` dos eventos do feed. O «Gravar» recebe ids e o mock guarda os códigos (o resto do mock fala em códigos).
// Beta D5 (decisão 15): com MOCK_UNIVERSO=<seed> o mock serve um universo sintético de cursos (`mock/universo.js`) em vez das cinco UCs fixas.
// R526 (item 7): com MOCK_UNIVERSO_FICHEIRO=<caminho> o mock serve as UCs que o iA leu da tua conta (`src/universoDoRetrato.js`), para o ensaio.
if (process.env.MOCK_UNIVERSO_FICHEIRO) UCS.splice(0, UCS.length, .../** @type {any[]} */ (JSON.parse(require('fs').readFileSync(process.env.MOCK_UNIVERSO_FICHEIRO, 'utf8'))));
else if (process.env.MOCK_UNIVERSO) UCS.splice(0, UCS.length, .../** @type {any[]} */ (require('./universo').gerarUniverso(Number(process.env.MOCK_UNIVERSO))));
let proximoId = 300000;
for (const uc of UCS) for (const tabela of uc.tabelas) for (const turma of tabela.turmas) turma.id = String(++proximoId);
/** O código da turma com este id nesta UC (um valor que não é id fica como veio). */
const codigoDoId = (/** @type {any} */ uc, /** @type {string} */ valor) => uc?.tabelas.flatMap((/** @type {any} */ t) => t.turmas).find((/** @type {any} */ t) => t.id === valor)?.codigo ?? valor;

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------
const ESTILO = `
<style>
  body { font-family: Arial, sans-serif; margin: 2em; }
  table { border-collapse: collapse; margin: 1em 0; }
  table.turmas td, table.turmas th { border: 1px solid #999; padding: 6px 10px; }
  .contentCenter { text-align: center; }
  button, .botao { padding: 8px 16px; margin-right: 8px; font-size: 1em; }
</style>`;

function pagina(titulo, corpo) {
    const html = `<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><title>${titulo}</title>${ESTILO}</head><body>${corpo}${MOCK_GUIOES_MS ? `<div id="avisoJavaScript" style="display:none"></div><script src="/guiao.js?${Math.random()}"></script>` : ''}${MOCK_CALENDARIO_MS ? '<script>fetch("/nonio/inscrever.do?method=actualizaDados&start=0&end=1").then(r => r.json()).then(d => { window.eventosDoCalendario = d.length; });</script>' : ''}</body></html>`;
    return temCenario('html-espacamento') ? html.replace(/></g, '> \n <') : html;
}

function paginaLogin() {
    return pagina('Login', `
        <h1>InforEstudante (mock)</h1>
        <form method="POST" action="/nonio/security/login.do?method=submeter">
            <label>Utilizador <input type="text" name="utilizador" aria-label="Utilizador"></label><br><br>
            <label>Palavra-chave <input type="password" name="password" aria-label="Palavra-chave"></label><br><br>
            <button type="submit">Entrar</button>
        </form>
    `);
}

function paginaHome() {
    return pagina('Página inicial', `
        <h1>Página inicial (mock)</h1>
        <p><a href="/nonio/inscricoes-turmas.do">Inscrições em Turmas</a></p>
    `);
}

function paginaInscricoesTurmas() {
    return pagina('Inscrições em Turmas', `
        <h1>Inscrições em Turmas (mock)</h1>
        <p><a href="/nonio/lista.do">Selecionar</a></p>
    `);
}

// Como no site real: a lista tem a coluna «Código» e a página da UC o cabeçalho «Nome - código» (8 dígitos).
const codigoDaUC = (/** @type {{ slug: string, codigo?: string }} */ uc) => uc.codigo ?? String(1000001 + UCS.findIndex(u => u.slug === uc.slug)).padStart(8, '0');

function paginaLista() {
    const linhas = UCS.map(uc => `
        <tr>
            <td>${codigoDaUC(uc)}</td>
            <td>${uc.nome}</td>
            <td>${/** @type {any[]} */ ([]).concat(estado.turmasAtribuidas[uc.slug] || []).join(' e ') || '-'}</td>
            <td><a href="/nonio/uc.do?id=${uc.slug}">Inscrições</a></td>
        </tr>
    `).join('');
    return pagina('Lista de UCs', `
        <h1>Inscrições — Unidades Curriculares (mock)</h1>
        <table class="turmas">
            <tr><th>Código</th><th>Nome</th><th>Turmas</th><th>Inscrições</th></tr>
            ${linhas}
        </table>
    `);
}

function linhaTurma(codigo, prof, horario, disabled, notaRodape, aberto, jaAtribuida, tipo, id) {
    const nota = notaRodape ? '<sup><b>1)</b></sup>' : '';
    // Como no HTML real: com vagas -> checkbox name="inscrever"; sem vagas ->
    // <span class="remember">Sem vagas</span> (não há checkbox nenhuma).
    const colunaInscrever = aberto
        ? (disabled
            ? `<td><span class="remember">Sem vagas</span></td>`
            : `<td><input type="checkbox" name="inscrever" alt="${tipo}" value="${id}" ${!temCenario('nao-pre-marca') && /** @type {any[]} */ ([]).concat(jaAtribuida || []).includes(codigo) ? 'checked' : ''}></td>`)
        : '';
    return `
        <tr>
            <td class="contentCenter" style="width: 10%">${codigo}${nota}</td>
            <td>${prof} — ${horario}</td>
            ${temCenario('coluna-extra') ? '<td>Informação adicional</td>' : ''}
            <td>${disabled ? 0 : 20}</td>
            <td><input type="checkbox" class="verHorario" name="visibilidade" alt="${tipo}" value="${id}"></td>
            ${colunaInscrever}
        </tr>`;
}

function tabelaTurmas(tabela, aberto, jaAtribuida) {
    const linhas = tabela.turmas.map(t =>
        linhaTurma(t.codigo, t.prof, t.horario, t.disabled, t.notaRodape, aberto, jaAtribuida, tabela.tipo, t.id)
    ).join('');
    const colunaInscreverHeader = `${aberto ? '<th>Inscrever</th>' : ''}`;
    // Tabela-contentor aninhada de propósito: uma "tr" de layout à volta da
    // tabela real de turmas — é isto que faz uma varredura "todas as tr da
    // página" contar linhas a mais, se não se filtrar bem.
    return `
        <p><strong>${tabela.tipo === 'PL' ? 'Práticas e Laboratórios' : 'Teórico-Práticas'}</strong></p>
        <table class="layout"><tr><td><table class="layout"><tr><td><table class="layout"><tr><td>
            <table class="turmas">
                <tr><th>Turma</th><th>Docente / Horário</th>${temCenario('coluna-extra') ? '<th>Observações</th>' : ''}<th>Vagas</th><th>Ver Horário</th>${colunaInscreverHeader}</tr>
                ${linhas}
            </table>
        </td></tr></table></td></tr></table></td></tr></table>`;
}

function paginaUC(uc) {
    const aberto = estado.aberto;
    const jaAtribuida = estado.turmasAtribuidas[uc.slug];
    const tabelas = uc.tabelas.map(t => tabelaTurmas(t, aberto, jaAtribuida)).join('');
    const notaRodapeExiste = uc.tabelas.some(t => t.turmas.some(x => x.notaRodape));
    return pagina(uc.nome, `
        <h1>${uc.nome} - ${codigoDaUC(uc)}</h1>
        <table class="layout"><tr><td class="subtitle">${uc.nome} - ${codigoDaUC(uc)}</td></tr></table>
        ${temCenario('multiplos-separadores') ? '<div role="alert" class="aviso-separadores"><strong>Aviso:</strong> existem múltiplos separadores abertos. Feche os restantes separadores antes de continuar.</div>' : ''}
        ${jaAtribuida ? `<p role="status" class="ja-inscrita">Esta UC já se encontra inscrita na turma ${/** @type {any[]} */ ([]).concat(jaAtribuida).join(' e ')}.</p>` : ''}
        ${temCenario('conflito-horario') ? '<p role="alert" class="erro-horario">Conflito de horário: a turma selecionada sobrepõe-se a uma UC já inscrita.</p>' : ''}
        ${!aberto ? '<p><em>As inscrições ainda não abriram — só a coluna "Ver Horário" está disponível.</em></p>' : ''}
        <form method="POST" action="/nonio/gravar.do?id=${uc.slug}">
            ${tabelas}
            <script>
                // Mimetiza o comportamento real descrito: marcar uma turma
                // desmarca qualquer outra já marcada, MAS só dentro da MESMA
                // tabela — selecionar em Práticas e Laboratórios não deve
                // mexer em Teórico-Práticas, e vice-versa.
                document.querySelectorAll('input[name="inscrever"]').forEach(cb => {
                    cb.addEventListener('change', () => {
                        if (cb.checked) {
                            cb.closest('table').querySelectorAll('input[name="inscrever"]').forEach(outro => {
                                if (outro !== cb) outro.checked = false;
                            });
                        }
                    });
                });
            </script>
            <input type="submit" value="Gravar" id="botaoGravar" class="button">
        </form>
        <p><a href="/nonio/lista.do">Voltar</a></p>
        ${notaRodapeExiste ? '<p><sup><b>1)</b></sup> Aulas em regime pós-laboral.</p>' : ''}
    `);
}


// Feed de eventos do calendário (como o real: inscrever.do?method=actualizaDados
// &start=ms&end=ms). Aulas semanais a partir de 2026-11-23; a coluna "horario"
// das UCs tem o formato "Seg 09h-11h".
const DIAS = { Seg: 0, Ter: 1, Qua: 2, Qui: 3, Sex: 4, Sab: 5, Dom: 6 };
function eventosDoMock(startMs, endMs) {
    if (temCenario('salto-relogio')) startMs += 86400000;
    if (temCenario('feed-vazio')) return [];
    const out = [];
    const pad = n => String(n).padStart(2, '0');
    // Beta D5: as aulas vão de 3 semanas antes da segunda-feira desta semana a 12 semanas depois (antes: datas fixas, que um dia passavam).
    const hoje = new Date();
    const segunda = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate()) - ((hoje.getUTCDay() + 6) % 7) * 86400000;
    const primeiro = segunda - 21 * 86400000;
    const ultimo = segunda + 84 * 86400000;
    const uc = UCS.find(u => u.slug === estado.ucAtual);
    const alvos = [];
    if (uc) uc.tabelas.forEach(t => t.turmas.forEach(x => alvos.push({ uc, codigo: x.codigo, id: x.id, horario: x.horario, enrolled: false })));
    UCS.forEach(o => {
        if (uc && o.slug === uc.slug) return;
        const cod = estado.turmasAtribuidas[o.slug];
        if (!cod) return;
        o.tabelas.forEach(t => t.turmas.forEach(x => { if (/** @type {any[]} */ ([]).concat(cod).includes(x.codigo)) alvos.push({ uc: o, codigo: x.codigo, id: x.id, horario: x.horario, enrolled: true }); }));
    });
    for (let dia = Math.max(startMs, primeiro); dia < Math.min(endMs, ultimo); dia += 86400000) {
        const d = new Date(dia);
        const dow = (d.getUTCDay() + 6) % 7;            // 0 = segunda
        for (const a of alvos) {
            const m = /^(\w{3}) (\d{2})h-(\d{2})h$/.exec(a.horario);
            if (!m || DIAS[m[1]] !== dow) continue;
            const data = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
            const e = {
                id: a.id, title: `${a.uc.slug.toUpperCase()}${a.codigo}(DEI - C1.1)`, // Beta D5: o id da turma e o código da UC, como no feed real
                allDay: false, start: `${data} ${m[2]}:00`, end: `${data} ${m[3]}:00`,
                description: `${a.uc.nome} (${codigoDaUC(a.uc)})`,
                text: `<b>Turma:</b> ${a.codigo}<br/><b>Hora:</b> ${m[2]}h00`
            };
            if (a.enrolled) e.className = temCenario('className-novo') ? 'horarioInscrito' : 'classeHorario2';
            out.push(e);
        }
    }
    return out;
}

// ---------------------------------------------------------------------------
// Servidor
// ---------------------------------------------------------------------------
/** C5.4g (AN-B4): o corpo de um POST passa de 1 MB, o mock recusa com 413 (a ligação fecha-se); o mock aceita qualquer credencial, por isso não lê sem limite. */
const LIMITE_DO_CORPO = 1024 * 1024;

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} [res] se vier, um corpo acima do limite responde 413 e devolve `null`
 */
function lerCorpo(req, res) {
    return new Promise((resolve) => {
        let dados = '';
        let tamanho = 0;
        let recusado = false;
        req.on('data', chunk => {
            if (recusado) return;
            tamanho += chunk.length;
            if (tamanho > LIMITE_DO_CORPO) {
                recusado = true;
                dados = '';
                if (res) { res.writeHead(413, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' }); res.end('Corpo demasiado grande (mock).'); }
                resolve(null);
                return;
            }
            dados += chunk;
        });
        req.on('end', () => { if (!recusado) resolve(querystring.parse(dados)); });
    });
}

function temSessao(req) {
    const cookieExiste = (req.headers.cookie || '').includes('mockSessao=1');
    if (!cookieExiste) return false;
    if (temCenario('sessao-expirada') && estado.sessaoCriadaEm !== null &&
        Date.now() - estado.sessaoCriadaEm >= MOCK_SESSAO_EXPIRA_MS) return false;
    return true;
}

const servidor = http.createServer(async (req, res) => {
    const { pathname, searchParams: query } = new URL(/** @type {string} */ (req.url), `http://localhost:${PORTA}`);
    const enviar = (html, status = 200, extraHeaders = {}) => {
        res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...extraHeaders });
        res.end(html);
    };
    const redirecionar = (destino) => {
        res.writeHead(302, { Location: destino });
        res.end();
    };

    console.log(`[mock] ${req.method} ${pathname}`);

    if (MODO === 'replay') {
        if (pathname.startsWith('/replay/')) {
            if (req.method !== 'GET') {
                res.writeHead(405, { Allow: 'GET' });
                return res.end('Método não permitido.');
            }
            const fixture = resolverFixture(decodeURIComponent(pathname.slice('/replay/'.length)));
            if (!fixture) return enviar('Fixture não encontrada.', 404);
            res.writeHead(200, { 'Content-Type': fixture.tipo });
            return res.end(fixture.conteudo);
        }
        if (pathname === '/nonio/gravar.do' || req.method === 'POST') {
            res.writeHead(405, { Allow: 'GET' });
            return res.end('Gravações desativadas no modo replay.');
        }
        return enviar('Modo replay: só estão disponíveis /replay/<fixture>.', 404);
    }
    if (MODO !== 'gerado') return enviar('Modo mock desconhecido.', 500);

    if (pathname === '/guiao.js') {
        await new Promise(r => setTimeout(r, MOCK_GUIOES_MS));
        res.writeHead(200, { 'Content-Type': 'text/javascript' });
        return res.end('window.guiaoCorreu = true;');
    }

    if (MOCK_CALENDARIO_MS) {
        if (query.get('method') === 'actualizaDados') {
            console.log(query.get('start') === '0' ? '[mock] calendário da página' : '[mock] horário pedido pelo sniper');
            calendarioAte = Date.now() + MOCK_CALENDARIO_MS;
        }
        await new Promise(r => setTimeout(r, Math.max(0, calendarioAte - Date.now())));
    }

    const demasiados = () => {
        console.warn(`[mock] 429 em ${req.method} ${pathname}`);
        return enviar(pagina('Demasiados pedidos', '<h1>Demasiados pedidos</h1>'), 429, MOCK_RETRY_AFTER ? { 'Retry-After': MOCK_RETRY_AFTER } : {});
    };
    if (MOCK_LIMITE_POR_SEGUNDO) {
        const agora = Date.now();
        while (pedidosRecentes.length && agora - pedidosRecentes[0] >= 1000) pedidosRecentes.shift();
        if (pedidosRecentes.length >= MOCK_LIMITE_POR_SEGUNDO) return demasiados();
        pedidosRecentes.push(agora);
    }
    if (MOCK_LENTO_MS) await new Promise(r => setTimeout(r, MOCK_LENTO_MS));

    if (temCenario('caos') && pathname !== '/nonio/security/login.do' && aleatorioCaos() * 100 < MOCK_CHAOS_PERCENT) {
        console.warn(`[mock] Caos injetado: HTTP 503 em ${pathname} (seed ${process.env.MOCK_CHAOS_SEED || 20261123}).`);
        return enviar(pagina('Manutenção aleatória (caos)', '<h1>503 Serviço temporariamente indisponível</h1><p>Falha aleatória de ensaio.</p>'), 503, { 'Retry-After': '1' });
    }

    if (pathname === '/nonio/security/login.do' && req.method === 'GET') {
        return enviar(paginaLogin());
    }

    // Resposta de manutenção configurável em qualquer pedido autenticado.
    if (temCenario('503') && pathname !== '/nonio/security/login.do') {
        return enviar(pagina('Manutenção', '<h1>Serviço temporariamente indisponível</h1><p>Manutenção programada. Tente novamente mais tarde.</p>'), 503, { 'Retry-After': '30' });
    }

    if (pathname === '/nonio/security/login.do' && req.method === 'POST') {
        if ((await lerCorpo(req, res)) === null) return; // C5.4g: acima de 1 MB já respondeu 413
        // não validamos credenciais, é só um mock
        estado.sessaoCriadaEm = Date.now();
        res.writeHead(302, { Location: '/nonio/', 'Set-Cookie': 'mockSessao=1; Path=/' });
        return res.end();
    }

    if (pathname === '/nonio/' && req.method === 'GET') {
        if (!temSessao(req)) return redirecionar('/nonio/security/login.do');
        return enviar(paginaHome());
    }

    if (pathname === '/nonio/inscricoes-turmas.do' && req.method === 'GET') {
        return enviar(paginaInscricoesTurmas());
    }

    if (pathname === '/nonio/lista.do' && req.method === 'GET') {
        if (estado.lista503Pendentes > 0) {
            estado.lista503Pendentes--;
            console.warn('[mock] Lista indisponível: HTTP 503 em /nonio/lista.do (cenário 503-apos-recusa).');
            return enviar(pagina('Manutenção', '<h1>503 Serviço temporariamente indisponível</h1>'), 503);
        }
        return enviar(paginaLista());
    }

    if (pathname === '/nonio/uc.do' && req.method === 'GET') {
        if (!temSessao(req)) return redirecionar('/nonio/security/login.do');
        const uc = UCS.find(u => u.slug === query.get('id'));
        if (!uc) return enviar('UC não encontrada no mock.', 404);
        if (estado.uc503Pendentes > 0) {
            estado.uc503Pendentes--;
            console.warn('[mock] UC indisponível: HTTP 503 em /nonio/uc.do (cenário 503-apos-recusa).');
            return enviar(pagina('Manutenção', '<h1>503 Serviço temporariamente indisponível</h1>'), 503);
        }
        estado.ucAtual = uc.slug;
        estado.paginaAbertaEm.set(uc.slug, Date.now());
        const html = paginaUC(uc); // o estado é o de quando o pedido chegou
        if (MOCK_UC_MS) { console.log(`[mock] UC pedida: ${uc.nome} (${estado.aberto ? 'aberta' : 'fechada'})`); await new Promise(r => setTimeout(r, MOCK_UC_MS)); }
        return enviar(html);
    }

    if (pathname === '/nonio/inscrever.do' && query.get('method') === 'actualizaDados') {
        res.writeHead(200, { 'Content-Type': 'application/json;charset=UTF-8' });
        return res.end(JSON.stringify(eventosDoMock(Number(query.get('start')), Number(query.get('end')))));
    }

    if (pathname === '/nonio/gravar.do' && req.method === 'POST') {
        if (recusadosAoGravar > 0) { recusadosAoGravar--; return demasiados(); }
        const slug = /** @type {string} */ (query.get('id'));
        const body = await lerCorpo(req, res);
        if (body === null) return; // C5.4g: acima de 1 MB já respondeu 413
        if (body.inscrever) { // Beta D5: as caixas levam o id da turma, como no site real; o mock guarda o código
            const daUC = UCS.find(x => x.slug === slug);
            body.inscrever = Array.isArray(body.inscrever) ? body.inscrever.map(v => codigoDoId(daUC, String(v))) : codigoDoId(daUC, String(body.inscrever));
        }
        if (MOCK_UC_MS) await new Promise(resolve => setTimeout(resolve, MOCK_UC_MS));
        if (MOCK_GRAVAR_DELAY_MS > 0) await new Promise(resolve => setTimeout(resolve, MOCK_GRAVAR_DELAY_MS));
        const chaveGravacao = `${slug}:${/** @type {any[]} */ ([]).concat(body.inscrever || []).sort().join(',')}`;
        if (temCenario('duplo-clique') && estado.gravacoes.has(chaveGravacao)) {
            return enviar(pagina('Pedido duplicado', '<h1>Pedido já processado</h1>'), 409);
        }
        if (!temSessao(req)) {
            return redirecionar('/nonio/security/login.do');
        }
        if (temCenario('sessao-ao-gravar')) {
            return redirecionar('/nonio/security/login.do');
        }
        if (temCenario('vaga-esgotada') && body.inscrever &&
            Date.now() - Number(estado.paginaAbertaEm.get(slug) || 0) >= MOCK_VAGA_ESGOTA_MS) {
            if (temCenario('503-apos-recusa')) {
                estado.lista503Pendentes = Number(process.env.MOCK_LISTA_503_N || 0);
                estado.uc503Pendentes = Number(process.env.MOCK_UC_503_N || 0);
            }
            return enviar(pagina('Vaga esgotada', '<h1>Não foi possível gravar</h1><p role="alert">A vaga desta turma esgotou antes de confirmar a inscrição.</p><p><a href="/nonio/lista.do">Voltar à lista</a></p>'), 409);
        }
        if (temCenario('erro-ao-gravar')) {
            return enviar(pagina('Erro ao gravar', '<h1>Erro do servidor</h1><p role="alert">Ocorreu um erro ao processar a inscrição. Tente novamente.</p>'), 500);
        }
        if (temCenario('crash-reinicio') && !estado.crashDisparado) {
            estado.crashDisparado = true;
            console.error('[mock] Simulação de crash antes de gravar. Reinicie o servidor para continuar.');
            return setTimeout(() => process.exit(1), MOCK_CRASH_APOS_MS);
        }
        if (temCenario('conflito-horario') && body.inscrever) {
            const uc = UCS.find(x => x.slug === slug);
            const turma = uc?.tabelas.flatMap(t => t.turmas).find(t => t.codigo === body.inscrever);
            const inscritos = UCS.filter(x => x.slug !== slug).flatMap(x => {
                const codigo = estado.turmasAtribuidas[x.slug];
                return x.tabelas.flatMap(t => t.turmas.filter(y => /** @type {any[]} */ ([]).concat(codigo || []).includes(y.codigo)));
            });
            if (turma && inscritos.some(x => x.horario === turma.horario)) {
                return enviar(pagina('Conflito de horário', '<h1>Não foi possível gravar</h1><p role="alert">Conflito de horário com uma unidade curricular já inscrita.</p>'), 409);
            }
        }
        if (temCenario('ja-inscrita') && estado.turmasAtribuidas[slug]) {
            return enviar(pagina('Já inscrito', `<h1>Inscrição já existente</h1><p role="status">Esta UC já se encontra inscrita na turma ${estado.turmasAtribuidas[slug]}.</p>`), 409);
        }
        if (temCenario('resposta-ambigua')) return enviar(pagina('Resposta recebida', '<h1>Pedido recebido</h1>'), 200);
        if (body.inscrever) {
            // Como no site real: um só «Gravar» pode levar uma turma por tipo (várias checkboxes `inscrever`).
            // Cenário `grava-so-uma`: o servidor só guarda a primeira turma marcada (para testar que o bot não dá sucesso por metade).
            estado.turmasAtribuidas[slug] = temCenario('grava-so-uma') ? /** @type {any[]} */ ([]).concat(body.inscrever)[0] : body.inscrever;
            estado.gravacoes.add(chaveGravacao);
            console.log(`[mock] "${slug}" gravou a turma "${/** @type {any[]} */ ([]).concat(body.inscrever).join(' e ')}".`);
        } else {
            console.log(`[mock] AVISO: "Gravar" chamado para "${slug}" sem nenhuma turma marcada.`);
        }
        return redirecionar('/nonio/lista.do');
    }

    enviar('Não encontrado (mock).', 404);
});

servidor.listen(Number(PORTA), '127.0.0.1', () => { // C5.4g (AN-B4): só no loopback; o mock aceita qualquer credencial
    const portaReal = /** @type {import('node:net').AddressInfo} */ (servidor.address()).port;
    console.log(`[mock] A correr em http://localhost:${portaReal}`);
    console.log(`[mock] Aponta o bot com: MOCK_BASE_URL=http://localhost:${portaReal}`);
    if (temCenario('caos')) console.log(`[mock] Caos ativo: ${MOCK_CHAOS_PERCENT}% de falhas; seed ${process.env.MOCK_CHAOS_SEED || 20261123}.`);
});
