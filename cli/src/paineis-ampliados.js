// R594 (D534): o que cada painel mostra quando ocupa o ecrã todo: não o mesmo em grande, mas tudo o que se sabe do assunto. O ecrã principal não paga por isto: os dados a mais (`painel.fundo`)
// só se leem com um painel ampliado. R595 (D538): dentro de um painel cada dado diz-se uma vez só; o que o gráfico, o horário ou o título já mostram não volta a aparecer numa tabela. A disposição está em `ampliados.js` e as contas em `dados-dos-ampliados.js`.
import { createElement as h, useEffect } from 'react';
import { Box } from 'ink';
import { ASPETO as T, misturar } from './aspeto.js';
import { Medidor, Painel, celulas, pintar, quebrarEmLinhas } from './pecas.js';
import { bocadosDoPar, caber, comprimento, horaDe, linha, t } from './escrita.js';
import { PARA_DUAS, PARA_TRES, desenharConteudo, paragrafo, tabela } from './ampliados.js';
import { DIAS, agoraDe, alteracoesDasVagas, dataHora, diasDaSemana, distribuicao, emHoras, emPlural, minutos, emTempo, evolucaoDe, leiturasDasVagas, mudancasDeSala, nomeDoDia, percentil, porIntervalo, quando, temposLivres, turmasDaCadeira, vagasDaquiA, verificacoesDoRegisto, atividadeDoRegisto } from './dados-dos-ampliados.js';
import { HoraH, Ligacao, NOMES_DOS_PAINEIS, Semana, alturaDaContagem, corDaFrase, horasDaSemana, linhaDoControlo, pintada } from './paineis.js';
import { Sequencia, alturaDaPrevisao, emSegundos, factosDe } from './painel-previsao.js';
import { ETAPAS_PREVISTAS, previsaoDe } from './previsao.js';
import { aMeio } from './animacoes.js';
import { horarioQueCabe } from './grelha.js';
import { POUCAS_VAGAS, chaveDasVagas, escalaDasVagas, horarioCurto, passoFeito, turmasDe } from './dados-dos-paineis.js';
import { coresDasCadeiras, desdeAHoraH, temposDaCorrida } from './paineis-de-voo.js';
import { corDaResposta } from './curva.js';
import { COMANDOS, GRUPOS } from './paleta.js';
import { ENTRE_PLACAS, barraAlta, dentroDaPlaca, largurasDasPlacas, nasPontas, numeroGrande, placas } from './planos.js';

/** Um facto: o nome à esquerda e o valor à direita ou, sem lugar para os dois, o valor inteiro por baixo. */
const facto = (chave, l, nome, valor, cor = T.texto) => (comprimento(nome) + 2 + comprimento(valor) <= l ? [linha(chave, ...bocadosDoPar(l, nome, valor, cor))] : [linha(chave, t(caber(nome, l), T.secundario)), ...paragrafo(`${chave}v`, valor, l, cor, 2)]);
/** Factos seguidos num bloco só; os que não se sabem não entram. */
const factos = (chave, l, lista) => lista.filter(Boolean).filter(([, valor]) => valor !== null && valor !== undefined && valor !== '').flatMap(([nome, valor, cor], k) => facto(`${chave}${k}`, l, nome, String(valor), cor));
const semDados = (chave, texto = 'sem dados') => l => paragrafo(chave, texto, l);
/** As linhas de um dos painéis do ecrã principal, para as pôr dentro de uma secção. */
const doPainel = (painel, dados, largura, altura) => [painel({ ...dados, largura: largura + 4, altura: altura + 2 }).props.children].flat(Infinity).filter(Boolean);
const doAlvo = estado => { const cor = coresDasCadeiras(estado); return a => cor(a.cadeira?.sigla); };
const siglaDe = (estado, nome) => estado.alvos.find(a => a.nome === nome)?.cadeira?.sigla ?? nome;
const corDasVagas = (n, outra = T.texto) => (Number.isFinite(n) && n <= POUCAS_VAGAS ? T.aviso : outra);
/** R596 (D539): junta a um conteúdo o plano para janelas largas, feito com as mesmas secções. @param {any} conteudo @param {(colunas: any[][]) => any} plano */
const comPlano = (conteudo, plano) => ({ ...conteudo, plano: plano(conteudo.colunas) });
const escritaDosDocentes = docentes => docentes.join(', ');

// ── 1 · Hora H ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const VERIFICA = { 'T-60': 'Computador, rede e relógio, sessão, horários e página de inscrição.', 'T-10': 'Computador, rede e relógio, sessão, horários e página de inscrição.', 'T-2': 'Computador, rede e relógio.' };
const ANTES_DE_H = { 'T-60': 60, 'T-10': 10, 'T-2': 2 };
function daHoraH({ estado }, largura) {
    const { agendador, aberturas = [], cadeiras = [], leitura } = estado.painel ?? {}, agora = agoraDe(estado), horaH = Date.parse(agendador?.horaH ?? aberturas[0]?.em ?? ''), temH = Number.isFinite(horaH), corDe = doAlvo(estado);
    const prev = previsaoDe(estado), nesta = prev.linhas, prontaEm = x => (prev.completa ? x.ate ?? x.previsto?.ate ?? null : null), outras = aberturas.filter(a => Date.parse(a.em) !== horaH), daH = aberturas.find(a => Date.parse(a.em) === horaH);
    /** @type {[number, string, string, boolean?][]} */
    const marcos = [
        [Date.parse(agendador?.iniciadoEm ?? ''), 'Agendador iniciado', ''], [Date.parse(leitura?.em ?? ''), 'Leitura dos horários e vagas', ''],
        ...(temH ? estado.pontos.map(p => p.nome.trim()).filter(n => ANTES_DE_H[n]).map(n => /** @type {[number, string, string]} */ ([horaH - ANTES_DE_H[n] * 60_000, `Ponto de controlo ${n}`, VERIFICA[n]])) : []),
        [horaH, 'Abertura das inscrições', daH?.cadeiras ? daH.cadeiras.join(', ') : '', true], ...outras.map(a => /** @type {[number, string, string, boolean]} */ ([Date.parse(a.em), 'Abertura das inscrições', a.cadeiras ? a.cadeiras.join(', ') : '', true]))
    ].filter(([em]) => Number.isFinite(em)).sort((a, b) => a[0] - b[0]);
    const diferente = cadeiras.some(c => Number.isFinite(Date.parse(c.abertura ?? '')) && Date.parse(c.abertura) !== horaH), comPrazo = cadeiras.filter(c => c.fimInscricoes || c.regime || diferente), doQuando = doMaior(marcos.map(([em]) => em), agora);
    const linhaDoTempo = comPormenor => l => ({ titulo: 'Linha do tempo', blocos: marcos.length ? marcos.map(([em, nome, pormenor, forte], k) => {
                const mais = comPormenor || forte ? pormenor : '', passou = em <= agora, ponto = t(passou ? '● ' : '○ ', passou ? T.marca : T.secundario), data = dataHora(em, agora).padEnd(13), falta = quando(em, agora).padStart(doQuando), cor = forte ? T.marca : T.texto, inteira = 2 + 13 + comprimento(nome) + 2 + doQuando <= l;
                return [...(inteira ? [linha(`m${k}`, ponto, t(data, T.secundario), t(caber(nome, l - 15 - doQuando), cor, { bold: Boolean(forte) }), t(falta, T.secundario))] : [linha(`m${k}`, ponto, ...bocadosDoPar(l - 2, data.trimEnd(), falta.trimStart(), T.secundario, T.secundario)), ...paragrafo(`mn${k}`, nome, l, cor, 2)]), ...(mais ? paragrafo(`mv${k}`, mais, l, T.secundario, inteira ? 15 : 2) : [])];
            }) : [semDados('m', 'nenhuma abertura marcada')(l)] });
    return comPlano({
        topo: l => ({ minimo: 10, ideal: Math.max(10, Math.min(28, alturaDaContagem(l + 4) - 2)), desenhar: a => doPainel(HoraH, { estado, semLista: true }, l, a) }), pesos: [1.15, 1.15, 0.9],
        colunas: [
            [linhaDoTempo(true)],
            [l => ({ titulo: 'Ordem de inscrição', nota: nesta.length ? emPlural(nesta.length, 'cadeira', 'cadeiras') : '', blocos: nesta.length ? [tabela(l, [['', nesta.map((_, k) => `${k + 1}.ª`), { cor: T.secundario, sai: 3 }], ['cadeira', nesta.map(x => x.alvo.cadeira.sigla), { cor: nesta.map(x => corDe(x.alvo)), forte: true }], ['nome', nesta.map(x => x.alvo.nome), { sai: 2 }], ['turma', nesta.map(x => turmasDe(x.alvo.cadeira))], ['vagas', nesta.map(x => (x.alvo.cadeira.escolhas ?? []).map(e => (Number.isFinite(e.vagas) ? e.vagas : '–')).join(' + ')), { direita: true, sai: 1 }], ['pronta', nesta.map(x => (prontaEm(x) === null ? null : `H + ${emSegundos(prontaEm(x))}`)), { direita: true }]], { chave: 'n' })] : [semDados('n', estado.alvos.length ? 'todas as cadeiras estão inscritas' : 'sem cadeiras')(l)] }),
            ...(comPrazo.length ? [l => ({ titulo: 'Prazos', blocos: [tabela(l, [['cadeira', comPrazo.map(c => c.sigla), { cor: comPrazo.map(c => coresDasCadeiras(estado)(c.sigla)), forte: true }], ...(diferente ? [['abre', comPrazo.map(c => (c.abertura ? dataHora(c.abertura, agora) : null))]] : []), ['fim das inscrições', comPrazo.map(c => (c.fimInscricoes ? dataHora(c.fimInscricoes, agora) : null))], ['regime', comPrazo.map(c => c.regime), { sai: 1, cor: T.secundario }]], { chave: 'f' })] })] : [])],
            [l => ({ titulo: 'Relógio', blocos: [factos('r', l, [['Diferença para o site', Number.isFinite(agendador?.desvioRelogioMs) ? `${agendador.desvioRelogioMs > 0 ? '+' : ''}${Math.round(agendador.desvioRelogioMs)} ms` : 'sem dados', Math.abs(agendador?.desvioRelogioMs ?? 0) >= 1000 ? T.vermelho : T.texto],
                ['Margem da medida', Number.isFinite(agendador?.incertezaRelogioMs) ? `±${Math.round(agendador.incertezaRelogioMs)} ms` : null], ['Fuso horário', Intl.DateTimeFormat().resolvedOptions().timeZone]])] }),
            l => ({ titulo: 'Se uma verificação falhar', blocos: [paragrafo('repete', 'Repete-se até ao ponto de controlo seguinte e segue um aviso. À hora H a inscrição avança sempre.', l)] })]
        ]
    }, ([, [ordem, ...prazos], [relogio, falha]]) => ({
        topo: () => ({ minimo: 20, desenhar: a => doPainel(HoraH, { estado, semLista: true }, largura, a) }), pesos: [1.6, 1.25, 0.95, 0.9],
        colunas: [[linhaDoTempo(false)], [ordem, ...prazos], [l => ({ titulo: 'O que cada ponto verifica', blocos: [estado.pontos.map(p => p.nome.trim()).filter(n => VERIFICA[n]).length ? [['T-60', 'T-60 e T-10'], ['T-2', 'T-2']].flatMap(([n, nome]) => [linha(`vn${n}`, t(nome)), ...paragrafo(`vt${n}`, VERIFICA[n], l, T.secundario, 2)]) : semDados('vp')(l)] })], [relogio, falha]]
    }));
}

