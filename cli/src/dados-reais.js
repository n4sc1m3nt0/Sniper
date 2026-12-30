// R152 (D134): o ecrã com dados reais. Só leitura: `agendador.estado.json` (o que o núcleo escreve, R151), `estado.json` (os alvos)
// e o fim do `agendador.log`; nunca lê o config.json nem o .env (regra 2) e nunca escreve. Honesto antes de bonito (D132 a D137):
// o que o núcleo não escreve aparece como «sem dados» (as verificações Sessão, Horários e Página, D135), nunca como certo.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { ESTADOS_DEMO } from './dados-demo.js';
import { lerFim, ultimasLinhas } from './dados-estado.js';
import { lerAlvo, instanteDoAlvo } from './automacao.js'; // R477: do config.json só o dia e a hora (D173)

const requerer = createRequire(import.meta.url);
const { carregarEstado } = requerer('../../src/estado.js');
const { categoria } = requerer('../../src/posmortem.js'); // a regra é do núcleo (D99)
const { caminhoEstadoAgendador } = requerer('../../src/estadoAgendador.js');
const { inicioDoProcesso, agendadorAtivo } = requerer('../../src/lock.js'); // C3: a leitura da hora de arranque é a do núcleo (R255), não uma segunda
const { lerVersaoNoDisco } = requerer('../../src/versaoNoDisco.js'); // R475: a versão instalada, lida do disco como o agendador a lê
const { PONTOS } = requerer('../../src/pontosControlo.js'); // [nome, milissegundos antes da hora H]

export const VERIFICACOES = ['Computador', 'Rede e relógio', 'Sessão', 'Horários', 'Página', 'Monitor e avisos'];
const FASES = ['arranque', 'espera', 'pontos', 'inscrever', 'caca', 'terminado', 'parado'];
const ATIVAS = ['arranque', 'espera', 'pontos', 'inscrever', 'caca'];
const JANELA_MS = 10 * 60_000; // D160: a menos de 10 minutos da hora H (e a inscrever) as teclas `e` e `t` escondem-se
const SEM_DADOS = ESTADOS_DEMO.find(e => e.id === 'sem-dados');