// ── 2 · Prontidão ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const CONFIRMA = {
    Computador: ['O computador está ligado à corrente, não adormece e tem espaço em disco.', 'Ligar o computador à corrente e deixá-lo aberto até à hora H.'],
    'Rede e relógio': ['Há ligação ao site, e a diferença entre os relógios está medida.', 'Verificar a ligação à internet e a hora automática nas definições do sistema.'],
    'Sessão': ['As credenciais são aceites e a sessão abre no InforEstudante.', 'Rever as credenciais nas Configurações (tecla c).'],
    'Horários': ['As turmas escolhidas existem e os horários não se sobrepõem.', 'Rever as turmas nas Configurações ou pedir uma proposta nova (tecla i).'],
    'Página': ['A página de inscrição tem o formato esperado.', 'Aguardar a verificação seguinte; se continuar a falhar, instalar a versão mais recente.'],
    'Monitor e avisos': ['Os avisos chegam aos canais configurados.', 'Rever os avisos nas Configurações (tecla c).']
};
const CANAIS = { ntfy: 'telemóvel', mac: 'Mac', email: 'email' };
/** De que verificação faz parte cada medida: as que não têm nome próprio são do computador (sistema, corrente, disco, suspensão). */
const verificacaoDe = nome => (CONFIRMA[nome] ? nome : ['Rede', 'Relógio'].includes(nome) ? 'Rede e relógio' : 'Computador');
const emGB = bytes => `${Math.round(bytes / 2 ** 30)} GB`;
function daProntidao({ estado }) {
    const { agendador, leitura, verificacaoDiaria: diaria, medidas = {}, fundo } = estado.painel ?? {}, agora = agoraDe(estado), lidas = agendador?.verificacoes ?? [], pc = fundo?.computador, certas = estado.prontidao.filter(p => p.ok).length, escolhas = estado.alvos.flatMap(a => a.cadeira?.escolhas ?? []), semPlanoB = estado.alvos.filter(a => a.cadeira && !(a.cadeira.escolhas ?? []).some(e => e.alternativas.length)).map(a => a.cadeira.sigla);
    const medida = (nome, m, texto, boa = true) => (m ? [nome, [texto, m.medidoEm ? quando(Date.parse(m.medidoEm), agora) : ''].filter(Boolean).join(', '), boa ? T.texto : T.aviso] : null);
    const guardadas = [medida('Sessão', medidas.sessao, medidas.sessao?.valida ? 'válida' : 'expirada', medidas.sessao?.valida), medida('Planos B', medidas.cadeias, medidas.cadeias?.seguro ? 'sem sobreposições' : 'com sobreposições', medidas.cadeias?.seguro), medida('Proposta e configuração', medidas.proposta, medidas.proposta?.bate ? 'iguais' : 'diferentes', medidas.proposta?.bate),
        ...(medidas.alertas?.canais ?? []).map(c => [`Aviso por ${CANAIS[c.canal] ?? c.canal}`, c.ok ? 'entregue' : 'sem entrega', c.ok ? T.texto : T.aviso])].filter(Boolean);
    return comPlano({
        nota: estado.prontidao.length ? `${certas} de ${estado.prontidao.length} certas` : '', tom: estado.prontidao.some(p => p.ok === false) ? T.vermelho : undefined, pesos: [1.5, 1, 1],
        colunas: [
            [l => ({ titulo: 'Verificações', blocos: estado.prontidao.length ? estado.prontidao.map(p => {
                const suas = lidas.filter(v => verificacaoDe(v.nome) === p.nome), comDetalhe = suas.filter(v => v.detalhe), hora = suas.map(v => horaDe(v.em)).filter(Boolean).sort().at(-1), nome = Math.max(0, ...comDetalhe.map(v => comprimento(v.nome))) + 2;
                const [sinal, cor, resultado] = p.luz ? ['●', T[p.luz], ''] : p.aVerificar ? [estado.animacao?.roda ?? '◌', T.texto, 'a verificar'] : p.ok === null ? ['·', T.secundario, 'sem dados'] : p.ok ? ['✓', T.sucesso, hora ? `às ${hora}` : ''] : ['✗', T.vermelho, hora ? `falhou às ${hora}` : 'falhou'], [confirma, fazer] = CONFIRMA[p.nome] ?? ['', ''];
                return [linha(p.nome, t(`${sinal} `, cor), ...bocadosDoPar(l - 2, p.nome, resultado, p.ok === false ? T.vermelho : T.secundario, T.texto)), ...(confirma && !comDetalhe.length ? paragrafo(`c${p.nome}`, confirma, l, T.secundario, 2) : []),
                    ...comDetalhe.flatMap(v => (2 + nome + 20 <= l ? quebrarEmLinhas(v.detalhe, l - 2 - nome).map((x, k) => linha(`d${v.nome}${k}`, '  ', t(caber(k ? '' : v.nome, nome), v.ok ? T.texto : T.vermelho), t(x, v.ok ? T.secundario : T.vermelho))) : paragrafo(`d${v.nome}`, `${v.nome}: ${v.detalhe}`, l, v.ok ? T.secundario : T.vermelho, 2))),
                    ...(p.ok === false && fazer ? paragrafo(`f${p.nome}`, `A fazer: ${fazer}`, l, T.aviso, 2) : [])];
            }) : [semDados('p')(l)] })],
            [l => ({ titulo: 'Dados do site', blocos: [leitura ? factos('u', l, [['Última leitura', quando(Date.parse(leitura.em), agora)], ['Cadeiras lidas', leitura.cadeiras], ['Turmas lidas', leitura.turmas]]) : semDados('u', 'ainda sem leitura')(l)] }),
            l => ({ titulo: 'Configuração', blocos: [factos('cf', l, [['Situação', { ok: 'válida', invalida: 'inválida' }[estado.painel?.configuracao] ?? null], ['Cadeiras a inscrever', estado.alvos.length], ['Turmas de plano B', escolhas.reduce((n, e) => n + e.alternativas.length, 0)], ['Sem plano B', semPlanoB.join(', ') || 'nenhuma', semPlanoB.length ? T.aviso : T.texto]])] }),
            l => ({ titulo: 'Ensaio geral', blocos: [guardadas.length ? factos('g', l, guardadas) : semDados('g', 'O ensaio geral guarda aqui o resultado da sessão, dos planos B e dos avisos.')(l)] })],
            [l => ({ titulo: 'Em segundo plano', blocos: [factos('s', l, [['Agendador', agendador?.iniciadoEm ? `desde ${dataHora(agendador.iniciadoEm, agora)}` : 'parado'], ['Verificação diária', diaria?.disponivel ? (diaria.ativa ? 'ativa' : 'desligada') : 'indisponível neste computador'], ['Última verificação diária', diaria?.ultima ? `${diaria.ultima.estado === 'ok' ? 'concluída' : 'sem sucesso'} a ${diaria.ultima.dia}` : null]])] }),
            l => ({ titulo: 'Este computador', blocos: [pc ? factos('pc', l, [['Sistema operativo', `${pc.sistema} (${pc.arquitetura})`], ['Node.js', pc.node], ['Processadores', pc.processadores], ['Carga no último minuto', pc.sistema === 'Windows' ? null : pc.carga.toFixed(2).replace('.', ',')], ['Memória', emGB(pc.memoriaTotal)], ['Ligado há', emTempo(pc.ligadoHaMs)]]) : semDados('pc')(l)] })]
        ]
    }, ([, [dados, configuracao, ensaio], [fundoDoSistema, computador]]) => ({ nota: '', topo: mostradorDaProntidao(estado, lidas), pesos: [1, 1, 1.15, 1.15, 1], colunas: [[dados], [configuracao], [ensaio], [fundoDoSistema], [computador]] }));
}
/** R596: as verificações como as placas de um painel de instrumentos: acesas a verde, a vermelho ou por acender, com o sinal em grande e o que se mediu. */
function mostradorDaProntidao(estado, lidas) {
    return largura => {
        const quais = estado.prontidao, n = quais.length, util = largura - ENTRE_PLACAS * (n - 1), larguras = quais.map((_, k) => Math.floor((util + k) / n)) /* o que sobra da divisão reparte-se: nunca diferem mais de uma célula */, certas = quais.filter(p => p.ok).length;
        if (!n || larguras[0] < 24) return null;
        const colunas = quais.map((p, k) => {
            const l = larguras[k], suas = lidas.filter(v => verificacaoDe(v.nome) === p.nome), comDetalhe = suas.filter(v => v.detalhe), hora = suas.map(v => horaDe(v.em)).filter(Boolean).sort().at(-1), [confirma, fazer] = CONFIRMA[p.nome] ?? ['', ''];
            const [cor, resultado, daBarra = cor] = p.luz ? [T[p.luz], ''] : p.aVerificar ? [T.texto, `${estado.animacao?.roda ?? '◌'} a verificar`, T.secundario] : p.ok === null ? [T.secundario, 'sem dados', misturar(T.secundario, 0.3)] : p.ok ? [T.sucesso, hora ? `✓ certo às ${hora}` : '✓ certo'] : [T.vermelho, hora ? `✗ falhou às ${hora}` : '✗ falhou'];
            const partido = (x, c) => quebrarEmLinhas(x, l).map(y => t(y.padEnd(l), c));
            return { barra: daBarra, linhas: [t(p.nome.padEnd(l), T.texto, { bold: true }), t(resultado.padEnd(l), cor), null, ...(comDetalhe.length ? comDetalhe.flatMap(v => partido(`${v.nome}: ${v.detalhe}`, v.ok ? T.secundario : T.vermelho)) : p.ok === false ? [] : partido(p.ok ? confirma : `A confirmar: ${confirma.charAt(0).toLowerCase()}${confirma.slice(1)}`, T.secundario)), ...(p.ok === false && fazer ? [...(comDetalhe.length ? [null] : []), ...partido(`A fazer: ${fazer}`, T.aviso)] : [])] };
        });
        const texto = Math.max(...colunas.map(c => c.linhas.length)), legenda = 'verificações certas', debaixo = GROSSURA_DOS_SEGMENTOS + 1 + texto, corDoNumero = certas === n ? T.sucesso : T.texto;
        const lado = (chave, bocado) => linha(chave, ...larguras.flatMap((l, k) => [...(k ? [' '.repeat(ENTRE_PLACAS)] : []), bocado(colunas[k], l)]));
        return { folga: 2, minimo: debaixo + 7, ideal: debaixo + 32, desenhar: a => {
            const g = numeroGrande(`${certas}/${n}`, largura - comprimento(legenda) - 3, a - debaixo - 2) ?? [], meio = Math.floor(g.length / 2);
            return [...g.map((x, y) => linha(`n${y}`, ...pintada(x, corDoNumero), ...(y === meio ? ['   ', t(legenda, corDoNumero)] : []))), linha('ar1', ' '), linha('ar2', ' '),
                ...Array.from({ length: GROSSURA_DOS_SEGMENTOS }, (_, y) => lado(`s${y}`, (c, l) => celulas(l, c.barra))), linha('ar3', ' '), ...Array.from({ length: texto }, (_, y) => lado(`t${y}`, (c, l) => c.linhas[y] ?? ' '.repeat(l)))];
        } };
    };
}
/** Quantas linhas tem a barra das verificações, com um segmento por verificação. */
const GROSSURA_DOS_SEGMENTOS = 2;

// ── 3 · Ligação ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const emMs = v => (Number.isFinite(v) ? `${Math.round(v)} ms` : 'sem dados');
function daLigacao({ estado, semMovimento }) {
    const vivo = estado.painel?.aoVivo, li = vivo?.ligacao, amostras = li?.amostras ?? [], tempos = amostras.map(a => a.ms).filter(Number.isFinite), faixas = distribuicao(tempos), maior = Math.max(1, ...faixas.map(f => f.n)), agora = agoraDe(estado);
    const segundos = em => { const d = new Date(em ?? ''); return Number.isNaN(d.getTime()) ? '--:--:--' : d.toLocaleTimeString('pt-PT', { hour12: false }); }, comHora = amostras.some(a => a.em), evolucao = porIntervalo(amostras), maiorDoTempo = Math.max(1, ...evolucao.partes.map(x => x.ms));
    const linhaDaResposta = (chave, a, l, topo) => { const base = (comHora ? 10 : 0) + 9 + 6, barra = Math.max(4, l - base), boa = Number.isFinite(a.ms); return linha(chave, comHora ? t(`${segundos(a.em)}  `, T.secundario) : '', t((boa ? `${Math.round(a.ms)} ms` : '–').padStart(8), boa ? corDaResposta(a.ms) : T.linha), ' ', boa ? h(Medidor, { valor: a.ms, maximo: topo, largura: barra, cor: corDaResposta(a.ms) }) : ' '.repeat(barra), t(String(a.estado ?? '–').padStart(6), a.estado >= 400 ? T.aviso : T.secundario)); };
    const topo = Math.max(1, ...tempos), dentro = tempos.filter(x => x <= 200).length, recentes = [...amostras].reverse(), ativa = vivo?.ativo;
    return comPlano({
        nota: li ? (ativa ? 'InforEstudante, em direto' : `última ligação às ${horaDe(vivo.atualizadoEm) ?? '--:--'}`) : 'InforEstudante', ponto: ativa ? estado.animacao?.ponto ?? true : undefined, pesos: [1.25, 1, 1],
        colunas: [
            [l => ({ titulo: 'Tempo de cada resposta', minimo: 14, ideal: 36, desenhar: a => doPainel(Ligacao, { estado, semMovimento, soGrafico: Boolean(li) }, l, a) }),
            l => ({ titulo: 'Ritmo dos pedidos', blocos: [li ? factos('r', l, [['Situação', ativa ? { maximo: 'ritmo máximo', abrandado: 'abrandado a pedido do site', pausa: 'em pausa a pedido do site' }[li.ritmo] ?? 'sem dados' : 'sem corrida', ativa && li.ritmo !== 'maximo' ? T.aviso : T.texto], ['Pausa pedida pelo site', li.pausaMs ? emSegundos(li.pausaMs) : 'nenhuma'], ['Pedidos nesta ligação', li.pedidos], ['Recusados pelo site', li.recusados, li.recusados ? T.aviso : T.texto], ['Sem resposta', li.falhados ?? 0, li.falhados ? T.aviso : T.texto], ['Páginas abertas', li.paginas]]) : semDados('r', 'sem ligação em curso')(l)] })],
            [l => ({ titulo: 'Distribuição dos tempos', nota: tempos.length ? `${emPlural(tempos.length, 'resposta', 'respostas')}, em ms` : '', blocos: [faixas.length ? faixas.map((f, k) => { const nome = f.ate === null ? `mais de ${f.de}` : `${f.de} a ${f.ate}`, barra = l - 14 - 11; return linha(`f${k}`, t(`${nome.padStart(12)}  `, T.secundario), h(Medidor, { valor: f.n, maximo: maior, largura: barra, cor: corDaResposta(f.ate === null ? f.de : (f.de + f.ate) / 2) }), t(String(f.n).padStart(5)), t(`${Math.round(f.n / tempos.length * 100)}%`.padStart(6), T.secundario)); }) : semDados('f')(l)] }),
            l => ({ titulo: 'Resumo', blocos: [tempos.length ? factos('q', l, [['Mais rápida', emMs(Math.min(...tempos)), corDaResposta(Math.min(...tempos))], ['Metade abaixo de', emMs(percentil(tempos, 50)), corDaResposta(percentil(tempos, 50))], ['90% abaixo de', emMs(percentil(tempos, 90)), corDaResposta(percentil(tempos, 90))], tempos.length >= 100 ? ['99% abaixo de', emMs(percentil(tempos, 99)), corDaResposta(percentil(tempos, 99))] : null, ['Mais lenta', emMs(topo), corDaResposta(topo)], ['Média', emMs(tempos.reduce((a, b) => a + b, 0) / tempos.length)], ['Até 200 ms', `${Math.round(dentro / tempos.length * 100)}%`]]) : semDados('q')(l)] }),
            l => ({ titulo: 'Evolução ao longo do tempo', nota: evolucao.passo ? `de ${emTempo(evolucao.passo)} em ${emTempo(evolucao.passo)}` : '', blocos: [evolucao.partes.length ? [linha('evn', t(`${'desde'.padEnd(10)}${'mediana'.padStart(8)}`, T.secundario), ' '.repeat(Math.max(0, l - 18 - 9)), t('respostas', T.secundario)), ...evolucao.partes.map((x, k) => linha(`ev${k}`, t(segundos(x.em).padEnd(10), T.secundario), t(`${Math.round(x.ms)} ms`.padStart(8), corDaResposta(x.ms)), ' ', h(Medidor, { valor: x.ms, maximo: maiorDoTempo, largura: Math.max(1, l - 19 - 9), cor: corDaResposta(x.ms) }), t(String(x.n).padStart(9), T.secundario)))] : semDados('ev', 'Aparece com as primeiras respostas da ligação.')(l)] })],
            [l => ({ titulo: 'Últimas respostas', nota: recentes.length ? 'a mais recente primeiro' : '', minimo: Math.min(12, Math.max(1, recentes.length)), ideal: Math.max(1, recentes.length), rolo: recentes.length, desenhar: (a, desloca) => (recentes.length ? recentes.slice(desloca, desloca + a).map((x, k) => linhaDaResposta(`x${k}`, x, l, topo)) : semDados('x')(l)) })]
        ], agora
    }, ([[, ritmo], [distribuidos, resumo, evoluidos]]) => ({
        topo: l => ({ minimo: 16, desenhar: a => doPainel(Ligacao, { estado, semMovimento, soGrafico: Boolean(li) }, l, a) }), pesos: [0.9, 1.05, 1.05, 1, 1.1],
        // o gráfico já tem todas as respostas: aqui ficam a hora e o estado das mais recentes, as que a fila deixar
        colunas: [[resumo], [distribuidos], [evoluidos], [ritmo], [l => ({ titulo: 'Últimas respostas', nota: recentes.length ? 'a mais recente primeiro' : '', minimo: Math.min(4, Math.max(1, recentes.length)), ideal: Math.max(1, recentes.length), desenhar: a => (recentes.length ? recentes.slice(0, a).map((x, k) => linhaDaResposta(`x${k}`, x, l, topo)) : semDados('x')(l)) })]]
    }));
}

/**
 * Uma barra por linha: o nome, a barra e um ou dois textos, cada um com a largura do maior, para nada se cortar nem desalinhar. Sem lugar para tudo, sai o segundo texto.
 * @param {string} chave @param {number} largura @param {{ nome: string, cor?: string, valor: number, maximo: number, textos: string[] }[]} quais
 */
/** A largura do «daqui a…» mais comprido: as datas ficam todas na mesma coluna. */
const doMaior = (instantes, agora) => Math.max(0, ...instantes.map(em => (em ? comprimento(quando(em, agora)) : 0)));

function barrasComTexto(chave, largura, quais) {
    const maior = f => Math.max(0, ...quais.map(x => comprimento(f(x) ?? ''))), nome = maior(x => x.nome) + 2, primeiro = maior(x => x.textos[0]), segundo = maior(x => x.textos[1]);
    const comDois = segundo > 0 && largura - nome - 1 - primeiro - 3 - segundo >= 4, barra = Math.max(1, largura - nome - 1 - primeiro - (comDois ? 3 + segundo : 0));
    return quais.map((x, k) => linha(`${chave}${k}`, t(caber(x.nome, nome), x.cor ?? T.texto, { bold: Boolean(x.cor) }), h(Medidor, { valor: x.valor, maximo: Math.max(1, x.maximo), largura: barra, cor: x.cor ?? T.marca }), t(` ${(x.textos[0] ?? '').padStart(primeiro)}${comDois ? `   ${(x.textos[1] ?? '').padEnd(segundo)}` : ''}`, T.secundario)));
}