const CONTROLO = /[\u0000-\u001F\u007F-\u009F]/g;
const limpo = (valor, max = 200) => String(valor ?? '').replace(CONTROLO, ' ').replace(/ {2,}/g, ' ').trim().slice(0, max);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const formatar = (data, fuso, opcoes) => new Intl.DateTimeFormat('pt-PT', { timeZone: fuso, hourCycle: 'h23', ...opcoes }).format(data);
const hm = (d, fuso) => formatar(d, fuso, { hour: '2-digit', minute: '2-digit' });
const hms = (d, fuso) => formatar(d, fuso, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
/** C5.5a (AC-U3): a hora do cabeçalho tirada do relógio, para os estados que não vêm de uma leitura (sem dados, demonstração, boas-vindas). */
export const horasDoRelogio = (d, fuso) => ({ agora: hms(d, fuso), hora: hm(d, fuso) });
const diaMes = (d, fuso) => formatar(d, fuso, { day: '2-digit', month: '2-digit' });
const diaCompleto = (d, fuso) => formatar(d, fuso, { year: 'numeric', month: '2-digit', day: '2-digit' });

function contagem(ms) {
    const s = Math.floor(ms / 1000);
    const dois = n => String(n).padStart(2, '0');
    const resto = `${Math.floor((s % 86400) / 3600)}:${dois(Math.floor((s % 3600) / 60))}:${dois(s % 60)}`;
    return s >= 86400 ? `${Math.floor(s / 86400)}d ${resto}` : resto;
}

/** R594 (D533): o ano só se escreve quando a data está longe o bastante para se confundir com a deste ano. */
const COM_ANO_MS = 300 * 86_400_000;
const diaDaHoraH = (d, agora, fuso) => (d.getTime() - agora.getTime() > COM_ANO_MS ? diaCompleto(d, fuso) : diaMes(d, fuso));

/** «às 15:46:00»; noutro dia, «em 13/02 às 13:12». */
const quandoE = (d, agora, fuso) => (diaCompleto(d, fuso) === diaCompleto(agora, fuso) ? `às ${hms(d, fuso)}` : `em ${diaDaHoraH(d, agora, fuso)} às ${hm(d, fuso)}`);

/** R594 (D533): o tempo que falta em meses e dias do calendário ou, a menos de um mês, em semanas e dias; a menos de uma semana, nada. @param {Date} agora @param {Date} horaH @param {string} [fuso] */
export function porExtenso(agora, horaH, fuso) {
    const noRelogio = d => { const [dia, mes, ano] = diaCompleto(d, fuso).split('/').map(Number), [h, m, s] = hms(d, fuso).split(':').map(Number); return { dia, mes: mes - 1, ano, h, m, s, ms: Date.UTC(ano, mes - 1, dia, h, m, s) }; };
    const de = noRelogio(agora), ate = noRelogio(horaH).ms, DIA = 86_400_000, n = (q, um, muitos) => (q ? [`${q} ${q === 1 ? um : muitos}`] : []);
    const maisMeses = k => { const ultimo = new Date(Date.UTC(de.ano, de.mes + k + 1, 0)).getUTCDate(); return Date.UTC(de.ano, de.mes + k, Math.min(de.dia, ultimo), de.h, de.m, de.s); };
    let meses = 0;
    while (maisMeses(meses + 1) <= ate) meses++;
    const dias = Math.floor((ate - maisMeses(meses)) / DIA);
    return (meses ? [...n(meses, 'mês', 'meses'), ...n(dias, 'dia', 'dias')] : dias >= 7 ? [...n(Math.floor(dias / 7), 'semana', 'semanas'), ...n(dias % 7, 'dia', 'dias')] : []).join(' e ');
}

/**
 * O PID existe e é o agendador? `kill(pid, 0)` não envia sinal nenhum. `desde` é o último `atualizadoEm` (o agendador estava vivo nesse instante):
 * um PID vivo que arrancou depois dele é outro processo, que herdou o número (C3, R259). Folga de 2 s (o `ps` trunca ao segundo). Falha fechado
 * para o lado de «vivo» quando não se sabe a hora de arranque. `null` quando não se sabe se existe (nunca acusar um agendador parado sem certeza).
 * @param {number | null} pid
 * @param {Date | null} [desde]
 * @param {{ inicioDe?: (pid: number) => Date | null }} [opcoes]
 */
export function pidVivoDoAgendador(pid, desde, { inicioDe = inicioDoProcesso } = {}) {
    if (!Number.isInteger(pid) || /** @type {number} */ (pid) <= 0) return null;
    try { process.kill(/** @type {number} */ (pid), 0); } catch (err) {
        const codigo = /** @type {NodeJS.ErrnoException} */ (err).code;
        if (codigo === 'ESRCH') return false;
        if (codigo !== 'EPERM') return null;
    }
    if (!desde || Number.isNaN(desde.getTime())) return true;
    let inicio;
    try { inicio = inicioDe(/** @type {number} */ (pid)); } catch { return true; }
    if (!inicio || Number.isNaN(inicio.getTime())) return true;
    return inicio.getTime() <= desde.getTime() + 2000;
}

const itensDe = (valor, chave) => (Array.isArray(valor)
    ? valor.filter(i => i && typeof i.nome === 'string' && typeof i[chave] === 'boolean').map(i => ({ nome: limpo(i.nome), [chave]: i[chave] }))
    : []);

/** Lê e interpreta o ficheiro do agendador. Devolve `{ bruto }`, `{ ausente }` ou `{ erro }` (a mensagem nunca leva o caminho nem o conteúdo). */
function lerAgendador(caminho) {
    let texto;
    try { texto = fs.readFileSync(caminho, 'utf8'); } catch (err) {
        return /** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT' ? { ausente: true } : { erro: 'não foi possível ler agendador.estado.json' };
    }
    try { return { bruto: JSON.parse(texto) }; } catch { return { erro: 'agendador.estado.json ilegível' }; }
}

/** Passa só os campos conhecidos (a mesma lista branca de quem escreve o ficheiro), com os tipos certos; o resto não entra. */
function validarAgendador(a) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return { erro: 'agendador.estado.json ilegível' };
    if (a.versao !== 1) return { erro: 'agendador.estado.json de uma versão desconhecida' };
    const data = valor => { const d = new Date(valor); return typeof valor === 'string' && !Number.isNaN(d.getTime()) ? d : null; };
    return {
        agendador: {
            fase: FASES.includes(a.fase) ? a.fase : null,
            modo: a.modo === 'simulacao' ? 'simulacao' : 'gravacao', // na dúvida, GRAVAÇÃO REAL
            horaH: data(a.horaH),
            pid: Number.isInteger(a.pid) ? a.pid : null,
            atualizadoEm: data(a.atualizadoEm),
            pontoAtual: typeof a.pontoAtual === 'string' ? limpo(a.pontoAtual) : null,
            motivo: typeof a.motivo === 'string' ? limpo(a.motivo) : null,
            pontos: itensDe(a.pontos, 'feito'),
            prontidao: itensDe(a.prontidao, 'ok'),
            aVerificar: Array.isArray(a.aVerificar) ? a.aVerificar.filter(n => typeof n === 'string') : [], // R583
            versaoApp: typeof a.versaoApp === 'string' ? limpo(a.versaoApp) : null,
            cadeiras: Array.isArray(a.cadeiras) ? a.cadeiras.filter(c => typeof c === 'string' && limpo(c)).map(c => limpo(c)) : []
        }
    };
}

/** Um alvo do ecrã a partir de um registo do `estado.json`; a classificação é a do núcleo (uma simulação nunca conta como inscrição). */
function alvoDe({ r }) {
    const cat = categoria(r);
    const turma = r.turma ? limpo(r.turma) : '';
    const base = { nome: limpo(r.uc), cat };
    if (cat === 'confirmada') return { ...base, simbolo: '✓', estado: 'assegurado', detalhe: turma ? `turma ${turma}` : '' };
    if (cat === 'simulada') return { ...base, simbolo: '◇', estado: 'simulado', detalhe: turma ? `turma ${turma} · nada gravado` : 'nada gravado' };
    if (cat === 'incerta') return { ...base, simbolo: '⚠', estado: 'incerto', detalhe: r.gravacoesSemConfirmacao > 0 ? `gravações sem confirmação: ${r.gravacoesSemConfirmacao}` : limpo(r.motivo) || 'sem confirmação' };
    if (cat === 'falhada') return { ...base, simbolo: '✗', estado: 'falhado', detalhe: limpo(r.motivo) || 'sem motivo registado' };
    const faltam = Array.isArray(r.faltam) ? r.faltam.map(f => limpo(f)).join(', ') : '';
    return { ...base, simbolo: '○', estado: 'em mira', detalhe: cat === 'parcial' ? `parcial · faltam ${faltam || 'tipos por indicar'}` : limpo(r.motivo) || 'por inscrever' };
}

/** O veredicto sobre os alvos (a inscrever ou terminado). Falhado ganha a incerto; simulada nunca é «inscrita»; misturar corridas não é «concluído». */
function veredictoDosAlvos(alvos, { modo, terminado, alvosErro }) {
    const n = cat => alvos.filter(a => a.cat === cat).length;
    const total = alvos.length;
    const feitos = n('confirmada') + n('simulada');
    const textoModo = modo === 'simulacao' ? 'Simulação: nada será gravado no site.' : 'Gravação real: o bot está a inscrever no site.';
    if (alvosErro) return { selo: { tom: 'aviso', texto: 'ATENÇÃO' }, titulo: 'Estado das UCs ilegível', subtitulo: 'Não foi possível ler o estado.json; confirma à mão na lista do InforEstudante.' };
    if (!total) return { selo: { tom: 'dados', texto: 'ENCERRADO' }, titulo: 'Agendador terminado', subtitulo: 'Sem alvos no estado.json: confirma no InforEstudante o que ficou inscrito.' };
    const falhados = alvos.filter(a => a.cat === 'falhada');
    if (falhados.length) {
        const incertos = n('incerta');
        const titulo = `${plural(falhados.length, 'alvo falhado', 'alvos falhados')}${incertos ? ` e ${plural(incertos, 'incerto', 'incertos')}` : ''}`;
        return { selo: { tom: 'vermelho', texto: 'FALHA' }, titulo, subtitulo: `${falhados[0].nome}: ${falhados[0].detalhe}${terminado ? '' : ' · o sniper continua com os outros alvos'}` };
    }
    if (n('incerta')) return { selo: { tom: 'aviso', texto: 'ATENÇÃO' }, titulo: plural(n('incerta'), 'alvo incerto', 'alvos incertos'), subtitulo: terminado ? 'Confirma à mão na lista do InforEstudante antes de gravar de novo.' : 'Incerto não é falhado: o bot confere a lista antes de gravar de novo.' };
    if (feitos < total) {
        return terminado
            ? { selo: { tom: 'aviso', texto: 'INCOMPLETO' }, titulo: `${feitos} de ${total} ${n('simulada') ? 'simuladas' : 'inscritas'}`, subtitulo: 'Ficaram alvos por inscrever: vê o registo.' }
            : { selo: { tom: 'dados', texto: 'A INSCREVER' }, titulo: `A inscrever · ${feitos}/${total}`, subtitulo: textoModo };
    }
    if (n('simulada') === total) return { selo: { tom: 'dados', texto: 'SIMULADO' }, titulo: `${total} de ${total} simuladas · nada gravado`, subtitulo: 'Nenhuma inscrição foi feita no site.' };
    if (n('confirmada') === total) return { selo: { tom: 'sucesso', texto: 'CONCLUÍDO' }, titulo: `${total} de ${total} inscritas`, subtitulo: 'Todas as inscrições estão confirmadas na lista do site.' };
    return { selo: { tom: 'aviso', texto: 'ATENÇÃO' }, titulo: 'Estado de corridas misturadas', subtitulo: `${n('confirmada')} confirmadas e ${n('simulada')} simuladas no estado.json.` };
}

/** O veredicto antes da hora H, a partir das verificações que o núcleo escreveu (as que não escreve ficam `ok: null`). */
function veredictoDaEspera(prontidao, { modo, arranque }) {
    const falhadas = prontidao.filter(p => p.ok === false).map(p => p.nome);
    const semDados = prontidao.filter(p => p.ok === null).map(p => p.nome);
    if (falhadas.length) return { selo: { tom: 'vermelho', texto: 'NÃO PRONTO' }, titulo: `${falhadas.length === 1 ? 'Uma verificação falhou' : `${falhadas.length} verificações falharam`}: ${falhadas.join(', ')}`, subtitulo: 'Corrige antes da hora H.' };
    if (arranque && !prontidao.length) return { selo: { tom: 'dados', texto: 'A ARRANCAR' }, titulo: 'A arrancar', subtitulo: 'A verificar o computador, a rede e o relógio.' };
    if (semDados.length) return { selo: { tom: 'dados', texto: 'A AGUARDAR' }, titulo: 'A aguardar a hora H', subtitulo: `Verificações lidas: ${prontidao.length - semDados.length} de ${prontidao.length}. Sem dados de: ${semDados.join(', ')}.` };
    return { selo: { tom: 'sucesso', texto: 'EM POSIÇÃO' }, titulo: 'Pronto para a hora H', subtitulo: modo === 'simulacao' ? 'Simulação: nada será gravado no site.' : 'Gravação real: o bot vai inscrever no site à abertura.' };
}

function linhaDoRegisto(linha, fuso) {
    const m = /^(\d{4}-\d{2}-\d{2}T\S+)\s+(.*)$/.exec(linha);
    const data = m ? new Date(m[1]) : null;
    return data && !Number.isNaN(data.getTime()) ? { hora: hms(data, fuso), texto: limpo(m[2], 300) } : { hora: '--:--:--', texto: limpo(linha, 300) };
}

const ARRANQUE_DA_CORRIDA = /^\S+\s+Lock do agendador adquirido\. PID (\d+)\.$/;
const SEM_CORRIDA = Object.freeze([Object.freeze({ hora: '--:--:--', texto: 'sem corrida em curso' })]);

/** R472 (decisão 2 da R471): um log escrito há menos disto conta como agendador vivo (à espera, ele escreve de 30 em 30 segundos). */
export const REGISTO_VIVO_MS = 2 * 60_000;

/** R472: a hora da última linha do log com data, se for de há menos de `REGISTO_VIVO_MS` (uma data no futuro não conta). */
function registoVivo(linhas, agora) {
    for (let i = linhas.length - 1; i >= 0; i--) {
        const m = /^(\d{4}-\d{2}-\d{2}T\S+)\s/.exec(linhas[i]);
        if (!m) continue;
        const idade = agora.getTime() - new Date(m[1]).getTime();
        return Number.isFinite(idade) && idade >= 0 && idade < REGISTO_VIVO_MS;
    }
    return false;
}

/**
 * R225 (U9, D238): as linhas da corrida em curso, a partir da última «Lock do agendador adquirido. PID n.» com o PID do agendador. Se essa linha já não está
 * na cauda lida (corrida longa), ficam as linhas que lá estão: um agendador vivo escreve sem parar. Não lê nem apaga o ficheiro: só escolhe o que mostrar.
 */
function daCorridaEmCurso(linhas, pid) {
    let inicio = -1;
    linhas.forEach((l, i) => { const m = ARRANQUE_DA_CORRIDA.exec(l); if (m && (pid === null || Number(m[1]) === pid)) inicio = i; });
    return inicio >= 0 ? linhas.slice(inicio) : linhas;
}

/** Quantas linhas do registo se guardam: mais do que as de qualquer janela (R597, D543). */
const LINHAS_DO_REGISTO = 200;
/** R594 (D532): o registo da corrida em curso a partir das linhas que o leitor do `agendador.log` já trouxe, quatro vezes por segundo. @param {string[]} linhas @param {string} [fuso] */
export const registoAoVivo = (linhas, fuso) => daCorridaEmCurso(linhas, null).slice(-LINHAS_DO_REGISTO).map(l => linhaDoRegisto(l.slice(0, 400), fuso));

/**
 * O estado do ecrã a partir do que o núcleo escreveu (o `agendador` é o JSON lido, ainda por validar). Função pura: o relógio, o fuso e o teste do PID entram por parâmetro.
 * `agendadorVivo`: o lock lido pelo núcleo (`agendadorAtivo`); só conta quando não há estado legível (R472).
 * `versaoInstalada`: o `APP_VERSION` no disco; se o agendador arrancou com outra e ainda espera pela hora H, o ecrã avisa (R475).
 * `horaHDoConfig`: a hora H escrita no `config.json`; só conta sem estado legível, e só se ainda não passou (R477).
 * @param {{ agendador: any, alvos?: { r: any }[], registo?: string[], agora: Date, fuso?: string, pidVivo?: (pid: number, desde?: Date | null) => boolean | null, alvosErro?: boolean, erro?: string, agendadorVivo?: { ativo: boolean, pid?: number } | null, versaoInstalada?: string | null, horaHDoConfig?: Date | null }} p
 */
export function estadoReal({ agendador: bruto, alvos = [], registo = [], agora, fuso, pidVivo = pidVivoDoAgendador, alvosErro = false, erro, agendadorVivo = null, versaoInstalada = null, horaHDoConfig = null }) {
    const comum = { agora: hms(agora, fuso), hora: hm(agora, fuso) };
    const { agendador, erro: erroDoFicheiro } = bruto ? validarAgendador(bruto) : { agendador: null, erro };
    if (!agendador || !agendador.fase) {
        erro = erroDoFicheiro ?? (bruto ? 'agendador.estado.json sem fase' : erro);
        // R477 (D399, item 3): sem estado, a hora H do config.json (se ainda não passou), para o ecrã não dizer «sem hora H» com ela escrita.
        const faltaConfig = horaHDoConfig ? horaHDoConfig.getTime() - agora.getTime() : NaN;
        const doConfig = faltaConfig > 0 ? /** @type {Date} */ (horaHDoConfig) : null;
        const horaDoConfig = doConfig ? {
            horaH: hm(doConfig, fuso), diaH: diaCompleto(doConfig, fuso) === diaCompleto(agora, fuso) ? 'hoje' : diaDaHoraH(doConfig, agora, fuso), extenso: porExtenso(agora, doConfig, fuso), contador: `T-${contagem(faltaConfig)}`
        } : { diaH: 'hoje' };
        // R472 (decisão 2 da R471): sem estado mas com um agendador vivo (lock com PID a correr, ou o log escrito há pouco), o ecrã não pode dizer
        // «sem corrida em curso» com a CONSOLA a mostrar as linhas dele: é um agendador de uma versão que não escreve o estado.
        const pid = agendadorVivo?.ativo ? agendadorVivo.pid : undefined;
        if (agendadorVivo?.ativo || registoVivo(registo, agora)) {
            const quem = pid ? `Um agendador (PID ${pid}) está a correr` : 'O agendador.log está a ser escrito';
            return {
                ...SEM_DADOS, ...comum, botACorrer: true, ...horaDoConfig, selo: { tom: 'aviso', texto: 'SEM ESTADO' }, titulo: 'Há um agendador a correr sem estado',
                subtitulo: `${quem}, mas não há estado: é de uma versão antiga. Para-o e arranca-o de novo.`,
                situacao: ['Agendador sem estado', 'versão antiga: para-o e arranca-o de novo'],
                registo: daCorridaEmCurso(registo, pid ?? null).map(l => linhaDoRegisto(l, fuso))
            };
        }
        const subtitulo = erro ? `${erro}; nada a mostrar.` : doConfig ? `A hora H do config.json é ${horaDoConfig.diaH === 'hoje' ? 'hoje' : horaDoConfig.diaH} às ${horaDoConfig.horaH}, mas o agendador ainda não escreveu o estado.` : SEM_DADOS.subtitulo;
        return { ...SEM_DADOS, ...comum, botACorrer: false, ...horaDoConfig, subtitulo, ...(doConfig ? { situacao: [SEM_DADOS.situacao[0], 'hora H lida do config.json'] } : {}), registo: SEM_CORRIDA }; // sem `agendador.estado.json` legível não há corrida em curso que mostrar (D238)
    }
    const { fase, modo, horaH } = agendador;
    // R571 (D505): o estado.json só tem as cadeiras em que o inscrever já mexeu. As outras desta corrida também contam: com uma inscrita e quatro por fazer não está «concluído».
    const comRegisto = new Set(alvos.map(a => limpo(a.r.uc)));
    const lista = [...alvos, ...agendador.cadeiras.filter(uc => !comRegisto.has(uc)).map(uc => ({ r: { uc } }))].map(alvoDe).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    const falta = horaH ? horaH.getTime() - agora.getTime() : null;
    const morto = ATIVAS.includes(fase) && pidVivo(agendador.pid, agendador.atualizadoEm) === false;
    const parado = fase === 'parado' || morto;
    const terminado = fase === 'terminado' && !parado;
    const lidas = new Map(agendador.prontidao.map(p => [p.nome, p.ok]));
    const aVerificar = new Set(fase === 'pontos' && !parado ? agendador.aVerificar : []); // R583 (D518): as que estão a correr agora
    const prontidao = lidas.size ? VERIFICACOES.map(nome => ({ nome, ok: lidas.has(nome) ? lidas.get(nome) : null, ...(aVerificar.has(nome) ? { aVerificar: true } : {}) })) : [];
    const pontos = (agendador.pontos.length ? agendador.pontos : PONTOS.map(([nome]) => ({ nome, feito: false }))).map(p => {
        const antes = PONTOS.find(([nome]) => nome === p.nome)?.[1];
        return { nome: p.nome.padEnd(4), hora: horaH && antes !== undefined ? hms(new Date(horaH.getTime() - antes), fuso) : '--:--:--', feito: p.feito };
    });
    const seguinte = (agendador.pontos.length ? agendador.pontos : PONTOS.map(([nome]) => ({ nome, feito: false }))).find(p => !p.feito); // R571: antes do primeiro ponto o agendador ainda não os escreveu, mas estão por fazer
    const ponto = seguinte && PONTOS.find(([nome]) => nome === seguinte.nome);
    let veredicto;
    let situacao = ['A aguardar a abertura', ponto && horaH ? `próximo ponto: ${seguinte.nome} ${quandoE(new Date(horaH.getTime() - ponto[1]), agora, fuso)}` : 'sem mais pontos de controlo'];
    if (parado) {
        const causa = morto ? 'O processo do agendador já não existe.' : 'O agendador parou.';
        veredicto = { selo: { tom: 'vermelho', texto: 'PARADO' }, titulo: 'Agendador parado', subtitulo: agendador.motivo || `${causa} ${falta !== null && falta > 0 ? 'Ninguém vai inscrever à hora H; volta a arrancá-lo.' : 'Vê o registo.'}` };
        situacao = ['Processo parado', 'sem próxima ronda'];
    } else if (terminado) {
        veredicto = veredictoDosAlvos(lista, { modo, terminado: true, alvosErro });
        situacao = ['Processo parado', 'sem próxima ronda'];
    } else if (fase === 'caca') {
        const porInscrever = lista.filter(a => a.cat !== 'confirmada').length;
        veredicto = { selo: { tom: 'dados', texto: 'À PROCURA' }, titulo: 'À procura de vaga', subtitulo: `${porInscrever ? `${plural(porInscrever, 'UC ficou', 'UCs ficaram')} por inscrever. ` : ''}O sniper vê as páginas de minuto a minuto e avisa-te.` };
        situacao = ['À procura de vaga', 'com aviso quando abrir'];
    } else if (fase === 'inscrever') {
        veredicto = veredictoDosAlvos(lista, { modo, terminado: false, alvosErro });
        if (!lista.length && !alvosErro) veredicto = { selo: { tom: 'dados', texto: 'A INSCREVER' }, titulo: 'A inscrever', subtitulo: modo === 'simulacao' ? 'Simulação: nada será gravado no site.' : 'Gravação real: o bot está a inscrever no site.' };
        situacao = ['A inscrever', ''];
        if (falta !== null && falta > 0 && veredicto.selo.texto === 'A INSCREVER' && !lista.some(a => a.cat === 'confirmada' || a.cat === 'simulada')) { // R571: no aquecimento ainda não se inscreve nada
            veredicto = { ...veredicto, selo: { tom: 'sucesso', texto: 'EM POSIÇÃO' }, titulo: 'Sessão aberta, à espera da abertura' };
            situacao = ['A aguardar a abertura', 'sessão aberta'];
        }
    } else {
        veredicto = veredictoDaEspera(prontidao, { modo, arranque: fase === 'arranque' });
        if (fase === 'arranque') situacao = ['A arrancar', 'a verificar o computador, a rede e o relógio'];
        else if (agendador.pontoAtual && agendador.pontos.some(p => p.nome === agendador.pontoAtual && !p.feito)) situacao[0] = `A verificar o ponto ${agendador.pontoAtual}`;
        // R475 (D399): à hora H o agendador lança o código do disco; se este já é de outra versão, as duas misturam-se. Só avisa.
        if (agendador.versaoApp && versaoInstalada && agendador.versaoApp !== versaoInstalada && veredicto.selo.tom !== 'vermelho') {
            veredicto = { selo: { tom: 'aviso', texto: 'VERSÃO ANTIGA' }, titulo: 'O agendador corre uma versão antiga', subtitulo: `Arrancou com a ${agendador.versaoApp}, mas a instalada é a ${limpo(versaoInstalada)}. Para-o e arranca-o de novo antes da hora H.` };
            situacao = ['Versão antiga', 'para-o e arranca-o de novo'];
        }
    }
    const fim = agendador.atualizadoEm;
    const linhasDoRegisto = (parado || terminado ? SEM_CORRIDA : daCorridaEmCurso(registo, agendador.pid).map(l => linhaDoRegisto(l, fuso))); // D238: só a corrida em curso
    const encerrado = (parado || terminado) && !(parado && falta !== null && falta > 0);
    const contador = encerrado && fim ? `encerrado ${diaCompleto(fim, fuso) === diaCompleto(agora, fuso) ? '' : `${diaMes(fim, fuso)} `}${hm(fim, fuso)}`
        : falta === null ? '' : falta > 0 ? `T-${contagem(falta)}` : `H+${contagem(-falta)}`;
    const atencao = lista.findIndex(a => a.cat === 'falhada' || a.cat === 'incerta');
    return {
        ...comum, id: 'real', botACorrer: ATIVAS.includes(fase) && !parado, modo, horaH: horaH ? hm(horaH, fuso) : '--:--', diaH: horaH && diaCompleto(horaH, fuso) !== diaCompleto(agora, fuso) ? diaDaHoraH(horaH, agora, fuso) : 'hoje', extenso: falta !== null && falta > 0 ? porExtenso(agora, horaH, fuso) : '',
        janela: fase === 'inscrever' || (ATIVAS.includes(fase) && !parado && falta !== null && falta > 0 && falta <= JANELA_MS),
        selecionado: lista.length ? Math.max(0, atencao) : null, prontidao, ...veredicto, contador,
        contagem: lista.length ? `${lista.filter(a => a.cat === 'confirmada' || a.cat === 'simulada').length}/${lista.length}` : '',
        pontos, alvos: lista.map(({ cat, ...alvo }) => alvo), situacao,
        registo: linhasDoRegisto
    };
}

/**
 * Lê os três ficheiros e devolve o estado do ecrã. Nunca lança: um ficheiro que falta ou não se lê vira «sem dados» ou «ilegível», nunca um ecrã bonito.
 * `caminhoLock`: o lock do agendador (por omissão o do núcleo: `AGENDADOR_LOCK_PATH` ou `./agendador.lock`); só se lê, e só quando não há estado (R472).
 * `versaoInstalada`: por omissão o `APP_VERSION` do `version.mjs` do projeto, lido do disco (R475).
 * `caminhoConfig`: o `config.json` (por omissão o da pasta onde a CLI corre, como o registo); só se lê sem estado, e só o dia e a hora (R477, D173).
 * @param {{ caminhoAgendador?: string, caminhoEstado?: string, caminhoRegisto?: string, caminhoLock?: string, agora?: Date, fuso?: string, pidVivo?: (pid: number, desde?: Date | null) => boolean | null, env?: Record<string, string | undefined>, versaoInstalada?: string | null, caminhoConfig?: string }} [opcoes]
 */
export function lerDadosReais({ caminhoAgendador, caminhoEstado, caminhoRegisto = 'agendador.log', caminhoLock, agora = new Date(), fuso, pidVivo, env = process.env, versaoInstalada = lerVersaoNoDisco(), caminhoConfig = 'config.json' } = {}) {
    try {
        const lido = lerAgendador(caminhoAgendador ?? caminhoEstadoAgendador(env));
        const registo = ultimasLinhas(lerFim(caminhoRegisto), LINHAS_DO_REGISTO, 400);
        if (!lido.bruto) {
            let agendadorVivo = null;
            try { agendadorVivo = agendadorAtivo(caminhoLock); } catch { /* um lock que não se lê não diz nada */ }
            const alvo = lerAlvo(caminhoConfig);
            return estadoReal({ agendador: null, registo, agora, fuso, erro: lido.erro, agendadorVivo, horaHDoConfig: alvo ? instanteDoAlvo(alvo) : null });
        }
        let alvos = [];
        let alvosErro = false;
        try { alvos = Object.values(carregarEstado(caminhoEstado).ucs).map(r => ({ r })); } catch { alvosErro = true; }
        return estadoReal({ agendador: lido.bruto, alvos, registo, agora, fuso, pidVivo, alvosErro, versaoInstalada });
    } catch (err) {
        return estadoReal({ agendador: null, agora, fuso, erro: 'erro a ler o estado' });
    }
}

/** Os textos do painel vêm do site e dos ficheiros: sem escapes nem caracteres de controlo, para nunca mexerem no terminal. @param {() => any} ler */
export function limparPainel(ler) {
    const limpar = v => (typeof v === 'string' ? v.replace(CONTROLO, ' ') : Array.isArray(v) ? v.map(limpar)
        : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [limpar(k), limpar(x)])) : v);
    const { fundo } = /** @type {any} */ (ler);
    return Object.assign(() => limpar(ler()), fundo ? { fundo: () => limpar(fundo()) } : {}); // R594: os textos do fundo vêm do mesmo sítio
}