/** As colunas da sigla e da turma, com a largura da maior: nenhuma se corta. */
const larguraDaSigla = estado => Math.max(8, ...estado.alvos.map(a => comprimento(a.cadeira?.sigla ?? '') + 2)), larguraDoCodigo = estado => Math.max(7, ...estado.alvos.filter(a => a.cadeira).flatMap(a => turmasDaCadeira(estado, a).map(x => comprimento(x.codigo) + 2)));

// ── 4 · Semana ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
function daSemana({ estado }) {
    const { aulas = [], alternam = [] } = estado.painel?.semana ?? {}, dias = diasDaSemana(aulas), comAulas = dias.filter(d => d.minutos), maior = Math.max(1, ...dias.map(d => d.minutos)), total = dias.reduce((n, d) => n + d.minutos, 0), furos = dias.flatMap(d => d.furos.map(f => ({ ...f, dia: d.dia })));
    const corDe = coresDasCadeiras(estado), daCadeira = a => estado.alvos.find(x => a.rotulo.startsWith(`${x.cadeira?.sigla} `)), turma = a => { const alvo = daCadeira(a), codigo = a.rotulo.slice((alvo?.cadeira?.sigla ?? '').length + 1); return alvo ? turmasDaCadeira(estado, alvo).find(x => x.codigo === codigo) : null; };
    const horas = horasDaSemana(aulas) || 3, curtas = aulas.some(a => minutos(a.fim) - minutos(a.inicio) <= 60), porHora = curtas ? 3 : 2; // uma aula de uma hora precisa de três linhas para dizer a turma, as horas e a sala
    const porCadeira = estado.alvos.filter(a => a.cadeira).map(a => { const suas = aulas.filter(x => x.rotulo.startsWith(`${a.cadeira.sigla} `)); return { sigla: a.cadeira.sigla, n: suas.length, m: suas.reduce((s, x) => s + minutos(x.fim) - minutos(x.inicio), 0) }; }).filter(x => x.n).sort((a, b) => b.m - a.m);
    const doPlano = estado.alvos.filter(a => a.cadeira).map(a => ({ a, outras: turmasDaCadeira(estado, a).filter(x => x.papel !== 'escolhida') })), livres = temposLivres(aulas), salas = mudancasDeSala(aulas.map(a => ({ ...a, sala: turma(a)?.sala }))), nomes = quais => quais.map(nomeDoDia).join(', ') || 'nenhuma';
    const comDocente = [...new Map(aulas.map(a => [a.rotulo, a])).values()].map(a => ({ a, docentes: turma(a)?.docentes ?? [] })).filter(x => x.docentes.length).sort((x, y) => x.a.rotulo.localeCompare(y.a.rotulo)), situacao = x => (!x.aulas.length ? 'sem horário lido' : x.choca ? `sobrepõe ${x.choca.rotulo}` : 'cabe');
    const turmasAMais = doPlano.flatMap(({ a, outras }) => (outras.length ? outras.map((x, k) => ({ x, k, sigla: a.cadeira.sigla })) : [{ x: null, k: 0, sigla: a.cadeira.sigla }]));
    return comPlano({
        nota: aulas.length ? `${estado.alvos.length ? `${estado.alvos.filter(a => ['assegurado', 'simulado'].includes(a.estado)).length} de ${estado.alvos.length} ${estado.modo === 'simulacao' ? 'simuladas' : 'confirmadas'}   ` : ''}${emHoras(total)} de aulas em ${emPlural(comAulas.length, 'dia', 'dias')}` : '', pesos: [1, 1.15, 1], emDuas: [[0, 2], [1]],
        // R595 (D538): o horário em cima, à largura toda e com duas linhas por hora: os dias lado a lado, sem se esticar para baixo
        topo: l => { if (!aulas.length) return { minimo: 1, ideal: 1, desenhar: a => doPainel(Semana, { estado }, l, a) }; const cabe = k => doPainel(Semana, { estado, porHora: k, soGrelha: true }, l, 999).filter(x => x.key !== 'ar').length, grelha = !horarioQueCabe(aulas, l, 999, alternam, { folgada: porHora }).lista, justa = cabe(porHora), minimo = grelha && l < PARA_DUAS ? Math.min(justa, horas + 1 + (justa - horas * porHora - 1)) : justa; return { minimo, ideal: justa, desenhar: a => doPainel(Semana, { estado, porHora, soGrelha: true }, l, a) }; },
        colunas: [
            [l => ({ titulo: 'Horas por dia', blocos: [aulas.length ? barrasComTexto('hd', l, dias.map(d => ({ nome: nomeDoDia(d.dia), valor: d.minutos, maximo: maior, textos: d.minutos ? [emHoras(d.minutos), `${d.de}–${d.ate}`] : ['livre'] }))) : semDados('h', 'sem horário lido')(l)] }),
            l => ({ titulo: 'Horas por cadeira', blocos: [porCadeira.length ? barrasComTexto('pc', l, porCadeira.map(({ sigla, m, n }) => ({ nome: sigla, cor: corDe(sigla), valor: m, maximo: porCadeira[0].m, textos: [emHoras(m), emPlural(n, 'aula', 'aulas')] }))) : semDados('pc')(l)] })],
            [l => ({ titulo: 'Outras turmas neste horário', blocos: turmasAMais.length ? [tabela(l, [['cadeira', turmasAMais.map(y => (y.k ? ' ' : y.sigla)), { cor: turmasAMais.map(y => corDe(y.sigla)), forte: true }], ['turma', turmasAMais.map(y => y.x?.codigo)], ['plano B', turmasAMais.map(y => (!y.x ? 'sem plano B' : y.x.papel === 'alternativa' ? `${y.x.ordem}.ª` : ' ')), { sai: 1, cor: turmasAMais.map(y => (y.x ? T.texto : T.aviso)) }], ['horário', turmasAMais.map(y => (y.x ? horarioCurto(y.x.horario) : ' ')), { cor: T.secundario, sai: 2 }], ['neste horário', turmasAMais.map(y => (y.x ? situacao(y.x) : ' ')), { cor: turmasAMais.map(y => (y.x?.choca ? T.aviso : y.x?.aulas.length ? T.sucesso : T.secundario)) }]], { chave: 'ou' })] : [semDados('ou')(l)] }),
            ...(comDocente.length ? [l => ({ titulo: 'Docentes', blocos: [tabela(l, [['turma', comDocente.map(x => x.a.rotulo), { cor: comDocente.map(x => corDe(daCadeira(x.a)?.cadeira?.sigla)), forte: true }], ['docente', comDocente.map(x => escritaDosDocentes(x.docentes))]], { chave: 'do' })] })] : [])],
            [l => ({ titulo: 'Furos entre aulas', nota: furos.length ? emHoras(furos.reduce((n, f) => n + f.minutos, 0)) : '', blocos: [furos.length ? tabela(l, [['dia', furos.map(f => nomeDoDia(f.dia))], ['das', furos.map(f => f.de), { cor: T.secundario }], ['às', furos.map(f => f.ate), { cor: T.secundario }], ['duração', furos.map(f => emHoras(f.minutos)), { direita: true, cor: furos.map(f => (f.minutos > 120 ? T.aviso : T.texto)) }]], { chave: 'fu' }) : semDados('fu', aulas.length ? 'Nenhum: as aulas de cada dia são seguidas.' : 'sem dados')(l)] }),
            ...(aulas.length ? [l => ({ titulo: 'Tempo livre', blocos: [factos('li', l, [['Dias sem aulas', nomes(livres.dias).replace('nenhuma', 'nenhum')], ['Manhãs livres', nomes(livres.manhas)], ['Tardes livres', nomes(livres.tardes)]])] })] : []),
            ...(salas.length ? [l => ({ titulo: 'Mudanças de sala entre aulas seguidas', blocos: [tabela(l, [['dia', salas.map(x => nomeDoDia(x.dia))], ['às', salas.map(x => x.hora), { cor: T.secundario }], ['de', salas.map(x => x.de)], ['para', salas.map(x => x.para)], ['intervalo', salas.map(x => (x.folga ? `${x.folga} min` : 'nenhum')), { direita: true, sai: 1, cor: salas.map(x => (x.folga ? T.texto : T.aviso)) }]], { chave: 'sa' })] })] : [])]
        ]
    }, ([dasHoras, [outras, ...docentes], [dosFuros, ...livre]]) => ({
        topo: l => {
            if (!aulas.length) return null;
            const alturas = [porHora, porHora + 1].map(k => doPainel(Semana, { estado, porHora: k, soGrelha: true }, l, 999).filter(x => x.key !== 'ar').length); // três linhas por hora, ou duas se a fila de baixo precisar do lugar
            return { minimo: alturas[0], ideal: alturas[1], alturas, desenhar: a => doPainel(Semana, { estado, porHora: a >= alturas[1] ? porHora + 1 : porHora, soGrelha: true }, l, a) };
        }, pesos: [1.7, 1.05, 0.95, 1.15], colunas: [[outras], dasHoras, [...docentes, dosFuros], livre]
    }));
}

// ── 5 · Alvos ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NOMES_DAS_ETAPAS = { abrir: 'abrir', marcar: 'marcar', gravar: 'gravar', confirmar: 'confirmar', pronta: 'pronta' };
const ritmoEscrito = e => (e.porDia === null ? null : Math.abs(e.porDia) < 0.05 ? 'sem alteração' : `${e.porDia > 0 ? '−' : '+'}${Math.abs(e.porDia).toFixed(1).replace('.', ',')} por dia`);
function cartaoDaCadeira(estado, alvo, indice, corridas, horaH, agora, leituras, fila) {
    const c = alvo.cadeira, cor = coresDasCadeiras(estado)(c?.sigla), passo = passoFeito(alvo), escolhido = indice === estado.selecionado, tempos = corridas.get(alvo.nome) ?? {};
    return l => {
        const turmas = turmasDaCadeira(estado, alvo), primeira = turmas[0], papel = x => (x.papel === 'escolhida' ? (x.planoB ? 'plano B, em uso' : 'escolhida') : x.papel === 'alternativa' ? `plano B, ${x.ordem}.ª` : x.choca ? `sobrepõe ${x.choca.rotulo}` : x.aulas.length ? 'cabe no horário' : 'fora do plano');
        const vividas = Object.keys(NOMES_DAS_ETAPAS).filter(e => [...corridas.values()].some(x => x?.[e])), faltam = Math.max(0, ...fila.map(a => turmasDaCadeira(estado, a).length)) - turmas.length, evolucoes = turmas.map(x => evolucaoDe(leituras, `${alvo.nome}|${x.codigo}`)), dela = evolucoes[0];
        const detalhe = alvo.detalhe && !/^turma |^por inscrever/.test(alvo.detalhe) ? alvo.detalhe : '', aoLado = Boolean(detalhe) && 9 + comprimento(alvo.etapa ?? alvo.estado) + comprimento(detalhe) + (l >= 60 ? 19 : 0) <= l;
        const estadoDela = linha('estado', t('■'.repeat(passo), cor), t('□'.repeat(4 - passo), T.linha), t(`  ${alvo.etapa ?? alvo.estado}`, alvo.estado === 'assegurado' ? T.sucesso : T.texto), t(aoLado ? `   ${detalhe}` : '', T.secundario), t(l >= 60 ? `   ${indice + 1}.ª a inscrever` : '', T.secundario));
        const nomeTodo = `${escolhido ? '▌' : ''}${c?.sigla ? `${c.sigla}  ` : ''}${alvo.nome}`, cabeNome = !c?.sigla || comprimento(nomeTodo) <= l;
        return { titulo: cabeNome ? nomeTodo : `${escolhido ? '▌' : ''}${c.sigla}`, nota: '', cor, blocos: [
            [...(cabeNome ? [] : paragrafo('nome', alvo.nome, l, T.texto)), estadoDela, ...(detalhe && !aoLado ? paragrafo('detalhe', detalhe, l) : [])], factos('c', l, [dela?.porDia !== null && dela?.porDia !== undefined ? ['Ritmo das vagas na escolhida', ritmoEscrito(dela)] : null, primeira?.docentes.length ? ['Docente', escritaDosDocentes(primeira.docentes)] : null, c?.regime ? ['Regime', c.regime] : null, c?.abertura ? ['Abertura', dataHora(c.abertura, agora)] : null, c?.fimInscricoes ? ['Fim das inscrições', dataHora(c.fimInscricoes, agora)] : null]),
            ...(vividas.length ? [tabela(l, [['etapa', ['depois da hora H'], { sai: 1 }], ...vividas.map(e => [NOMES_DAS_ETAPAS[e], [tempos[e] ? desdeAHoraH(tempos[e], horaH) : null], { direita: true, sai: { marcar: 2, gravar: 2 }[e] ?? 0 }])], { chave: 'et' })] : []),
            ...(turmas.length ? [tabela(l, [['turma', turmas.map(x => x.codigo), { forte: turmas.map(x => x.papel === 'escolhida'), cor: turmas.map(x => (x.papel === 'escolhida' ? T.texto : T.secundario)) }], ['vagas', turmas.map(x => (Number.isFinite(x.vagas) ? `${x.vagas}${x.vagas <= POUCAS_VAGAS ? ' ⚠' : '  '}` : null)), { direita: true, cor: turmas.map(x => corDasVagas(x.vagas)) }], ['horário', turmas.map(x => horarioCurto(x.horario)), { cor: T.secundario, sai: 3 }], ['sala', turmas.map(x => x.sala), { cor: T.secundario, sai: 2 }], ['situação', turmas.map(papel), { cor: turmas.map(x => (x.papel === 'escolhida' ? T.texto : x.choca ? T.aviso : T.secundario)) }]], { chave: 't' }).concat(Array.from({ length: faltam }, (_, k) => linha(`falta${k}`, ' ')))] : [semDados('t', 'sem turmas lidas')(l)])
        ] };
    };
}
/** Com altura de sobra, as vagas da turma escolhida ao longo das leituras; sem ela, ficam só no painel Vagas. */
const vagasDaEscolhida = (estado, alvo, leituras) => l => {
    const turma = alvo.cadeira?.escolhas?.[0]?.turma, suas = leituras.filter(x => Number.isFinite(x.vagas[`${alvo.nome}|${turma}`]));
    return suas.length < 2 ? null : { minimo: 0, ideal: 11, desenhar: a => (a < 6 ? [] : [linha('nome', t(`vagas em ${turma}, por leitura`, T.secundario)), ...barrasDasLeituras(suas, suas.map(x => x.vagas[`${alvo.nome}|${turma}`]), l, a - 1, doAlvo(estado)(alvo))]) };
};
function dosAlvos({ estado }, largura) {
    const corridas = temposDaCorrida(estado.painel), horaH = estado.painel?.agendador?.horaH, agora = agoraDe(estado), leituras = leiturasDasVagas(estado), quantas = Math.max(1, Math.min(estado.alvos.length || 1, largura >= PARA_TRES ? 3 : largura >= PARA_DUAS ? 2 : 1));
    const cartoes = estado.alvos.map((a, i) => cartaoDaCadeira(estado, a, i, corridas, horaH, agora, leituras, estado.alvos.slice(i - i % quantas, i - i % quantas + quantas))), colunas = Array.from({ length: quantas }, (_, k) => cartoes.flatMap((x, i) => (i % quantas === k ? [x, vagasDaEscolhida(estado, estado.alvos[i], leituras)] : [])));
    const base = { nota: estado.contagem, iguais: true, colunas: cartoes.length ? colunas : [[l => ({ blocos: [semDados('a', 'sem cadeiras na configuração')(l)] })]] };
    return cartoes.length && largura >= PARA_TRES && Math.min(...largurasDasPlacas(largura, cartoes.length)) >= 29 ? { ...base, plano: planoDosAlvos(estado, { corridas, horaH, agora, leituras }) } : base;
}
/** R596 (D539): uma placa por cadeira, com as vagas da turma escolhida em grande, e por baixo de cada uma as outras turmas, os prazos e a evolução. */
function planoDosAlvos(estado, { corridas, horaH, agora, leituras }) {
    const corDe = doAlvo(estado), vividas = Object.keys(NOMES_DAS_ETAPAS).filter(e => [...corridas.values()].some(x => x?.[e])), outrasDe = estado.alvos.map(a => turmasDaCadeira(estado, a).filter(x => x.papel !== 'escolhida'));
    // as mesmas linhas em todas as colunas, para o que vem por baixo ficar à mesma altura
    const maisLinhas = l => Math.max(1, ...outrasDe.map(quais => quais.reduce((n, x) => { const quando = [horarioCurto(x.horario), x.sala].filter(Boolean).join('  '); return n + 1 + (quando ? quebrarEmLinhas(quando, l - 5).length : 0); }, 0)));
    const situacao = x => (x.papel === 'alternativa' ? `plano B, ${x.ordem}.ª` : x.choca ? `sobrepõe ${x.choca.rotulo}` : x.aulas.length ? 'cabe no horário' : 'fora do plano');
    const topo = largura => {
        const larguras = largurasDasPlacas(largura, estado.alvos.length);
        const partes = estado.alvos.map((a, k) => {
            const l = dentroDaPlaca(larguras[k]), cor = corDe(a), escolhidas = turmasDaCadeira(estado, a).filter(x => x.papel === 'escolhida'), passo = passoFeito(a), etapa = a.etapa ?? a.estado, detalhe = a.detalhe && !/^turma |^por inscrever/.test(a.detalhe) ? a.detalhe : '', partido = (x, c) => quebrarEmLinhas(x, l).map(y => [[y, c]]);
            return { l, cor, escolhidas, a, largura: larguras[k], parte: a.estado === 'assegurado' || a.estado === 'simulado' ? 0.34 : passo ? 0.27 : 0.2,
                cima: [nasPontas(l, [`${k === estado.selecionado ? '▸ ' : ''}${a.cadeira?.sigla ?? a.nome}`, cor, true], [passo < 4 || !['assegurado', 'simulado'].includes(a.estado) ? `${k + 1}.ª a inscrever` : '', T.texto]), ...(a.cadeira?.sigla ? partido(a.nome, T.texto) : [])],
                turmas: escolhidas.map(x => ({ x, linhas: [nasPontas(l, [x.codigo, T.texto, true], [`${Number.isFinite(x.vagas) ? (x.vagas === 1 ? 'vaga' : 'vagas') : 'vagas sem dados'}${Number.isFinite(x.vagas) && x.vagas <= POUCAS_VAGAS ? ' ⚠' : ''}`, corDasVagas(x.vagas, T.texto)]), ...partido([horarioCurto(x.horario), x.sala].filter(Boolean).join('  '), T.texto), ...(x.docentes.length ? partido(escritaDosDocentes(x.docentes), T.texto) : []), ...(x.planoB ? [[['plano B, em uso', T.aviso]]] : [])] })),
                baixo: [[['■'.repeat(passo), cor], ['□'.repeat(4 - passo), T.secundario], [`  ${a.estado === 'assegurado' ? '✓ ' : ''}${etapa}`, T.texto, a.estado === 'assegurado']], ...(detalhe ? partido(detalhe, T.texto) : [])] };
        });
        const fixas = Math.max(...partes.map(p => p.cima.length)) + 1 + Math.max(...partes.map(p => p.baixo.length)) + 2, daTurma = Math.max(1, ...partes.flatMap(p => p.turmas.map(x => x.linhas.length))), n = Math.max(1, ...partes.map(p => p.turmas.length)), emCima = Math.max(...partes.map(p => p.cima.length));
        const numeros = altura => partes.map(p => p.turmas.map(({ x }) => (Number.isFinite(x.vagas) ? numeroGrande(String(Math.round(deslizando(estado, p.a, x))), p.l, altura) : null)));
        return { folga: 1, minimo: fixas + n * (daTurma + 7), ideal: fixas + n * (daTurma + 15), desenhar: a => {
            const paraCada = Math.floor((a - fixas) / n), dosNumeros = Math.max(0, paraCada - daTurma - 2), feitos = numeros(dosNumeros), alto = Math.max(0, ...feitos.flat().map(g => g?.length ?? 0));
            return placas('a', partes.map((p, k) => {
                const linhas = [[], ...p.cima, ...Array.from({ length: emCima - p.cima.length + 1 }, () => [])];
                p.turmas.forEach(({ x, linhas: texto }, j) => { const g = feitos[k][j] ?? []; linhas.push(...Array.from({ length: alto }, (_, y) => (g[y] ? [[g[y], corDasVagas(x.vagas, p.cor)]] : [])), [], ...texto, ...Array.from({ length: Math.max(0, paraCada - alto - 1 - texto.length) }, () => [])); });
                while (linhas.length < a - 1 - p.baixo.length) linhas.push([]);
                return { cor: p.cor, parte: p.parte, largura: p.largura, linhas: [...linhas.slice(0, a - 1 - p.baixo.length), ...p.baixo] };
            }), a);
        } };
    };
    return { topo, colunas: estado.alvos.map((a, i) => {
        const c = a.cadeira, outras = outrasDe[i], dela = c?.escolhas?.[0] ? evolucaoDe(leituras, `${a.nome}|${c.escolhas[0].turma}`) : null, tempos = corridas.get(a.nome) ?? {};
        return [l => {
                const linhas = !outras.length ? semDados('o', 'sem outras turmas')(l) : outras.flatMap((x, k) => {
                    const valor = situacao(x), vagas = Number.isFinite(x.vagas) ? `${String(x.vagas).padStart(3)} ${x.vagas === 1 ? 'vaga' : 'vagas'}` : 'sem dados', quando = [horarioCurto(x.horario), x.sala].filter(Boolean).join('  ');
                    return [linha(`o${k}`, t(caber(x.codigo, 5), T.texto, { bold: true }), ...bocadosDoPar(l - 5, vagas, valor, valor.startsWith('sobrepõe') ? T.aviso : T.texto, corDasVagas(x.vagas))), ...(quando ? paragrafo(`h${k}`, quando, l, T.secundario, 5) : [])];
                });
                return { titulo: `Outras turmas${a.cadeira?.sigla ? ` de ${a.cadeira.sigla}` : ''}`, cor: corDe(a), minimo: maisLinhas(l), ideal: maisLinhas(l), desenhar: () => linhas };
            },
            l => { const quais = [dela?.porDia !== null && dela?.porDia !== undefined ? ['Ritmo das vagas', ritmoEscrito(dela)] : null, c?.regime ? ['Regime', c.regime] : null, c?.abertura ? ['Abertura', dataHora(c.abertura, agora)] : null, c?.fimInscricoes ? ['Fim das inscrições', dataHora(c.fimInscricoes, agora)] : null, ...vividas.map(e => [`${NOMES_DAS_ETAPAS[e][0].toUpperCase()}${NOMES_DAS_ETAPAS[e].slice(1)}`, tempos[e] ? desdeAHoraH(tempos[e], horaH) : '–'])].filter(Boolean); return quais.length ? { blocos: [factos('c', l, quais)] } : null; },
            l => { const x = vagasDaEscolhida(estado, a, leituras)(l); return x && { ...x, minimo: 9, ideal: 9 }; }];
    }) };
}

// ── 6 · Registo ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NOMES_DOS_ACONTECIMENTOS = { vagas: 'vagas', comecou: 'início', ritmo: 'ritmo', recusa: 'recusa', falha: 'falha', confirmada: 'confirmada', simulada: 'simulada' };
function doRegisto({ estado, consola }, largura) {
    const doLog = consola?.length ? consola : estado.registo.map(r => `${r.hora}  ${r.texto}`), completo = Boolean(consola?.length), verificacoes = verificacoesDoRegisto(doLog).slice(-8), atividade = atividadeDoRegisto(doLog, 8), horaDaLinha = x => /\d{2}:\d{2}(?::\d{2})?/.exec(x)?.[0] ?? null;
    const acontecimentos = [...(estado.painel?.aoVivo?.acontecimentos ?? [])].reverse(), semHora = x => x.replace(/^\S*\d{2}:\d{2}\S*\s+/, ''), falhas = doLog.filter(x => corDaFrase(semHora(x)) === T.vermelho), avisos = doLog.filter(x => corDaFrase(semHora(x)) === T.aviso);
    const partidas = l => doLog.flatMap((x, k) => { const hora = /^\S*\d{2}:\d{2}\S*\s+/.exec(x)?.[0] ?? '', recuo = l >= 60 ? hora.length : 0, cor = corDaFrase(semHora(x)); return quebrarEmLinhas(semHora(x), l - (recuo || 2)).map((p, j) => (recuo ? [j ? ' '.repeat(recuo) : hora, p, cor] : [j ? '  ' : hora, p, cor])).flatMap((y, j) => (recuo || j || !hora ? [[...y, `${k}.${j}`]] : [[hora.trimEnd(), '', cor, `${k}.h`], ['  ', y[1], cor, `${k}.${j}`]])); });
    return {
        nota: completo ? 'completo, ao vivo' : 'em direto', pesos: [2.6, 1], emDuas: [[0], [1]], // numa coluna só ficam o registo e os acontecimentos: o resto lê-se nas próprias linhas
        colunas: [
            [l => { const todas = partidas(l); return { titulo: completo ? 'agendador.log' : 'Esta corrida', nota: emPlural(doLog.length, 'linha', 'linhas'), minimo: 8, ideal: Infinity, rolo: todas.length, desenhar: (a, desloca) => { const fim = Math.max(a, todas.length - desloca); return todas.slice(Math.max(0, fim - a), fim).map(([hora, texto, cor, k]) => linha(k, t(hora, T.secundario), t(texto, cor))); } }; }],
            [l => { const nenhum = semDados('a', 'Sem acontecimentos nesta ligação.')(l), quantos = acontecimentos.length || nenhum.length; return { titulo: 'Acontecimentos', nota: acontecimentos.length ? String(acontecimentos.length) : '', minimo: Math.min(largura < PARA_DUAS ? 3 : 6, quantos), ideal: quantos, desenhar: a => (acontecimentos.length ? acontecimentos.slice(0, a).map((x, k) => { const d = new Date(x.em ?? ''), hora = Number.isNaN(d.getTime()) ? '--:--:--' : d.toLocaleTimeString('pt-PT', { hour12: false }), sigla = x.cadeira ? siglaDe(estado, x.cadeira) : '', desde = d.getTime() - Date.parse(acontecimentos[k + 1]?.em ?? ''), passou = l >= 44 ? (desde >= 0 ? `+${desde < 60_000 ? emSegundos(desde) : emTempo(desde)}` : '').padStart(12) : ''; return linha(`a${k}`, t(`${hora}  `, T.secundario), t(sigla ? `${sigla} ` : '', coresDasCadeiras(estado)(sigla), { bold: true }), t(caber([x.turma, x.texto ?? NOMES_DOS_ACONTECIMENTOS[x.tipo] ?? x.tipo].filter(Boolean).join('  '), Math.max(1, l - 10 - passou.length - (sigla ? comprimento(sigla) + 1 : 0)))), t(passou, T.secundario)); }) : nenhum) }; },
            ...(largura < PARA_DUAS ? [] : [l => ({ titulo: 'Pontos de controlo', blocos: [verificacoes.length ? tabela(l, [['ponto', verificacoes.map(x => x.ponto)], ['às', verificacoes.map(x => x.inicio), { cor: T.secundario }], ['duração', verificacoes.map(x => (x.segundos === null ? null : emTempo(x.segundos * 1000))), { direita: true, sai: 1 }], ['resultado', verificacoes.map(x => x.resultado), { cor: verificacoes.map(x => (x.resultado === 'tudo certo' ? T.sucesso : T.aviso)) }]], { chave: 'vr' }) : semDados('vr', 'Nenhum nas linhas lidas.')(l)] }),
            l => ({ titulo: 'Linhas por minuto', blocos: [atividade.length ? barrasComTexto('at', l, atividade.map(x => ({ nome: x.hora, valor: x.n, maximo: Math.max(...atividade.map(y => y.n)), textos: [String(x.n)] }))) : semDados('at')(l)] }),
            l => ({ titulo: 'Avisos e falhas', blocos: [factos('s', l, [['Falhas', falhas.length, falhas.length ? T.vermelho : T.texto], ['Última falha', falhas.length ? horaDaLinha(falhas.at(-1)) : null], ['Avisos', avisos.length, avisos.length ? T.aviso : T.texto], ['Último aviso', avisos.length ? horaDaLinha(avisos.at(-1)) : null]])] })])]
        ], doFim: true
    };
}

// ── 7 · Controlos ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TECLAS = [['1 a 9', 'escolher um painel; a mesma tecla outra vez amplia-o'], ['Tab', 'painel seguinte; com Shift, o anterior'], ['Enter', 'ampliar o painel escolhido, ou reduzi-lo'], ['Esc', 'volta'], ['↑ ↓', 'escolher uma cadeira ou percorrer um painel ampliado'], ['Ctrl+C', 'sair; pede confirmação com um segundo Ctrl+C']];
const RATO = [['clique', 'escolher um painel, uma cadeira ou um controlo'], ['segundo clique', 'ampliar o painel'], ['roda', 'o mesmo que ↑ ↓']];
function dosControlos({ controlos = [], refControlos }) {
    const comandos = grupo => l => { const seus = COMANDOS.filter(c => c.grupo === grupo), nome = Math.max(...COMANDOS.map(c => comprimento(c.nome))) + 3; return { titulo: GRUPOS[grupo], nota: String(seus.length), blocos: seus.map(c => (l - nome >= 24 ? quebrarEmLinhas(c.descricao, l - nome).map((x, j) => linha(`${c.nome}${j}`, t(caber(j ? '' : `/${c.nome}`, nome), c.cuidado ? T.aviso : T.marca), t(x, T.secundario))) : [linha(c.nome, t(`/${c.nome}`, c.cuidado ? T.aviso : T.marca)), ...paragrafo(`d${c.nome}`, c.descricao, l, T.secundario, 2)])) }; };
    const explicadas = (chave, lista) => l => lista.map(([k, texto]) => quebrarEmLinhas(texto, l - 17).map((x, j) => linha(`${chave}${k}${j}`, t(caber(j ? '' : k, 17), T.marca), t(x, T.secundario))));
    return {
        nota: 'tecla ou clique', pesos: [1, 1.2, 1.2], iguais: true,
        colunas: [
            [l => ({ titulo: 'Neste momento', blocos: [controlos.map((c, k) => h(Box, { key: `c${k}`, ...(k ? {} : { ref: refControlos }), flexShrink: 0, width: l }, linhaDoControlo(c, l)))] }), l => ({ titulo: 'Teclas dos painéis', blocos: explicadas('t', TECLAS)(l) }), l => ({ titulo: 'Rato', blocos: explicadas('r', RATO)(l) }),
            l => ({ titulo: 'Comandos', blocos: [paragrafo('como', 'A tecla / abre a lista e corre o comando escolhido dentro do sniper. A amarelo, os que podem gravar inscrições a sério; esses pedem sempre confirmação.', l)] })],
            [comandos('inscricoes')], [comandos('conta'), comandos('diagnostico')]
        ]
    };
}

// ── 8 · Sequência ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Os factos do painel principal que, ampliado, o gráfico, o título ou as secções já dizem. */
const JA_DITOS = new Set(['Primeira pronta', 'Última pronta', 'Tudo pronto em', 'Previsto', 'Resposta do site', 'À espera do site', 'Medido em', 'Por cadeira', 'Mais rápida', 'Mais lenta']);
const RESPOSTAS_POSSIVEIS = [50, 100, 200, 500, 1000, 2000, 5000];
function daSequencia({ estado }) {
    const p = previsaoDe(estado), { linhas, medidas, fase } = p, corDe = doAlvo(estado), agora = agoraDe(estado), vistas = estado.modo === 'simulacao' ? ETAPAS_PREVISTAS.slice(0, 2) : ETAPAS_PREVISTAS, feitas = linhas.filter(x => x.situacao === 'feita');
    const media = e => { const seus = feitas.map(x => x.partes.filter(q => q.etapa === e)).filter(q => q.length); return seus.length ? seus.reduce((n, q) => n + q.reduce((m, y) => m + y.ate - y.de, 0), 0) / seus.length : null; }, texto = ms => (ms === null || ms === undefined ? null : ms < 10_000 ? `${Math.round(ms)} ms` : emSegundos(ms)), emMais = (a, b) => (a === null || a === undefined || b === null || b === undefined ? null : Math.round(a) === Math.round(b) ? 'igual' : `${a < b ? '−' : '+'}${texto(Math.abs(a - b))}`), diferenca = (a, b) => (a === null || a === undefined || b === null || b === undefined ? null : Math.abs(a - b) < 50 ? '=' : `${a < b ? '−' : '+'}${emSegundos(Math.abs(a - b))}`);
    const medidaDe = e => medidas?.etapas?.[e], tomDa = (a, b) => (a === null || b === null ? T.linha : a - b >= 50 ? T.aviso : a <= b ? T.sucesso : T.texto), doPlano = linhas.flatMap(x => (x.alvo.cadeira.escolhas ?? []).map(e => ({ x, e }))), vagasDe = e => (e.alternativas.length ? e.alternativas.map(a => (Number.isFinite(e.alternativasVagas?.[a]) ? e.alternativasVagas[a] : '–')).join(' → ') : null);
    const respostas = RESPOSTAS_POSSIVEIS.map(ms => ({ ms, total: p.totalCom(ms) })).filter(x => x.total !== null), daMedida = p.totalCom(p.medianaMs ?? NaN), factosDaCorrida = fase === 'depois' ? [] : factosDe(p, estado).filter(([nome]) => !JA_DITOS.has(nome)); // acabada a corrida, a última linha do gráfico já diz o atraso
    const origem = l => ({ titulo: 'Origem das medidas', blocos: [medidas ? factos('k', l, [[medidas.ensaio ? 'Ensaio' : 'Corrida', dataHora(medidas.em, agora)], ['Cadeiras medidas', medidas.cadeiras], ['Resposta do site nessa altura', Number.isFinite(medidas.medianaMs) ? `${Math.round(medidas.medianaMs)} ms` : null], [fase === 'antes' ? 'Resposta do site agora' : 'Resposta do site na abertura', Number.isFinite(p.medianaMs) ? `${Math.round(p.medianaMs)} ms` : null]]) : semDados('k', 'Ainda sem corrida anterior.')(l)] });
    const feito = comPlano({
        nota: p.fimPrevisto !== null ? `tudo pronto em ${fase === 'depois' && p.fim !== null ? emSegundos(p.fim) : `cerca de ${emSegundos(p.fimPrevisto)}`}` : 'sem previsão', pesos: [1.1, 1.1, 1],
        // R595 (D538): o gráfico à largura toda, com a duração de cada etapa dentro da parte dela
        topo: l => { const n = Math.max(1, linhas.length), minimo = linhas.length ? Math.min(2 + n, alturaDaPrevisao(estado) - 2) : 3, alturas = [2 + n, 1 + 2 * n, 1 + 3 * n, 1 + 4 * n]; return { minimo, ideal: linhas.length ? alturas[3] : minimo, alturas, /* as barras com uma, duas ou três linhas, com ou sem ar: nunca sobra uma linha por baixo delas */ desenhar: a => doPainel(Sequencia, { estado, inteira: true }, l, a) }; },
        colunas: [
            [l => ({ titulo: fase === 'antes' ? 'Última medição de cada etapa' : 'Previsto e real em cada etapa', blocos: [!medidas ? semDados('e', 'Ainda sem medidas: fazem-se no ensaio e na primeira corrida.')(l) : fase === 'antes'
                ? tabela(l, [['etapa', vistas], ['medida', vistas.map(e => texto(medidaDe(e)?.ms)), { direita: true }], ['ajuste ao site agora', vistas.map(e => emMais(p.duracao(e), medidaDe(e)?.ms)), { direita: true, sai: 1, cor: T.secundario }]], { chave: 'e' })
                : tabela(l, [['etapa', vistas], ['previsto', vistas.map(e => texto(p.duracao(e))), { direita: true, cor: T.secundario }], ['média real', vistas.map(e => texto(media(e))), { direita: true }], ['diferença', vistas.map(e => emMais(media(e), p.duracao(e))), { direita: true, sai: 1, cor: vistas.map(e => tomDa(media(e), p.duracao(e))) }]], { chave: 'e' })] }),
            ...(medidas ? [l => ({ titulo: 'Parte de cada etapa à espera do site', blocos: [barrasComTexto('w', l, vistas.filter(medidaDe).map(e => ({ nome: e, valor: medidaDe(e).respostas, maximo: medidaDe(e).ms, textos: [`${Math.round(medidaDe(e).respostas / Math.max(1, medidaDe(e).ms) * 100)}%`] })))] })] : []),
            ...(factosDaCorrida.length ? [l => ({ titulo: fase === 'antes' ? 'Previsão' : 'Esta corrida', blocos: [factos('fc', l, factosDaCorrida)] })] : [])],
            [fase === 'depois' && linhas.length ? l => ({ titulo: 'Resultado', blocos: [tabela(l, [['cadeira', linhas.map(x => x.alvo.cadeira.sigla), { cor: linhas.map(x => corDe(x.alvo)), forte: true }], ['turma', linhas.map(x => turmasDe(x.alvo.cadeira))], ['opção', linhas.map(x => (x.situacao !== 'feita' ? 'por concluir' : (x.alvo.cadeira.escolhas ?? []).some(e => e.planoB) ? 'plano B' : 'primeira escolha')), { cor: linhas.map(x => (x.situacao === 'feita' ? T.secundario : T.aviso)) }], ['duração', linhas.map(x => (x.ate !== null && x.de !== null ? emSegundos(x.ate - x.de) : null)), { direita: true, sai: 1 }]], { chave: 'rt' })] })
                : l => ({ titulo: 'Se a turma escolhida esgotar', blocos: doPlano.length ? [tabela(l, [['cadeira', doPlano.map(({ x }) => x.alvo.cadeira.sigla), { cor: doPlano.map(({ x }) => corDe(x.alvo)), forte: true }], ['vagas', doPlano.map(({ e }) => e.vagas), { direita: true, sai: 1, cor: doPlano.map(({ e }) => corDasVagas(e.vagas)) }], ['passa a', doPlano.map(({ e }) => e.alternativas.join(' → ') || 'sem plano B'), { cor: doPlano.map(({ e }) => (e.alternativas.length ? T.texto : T.aviso)) }], ['vagas nessas', doPlano.map(({ e }) => vagasDe(e)), { sai: 2, cor: T.secundario }]], { chave: 'o' })] : [semDados('o', 'todas as cadeiras estão inscritas')(l)] }), ...(fase === 'depois' ? [] : [origem])],
            fase === 'depois' ? [origem] : respostas.length > 1 ? [l => ({ titulo: 'Se o site responder a outro ritmo', blocos: [tabela(l, [['cada resposta', respostas.map(x => (x.ms < 1000 ? `${x.ms} ms` : `${x.ms / 1000} s`)), { direita: true, cor: respostas.map(x => corDaResposta(x.ms)) }], ['tudo pronto em', respostas.map(x => emSegundos(x.total)), { direita: true }], ['diferença', respostas.map(x => diferenca(x.total, daMedida)), { direita: true, sai: 1, cor: T.secundario }]], { chave: 'rs' })] })] : []
        ]
    }, ([daEtapa, doMeio, daDireita]) => ({
        topo: l => { const n = linhas.length; return n ? { minimo: 1 + 2 * n, ideal: 1 + 8 * n, alturas: [2, 3, 4, 5, 6, 7, 8].map(k => 1 + k * n), desenhar: a => doPainel(Sequencia, { estado, inteira: true, grossas: 7 }, l, a) } : null; },
        colunas: [[daEtapa[0]], daEtapa.slice(1).map(f => l => { const x = f(l); return x.titulo.startsWith('Parte') ? { ...x, titulo: 'À espera do site' } : x; }), [doMeio[0]], doMeio.slice(1), daDireita].filter(c => c.length)
    })), pesosDaFila = { 5: fase === 'antes' ? [41, 25, 40, 37, 41] : [43, 25, 39, 36, 41], 4: [50, 32, 48, 48] };
    return { ...feito, plano: { ...feito.plano, pesos: pesosDaFila[feito.plano.colunas.length] } };
}

// ── 9 · Vagas ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** As barras de um total ao longo das leituras: uma por leitura, da mesma largura, com o valor em cima e a data por baixo. */
function barrasDasLeituras(leituras, valores, l, altura, cor) {
    const cada = 8, cabem = Math.max(1, Math.floor(l / cada)), vistas = leituras.slice(-cabem), seus = valores.slice(-cabem), topo = Math.max(1, ...seus), alto = Math.max(1, altura - 2), largas = Math.min(14, Math.floor(l / vistas.length));
    const meia = (texto, n) => { const s = caber(texto, Math.min(n, comprimento(texto))), a = Math.floor((n - comprimento(s)) / 2); return ' '.repeat(a) + s + ' '.repeat(n - a - comprimento(s)); }, alturas = seus.map(v => Math.round(v / topo * (alto - 1)));
    return [
        ...Array.from({ length: alto }, (_, y) => linha(`y${y}`, ...alturas.map((a, k) => { const daqui = alto - 1 - y; return daqui < a ? [' ', celulas(largas - 2, cor, '█', `b${k}`), ' '] : daqui === a ? t(meia(String(seus[k]), largas), T.texto, { key: `n${k}` }) : ' '.repeat(largas); }).flat())),
        linha('eixo', t('─'.repeat(largas * vistas.length), T.linha)), linha('datas', ...vistas.map(x => { const [d, m] = dataHora(x.em).split(' '); return t(meia(`${d} ${m}`, largas), T.secundario); }))
    ];
}
const deslizando = (estado, a, { codigo, vagas }) => { const d = estado.animacao?.vagas.get(chaveDasVagas(a.nome, codigo)); return d ? aMeio(d.de, vagas ?? 0, d.parte) : vagas ?? 0; };
function dasVagas({ estado }) {
    const leituras = leiturasDasVagas(estado), corDe = doAlvo(estado), agora = agoraDe(estado), cadeiras = estado.alvos.filter(a => a.cadeira).map(a => ({ a, turmas: turmasDaCadeira(estado, a) })).filter(x => x.turmas.length), todas = cadeiras.flatMap(x => x.turmas.map(y => ({ ...y, a: x.a }))), maior = Math.max(escalaDasVagas(estado), ...todas.flatMap(x => [x.vagas ?? 0, x.maxima ?? 0]));
    const chaves = cadeiras.flatMap(({ a, turmas }) => turmas.filter(x => x.papel === 'escolhida').map(x => `${a.nome}|${x.codigo}`)), totais = leituras.map(l => chaves.reduce((n, k) => n + (l.vagas[k] ?? 0), 0)), alteracoes = alteracoesDasVagas(leituras), soma = f => todas.filter(f).reduce((n, x) => n + (x.vagas ?? 0), 0);
    const dasAlteradas = Math.max(12, ...alteracoes.map(x => { const [nome, turma] = x.chave.split('|'); return comprimento(siglaDe(estado, nome)) + comprimento(turma) + 3; }));
    const evolucoes = todas.filter(x => x.papel !== 'outra').map(x => ({ ...x, e: evolucaoDe(leituras, `${x.a.nome}|${x.codigo}`) }));
    const faltam = Date.parse(estado.painel?.agendador?.horaH ?? '') - agora, ultima = estado.alvos.flatMap(a => (a.cadeira?.escolhas ?? []).map(e => e.vagasEm)).filter(Boolean).sort().at(-1);
    const todasAsTurmas = (titulo, quais) => l => ({ titulo, nota: quais.length ? String(quais.reduce((n, x) => n + x.turmas.length, 0)) : '', blocos: quais.length ? quais.map(({ a, turmas }) => turmas.map((x, k) => { const nota = x.papel === 'escolhida' ? 'escolhida' : x.papel === 'alternativa' ? 'plano B' : 'outra', livre = l - larguraDaSigla(estado) - larguraDoCodigo(estado) - 9, comNota = livre - 11 >= 4, barra = Math.max(1, livre - (comNota ? 11 : 0)), cor = corDasVagas(x.vagas, x.papel === 'escolhida' ? corDe(a) : T.secundario), valor = Number.isFinite(x.vagas) ? `${x.vagas}${x.maxima ? `/${x.maxima}` : ''}` : '–'; return linha(`v${a.nome}${k}`, t(caber(k ? '' : a.cadeira.sigla, larguraDaSigla(estado)), corDe(a), { bold: true }), t(caber(x.codigo, larguraDoCodigo(estado)), x.papel === 'outra' ? T.secundario : T.texto, { bold: x.papel === 'escolhida' }), h(Medidor, { valor: deslizando(estado, a, x), maximo: maior, largura: barra, cor }), t(`${valor.padStart(7)}${Number.isFinite(x.vagas) && x.vagas <= POUCAS_VAGAS ? ' ⚠' : '  '}`, corDasVagas(x.vagas)), t(comNota ? ` ${nota.padEnd(10)}` : '', T.secundario)); })) : [semDados('v')(l)] });
    return comPlano({
        nota: ultima ? `lidas ${quando(Date.parse(ultima), agora)}` : '', pesos: [1.1, 1, 1],
        colunas: [
            [todasAsTurmas('Todas as turmas', cadeiras)],
            [l => ({ titulo: 'Vagas nas turmas escolhidas', nota: leituras.length > 1 ? `últimas ${Math.min(leituras.length, Math.max(1, Math.floor(l / 8)))} leituras` : '', minimo: leituras.length > 1 ? 8 : 2, ideal: leituras.length > 1 ? 20 : 2, desenhar: a => (leituras.length > 1 ? barrasDasLeituras(leituras, totais, l, a, T.marca) : semDados('g', 'A evolução aparece a partir da segunda leitura do site.')(l)) }),
            l => ({ titulo: 'Previsão para cada turma', blocos: evolucoes.some(x => x.e.porDia !== null) ? [tabela(l, [['turma', evolucoes.map(x => `${x.a.cadeira.sigla} ${x.codigo}`), { cor: evolucoes.map(x => (x.papel === 'escolhida' ? corDe(x.a) : T.secundario)), forte: evolucoes.map(x => x.papel === 'escolhida') }], ['ritmo', evolucoes.map(x => ritmoEscrito(x.e)), { sai: 1 }], ...(faltam > 0 ? [['vagas à hora H', evolucoes.map(x => vagasDaquiA(x.vagas, x.e.porDia, faltam)), { direita: true, cor: evolucoes.map(x => corDasVagas(vagasDaquiA(x.vagas, x.e.porDia, faltam))) }]] : []), ['esgota', evolucoes.map(x => (x.vagas === 0 ? 'sem vagas' : x.e.esgotaEm === null ? null : `daqui a ${emPlural(Math.max(1, Math.round(x.e.esgotaEm)), 'dia', 'dias')}`)), { cor: evolucoes.map(x => (x.vagas === 0 ? T.vermelho : x.e.esgotaEm !== null && x.e.esgotaEm < 7 ? T.aviso : T.secundario)) }]], { chave: 'ri' })] : [semDados('ri', 'O ritmo mede-se entre leituras com meio dia de intervalo, pelo menos.')(l)] })],
            [l => ({ titulo: 'Últimas alterações', nota: alteracoes.length ? String(alteracoes.length) : '', minimo: Math.min(4, Math.max(1, alteracoes.length)), ideal: Math.max(1, Math.min(24, alteracoes.length)), desenhar: a => (alteracoes.length ? alteracoes.slice(0, a).map((x, k) => { const [nome, turma] = x.chave.split('|'), sigla = siglaDe(estado, nome); return linha(`al${k}`, t(`${dataHora(x.em, agora).padEnd(14)}`, T.secundario), t(caber(`${sigla} ${turma}`, dasAlteradas), coresDasCadeiras(estado)(sigla)), t(`${x.de} → ${x.para}`, x.para < x.de ? T.aviso : T.sucesso)); }) : semDados('al', 'Sem alterações entre leituras.')(l)) }),
            l => ({ titulo: 'Totais', blocos: [factos('to', l, [['Vagas no plano B', soma(x => x.papel === 'alternativa')], ['Vagas em todas as turmas', soma(() => true)], [`Turmas com ${POUCAS_VAGAS} vagas ou menos`, todas.filter(x => Number.isFinite(x.vagas) && x.vagas <= POUCAS_VAGAS).length], ['Turmas sem vagas', todas.filter(x => x.vagas === 0).length]])] })]
        ]
    }, ([, [evolucao, previstas], [alteradas, dosTotais]]) => {
        const escolhidas = todas.filter(x => x.papel === 'escolhida'), outras = cadeiras.map(x => ({ ...x, turmas: x.turmas.filter(y => y.papel !== 'escolhida') })).filter(x => x.turmas.length), n = escolhidas.length;
        return {
            // cada turma escolhida: uma linha com o que é e quantas vagas tem, e por baixo a barra dela, da grossura que a altura deixar
            topo: l => (n ? { minimo: 3 * n - 1, ideal: 8 * n - 1, alturas: [3, 4, 5, 6, 7, 8].map(k => k * n - 1), desenhar: a => {
                const cada = Math.floor((a + 1) / n);
                return escolhidas.flatMap((x, k) => {
                    const cor = corDasVagas(x.vagas, corDe(x.a)), sabe = Number.isFinite(x.vagas), valor = !sabe ? 'sem dados' : `${x.vagas}${x.maxima ? ` de ${x.maxima}` : ''} ${(x.maxima ?? x.vagas) === 1 ? 'vaga' : 'vagas'}${x.vagas <= POUCAS_VAGAS ? '   ⚠ poucas vagas' : ''}`, titulo = `${x.a.cadeira.sigla} ${x.codigo}`, nome = `   ${x.a.nome}${x.planoB ? '   plano B, em uso' : ''}`;
                    return [linha(`n${k}`, t(titulo, corDe(x.a), { bold: true }), t(caber(nome, l - comprimento(titulo) - comprimento(valor)), T.secundario), t(valor, corDasVagas(x.vagas), { bold: true })), ...barraAlta(`b${k}`, deslizando(estado, x.a, x) / maior, cor, l, cada - 2), ...(k < n - 1 ? [linha(`ar${k}`, ' ')] : [])];
                });
            } } : null), pesos: [1.05, 1, 1.15, 0.85],
            colunas: [[todasAsTurmas('Outras turmas', outras)], [evolucao], [previstas], [alteradas, dosTotais]]
        };
    });
}

const CONTEUDOS = { 1: daHoraH, 2: daProntidao, 3: daLigacao, 4: daSemana, 5: dosAlvos, 6: doRegisto, 7: dosControlos, 8: daSequencia, 9: dasVagas };

/** As linhas de um painel ampliado, e quantas ficam por ver. Puro. */
export function linhasDoAmpliado(numero, dados, largura, altura, desloca = 0) {
    const conteudo = CONTEUDOS[numero](dados, largura - 4), r = desenharConteudo(conteudo, largura - 4, altura - 2, desloca);
    return { ...r, conteudo };
}
/** O painel ampliado. `aoRolar` recebe quantas linhas há para percorrer com ↑↓ e se começa pelo fim (o registo). */
export function Ampliado({ numero, desloca = 0, aoRolar, largura, altura, n, foco, ...dados }) {
    const { linhas, porVer, conteudo, noPlano } = linhasDoAmpliado(numero, dados, largura, altura, desloca), nome = NOMES_DOS_PAINEIS[numero], andou = Math.min(desloca, porVer), falta = porVer - andou;
    useEffect(() => { aoRolar?.(porVer, Boolean(conteudo.doFim)); });
    const rolo = !porVer ? '' : conteudo.doFim ? (andou ? `↓ ${andou} mais recentes` : `↑ ${falta} anteriores`) : falta ? `↓ mais ${emPlural(falta, 'linha', 'linhas')}` : '↑ fim', notas = [[conteudo.nota, rolo].filter(Boolean).join('   '), rolo || conteudo.nota, ''];
    return h(Painel, { n, foco, nome, nota: noPlano && conteudo.plano.nota !== undefined ? conteudo.plano.nota : notas.find(x => comprimento(x ?? '') <= largura - comprimento(nome) - 12) ?? '', tom: conteudo.tom, ponto: conteudo.ponto, largura, altura }, ...linhas);
}
