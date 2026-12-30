// R594 (D534): o que cada painel mostra quando ocupa o ecrã todo: não o mesmo em grande, mas tudo o que se sabe do assunto. O ecrã principal não paga por isto: os dados a mais (`painel.fundo`)
// só se leem com um painel ampliado. A disposição está em `ampliados.js` e as contas em `dados-dos-ampliados.js`.
import { createElement as h, useEffect } from 'react';
import { Box } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Medidor, Painel, celulas, pintar, quebrarEmLinhas } from './pecas.js';
import { bocadosDoPar, caber, comprimento, horaDe, linha, t } from './escrita.js';
import { PARA_DUAS, PARA_TRES, desenharConteudo, paragrafo, tabela } from './ampliados.js';
import { DIAS, agoraDe, alteracoesDasVagas, dataHora, diasDaSemana, distribuicao, emHoras, emPlural, minutos, emTempo, evolucaoDe, leiturasDasVagas, nomeDoDia, ocupacaoPorHora, percentil, quando, turmasDaCadeira } from './dados-dos-ampliados.js';
import { HoraH, Ligacao, NOMES_DOS_PAINEIS, Semana, alturaDaContagem, corDaFrase, linhaDoControlo, pormenorDaProntidao } from './paineis.js';
import { Sequencia, alturaDaPrevisao, emSegundos } from './painel-previsao.js';
import { ETAPAS_PREVISTAS, previsaoDe } from './previsao.js';
import { aMeio } from './animacoes.js';
import { horarioQueCabe } from './grelha.js';
import { POUCAS_VAGAS, chaveDasVagas, escalaDasVagas, horarioCurto, passoFeito, turmasDe } from './dados-dos-paineis.js';
import { coresDasCadeiras, desdeAHoraH, temposDaCorrida } from './paineis-de-voo.js';
import { corDaResposta } from './curva.js';
import { COMANDOS, GRUPOS } from './paleta.js';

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
const escritaDosDocentes = docentes => docentes.join(', ');

// ── 1 · Hora H ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const VERIFICA = { 'T-60': 'Computador, rede e relógio, sessão, horários e página de inscrição.', 'T-10': 'Computador, rede e relógio, sessão, horários e página de inscrição.', 'T-2': 'Computador, rede e relógio.' };
const ANTES_DE_H = { 'T-60': 60, 'T-10': 10, 'T-2': 2 };
function daHoraH({ estado }) {
    const { agendador, aberturas = [], cadeiras = [] } = estado.painel ?? {}, agora = agoraDe(estado), horaH = Date.parse(agendador?.horaH ?? aberturas[0]?.em ?? ''), temH = Number.isFinite(horaH), corDe = doAlvo(estado);
    const pontos = estado.pontos.map(p => { const nome = p.nome.trim(); return { nome, em: temH && ANTES_DE_H[nome] ? horaH - ANTES_DE_H[nome] * 60_000 : null, feito: p.feito || (temH && agora >= horaH) }; });
    const prev = previsaoDe(estado), nesta = prev.linhas.map(x => x.alvo), fins = cadeiras.filter(c => c.fimInscricoes), abre = c => Date.parse(c.abertura ?? '') || horaH;
    const marcos = [
        ...(agendador?.iniciadoEm ? [[Date.parse(agendador.iniciadoEm), 'Agendador iniciado']] : []), ...(estado.painel?.leitura?.em ? [[Date.parse(estado.painel.leitura.em), 'Leitura dos horários e das vagas']] : []),
        ...pontos.filter(p => p.em).map(p => [p.em, `Ponto de controlo ${p.nome}`]), ...(temH ? [[horaH, 'Abertura das inscrições', true]] : []),
        ...(temH && prev.fase === 'antes' && prev.completa && prev.fimPrevisto !== null ? [[horaH + prev.fimPrevisto, 'Última cadeira pronta (previsão)']] : []),
        ...fins.map(c => [Date.parse(c.fimInscricoes), `Fim das inscrições de ${c.sigla}`])
    ].filter(([em]) => Number.isFinite(em)).sort((a, b) => a[0] - b[0]);
    return {
        topo: l => ({ minimo: 10, ideal: Math.max(10, Math.min(28, alturaDaContagem(l + 4) - 2)), desenhar: a => doPainel(HoraH, { estado }, l, a) }),
        colunas: [
            [l => ({ titulo: 'Pontos de controlo', nota: pontos.length ? `${pontos.filter(p => p.feito).length} de ${pontos.length}` : '', blocos: !pontos.length ? [semDados('p')(l)] : [
                ...pontos.map(p => [linha(`p${p.nome}`, t(p.feito ? '✓ ' : '○ ', p.feito ? T.sucesso : T.secundario), ...bocadosDoPar(l - 2, p.nome, p.em ? `${dataHora(p.em, agora)}   ${quando(p.em, agora).padStart(doMaior(pontos.map(x => x.em), agora))}` : '–', T.texto, T.texto)), ...paragrafo(`v${p.nome}`, `Verifica: ${(VERIFICA[p.nome] ?? '').replace(/^./, x => x.toLowerCase())}`, l, T.secundario, 2)]),
                paragrafo('repete', 'Uma verificação que falha repete-se até ao ponto seguinte. À hora H a inscrição avança sempre.', l)] }),
            l => ({ titulo: 'Relógio', blocos: [factos('r', l, [['Hora deste computador', estado.agora], ['Diferença para o site', Number.isFinite(agendador?.desvioRelogioMs) ? `${agendador.desvioRelogioMs > 0 ? '+' : ''}${Math.round(agendador.desvioRelogioMs)} ms` : 'sem dados', Math.abs(agendador?.desvioRelogioMs ?? 0) >= 1000 ? T.vermelho : T.texto],
                ['Margem da medida', Number.isFinite(agendador?.incertezaRelogioMs) ? `±${Math.round(agendador.incertezaRelogioMs)} ms` : null], ['Fuso horário', Intl.DateTimeFormat().resolvedOptions().timeZone]])] })],
            [l => ({ titulo: 'Linha do tempo', blocos: [marcos.length ? marcos.map(([em, nome, forte], k) => { const ponto = t(em <= agora ? '● ' : '○ ', em <= agora ? T.marca : T.secundario), data = t(`${dataHora(em, agora).padEnd(14)} `, T.secundario), cor = forte ? T.marca : T.texto, cheia = 17 + comprimento(nome) + 2 + comprimento(quando(em, agora)) <= l, lado = cheia ? quando(em, agora) : ''; return 17 + comprimento(nome) <= l ? [linha(`m${k}`, ponto, data, t(caber(nome, l - 17 - comprimento(lado)), cor, { bold: Boolean(forte) }), t(lado, T.secundario))] : [linha(`m${k}`, ponto, data), ...paragrafo(`mn${k}`, nome, l, cor, 2)]; }).flat() : semDados('m')(l)] }),
            l => ({ titulo: 'Aberturas marcadas', nota: aberturas.length ? String(aberturas.length) : '', blocos: aberturas.length ? aberturas.map((a, k) => [...facto(`a${k}`, l, dataHora(a.em, agora), quando(Date.parse(a.em), agora)), ...paragrafo(`c${k}`, a.cadeiras ? a.cadeiras.join(', ') : 'Todas as cadeiras da configuração.', l, T.secundario, 2)]) : [semDados('a', 'nenhuma abertura marcada')(l)] }),
            l => ({ titulo: 'O que acontece à hora H', blocos: [[['1', 'O browser abre e a sessão fica pronta minutos antes da abertura.'], ['2', 'À hora do site, a primeira cadeira abre logo.'], ['3', 'Em cada cadeira: marcar a turma, gravar e confirmar na lista de inscrições.'], ['4', 'Uma turma sem vagas passa à seguinte do plano B.'], ['5', 'No fim, o resultado é conferido na lista e segue o aviso.']].flatMap(([n, texto]) => quebrarEmLinhas(texto, l - 3).map((x, j) => linha(`h${n}${j}`, t(j ? '   ' : `${n}  `, T.marca), t(x, T.secundario))))] })],
            [l => ({ titulo: 'Cadeiras nesta abertura', nota: nesta.length ? String(nesta.length) : '', blocos: nesta.length ? [tabela(l, [['cadeira', nesta.map(a => a.cadeira.sigla), { cor: nesta.map(corDe), forte: true }], ['nome', nesta.map(a => a.nome), { sai: 1 }], ['turma', nesta.map(a => turmasDe(a.cadeira))], ['estado', nesta.map(a => a.etapa ?? a.estado), { cor: T.secundario }]], { chave: 'n' })] : [semDados('n', estado.alvos.length ? 'todas as cadeiras estão inscritas' : 'sem cadeiras')(l)] }),
            l => ({ titulo: 'Duração prevista', blocos: [prev.fimPrevisto === null ? semDados('d', 'Sem previsão: as durações medem-se no ensaio e na primeira corrida.')(l) : factos('d', l, [['Primeira cadeira pronta', emSegundos(prev.linhas.find(x => x.previsto)?.previsto.ate ?? 0)], ['Última cadeira pronta', emSegundos(prev.fimPrevisto)], prev.fase !== 'antes' && prev.fim !== null ? ['Nesta corrida', emSegundos(prev.fim)] : null, ['Resposta do site', Number.isFinite(prev.medianaMs) ? `${Math.round(prev.medianaMs)} ms` : null]])] }),
            ...(fins.length || cadeiras.some(c => c.abertura) ? [l => ({ titulo: 'Prazos de cada cadeira', blocos: [tabela(l, [['cadeira', cadeiras.map(c => c.sigla), { cor: cadeiras.map(c => coresDasCadeiras(estado)(c.sigla)), forte: true }], ['abre', cadeiras.map(c => dataHora(abre(c), agora))], ['fecha', cadeiras.map(c => (c.fimInscricoes ? dataHora(c.fimInscricoes, agora) : null))], ['regime', cadeiras.map(c => c.regime), { sai: 1, cor: T.secundario }]], { chave: 'f' })] })] : [])]
        ]
    };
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
const emGB = bytes => `${Math.round(bytes / 2 ** 30)} GB`;
function daProntidao({ estado }) {
    const { agendador, leitura, verificacaoDiaria: diaria, medidas = {}, fundo } = estado.painel ?? {}, agora = agoraDe(estado), lidas = agendador?.verificacoes ?? [], pc = fundo?.computador, certas = estado.prontidao.filter(p => p.ok).length, li = estado.painel?.aoVivo?.ligacao, escolhas = estado.alvos.flatMap(a => a.cadeira?.escolhas ?? []), semPlanoB = estado.alvos.filter(a => a.cadeira && !(a.cadeira.escolhas ?? []).some(e => e.alternativas.length)).map(a => a.cadeira.sigla);
    const medida = (nome, m, texto, boa = true) => (m ? [nome, `${texto}   ${m.medidoEm ? quando(Date.parse(m.medidoEm), agora) : ''}`.trimEnd(), boa ? T.texto : T.aviso] : null);
    const guardadas = [medida('Sessão', medidas.sessao, medidas.sessao?.valida ? 'válida' : 'expirada', medidas.sessao?.valida), medida('Planos B', medidas.cadeias, medidas.cadeias?.seguro ? 'sem sobreposições' : 'com sobreposições', medidas.cadeias?.seguro), medida('Proposta e configuração', medidas.proposta, medidas.proposta?.bate ? 'iguais' : 'diferentes', medidas.proposta?.bate),
        ...(medidas.alertas?.canais ?? []).map(c => [`Aviso por ${CANAIS[c.canal] ?? c.canal}`, c.ok ? 'entregue' : 'sem entrega', c.ok ? T.texto : T.aviso])].filter(Boolean);
    return {
        nota: estado.prontidao.length ? `${certas}/${estado.prontidao.length}` : '', tom: estado.prontidao.some(p => p.ok === false) ? T.vermelho : undefined,
        colunas: [
            [l => ({ titulo: 'Verificações', nota: emPlural(certas, 'certa', 'certas'), blocos: estado.prontidao.length ? estado.prontidao.map(p => {
                const [sinal, cor, resultado] = p.luz ? ['●', T[p.luz], ''] : p.aVerificar ? [estado.animacao?.roda ?? '◌', T.texto, 'a verificar'] : p.ok === null ? ['·', T.secundario, 'sem dados'] : p.ok ? ['✓', T.sucesso, pormenorDaProntidao(p.nome, estado.painel) || 'certa'] : ['✗', T.vermelho, 'falhou'], [confirma, fazer] = CONFIRMA[p.nome] ?? ['', ''];
                return [linha(p.nome, t(`${sinal} `, cor), ...bocadosDoPar(l - 2, p.nome, resultado, p.ok === false ? T.vermelho : T.secundario, T.texto)), ...(confirma ? paragrafo(`c${p.nome}`, confirma, l, T.secundario, 2) : []), ...(p.ok === false && fazer ? paragrafo(`f${p.nome}`, `A fazer: ${fazer}`, l, T.aviso, 2) : [])];
            }) : [semDados('p')(l)] }),
            l => ({ titulo: 'Quando se verifica', blocos: [estado.pontos.length ? estado.pontos.map(p => { const nome = p.nome.trim(), h0 = Date.parse(agendador?.horaH ?? ''), emDe = n => (Number.isFinite(h0) ? h0 - ANTES_DE_H[n] * 60_000 : null), em = emDe(nome), maior = doMaior(estado.pontos.map(x => emDe(x.nome.trim())), agora); return linha(`q${nome}`, t(p.feito ? '✓ ' : '○ ', p.feito ? T.sucesso : T.secundario), ...bocadosDoPar(l - 2, nome, em ? `${dataHora(em, agora)}   ${quando(em, agora).padStart(maior)}` : '–', T.texto, T.texto)); }) : semDados('q', 'Com o agendador em curso, 60, 10 e 2 minutos antes da hora H.')(l)] })],
            [l => ({ titulo: 'Resultados medidos', nota: lidas.length ? String(lidas.length) : '', blocos: lidas.length ? lidas.map(v => { const texto = v.detalhe || (v.ok ? 'verificação concluída sem falhas' : 'verificação com falhas'), base = 2 + 7 + 16; return base + comprimento(texto) <= l
                ? [linha(v.nome, t(v.ok ? '✓ ' : '✗ ', v.ok ? T.sucesso : T.vermelho), t(`${horaDe(v.em) ?? '--:--'}  `, T.secundario), t(caber(v.nome, 16)), t(texto, T.secundario))] : [linha(v.nome, t(v.ok ? '✓ ' : '✗ ', v.ok ? T.sucesso : T.vermelho), ...bocadosDoPar(l - 2, v.nome, horaDe(v.em) ?? '--:--', T.secundario, T.texto)), ...paragrafo(`d${v.nome}`, texto, l, T.secundario, 2)]; }) : [semDados('l', 'As verificações correm com o agendador em curso.')(l)] }),
            l => ({ titulo: 'Este computador', blocos: [pc ? factos('pc', l, [['Sistema', `${pc.sistema} (${pc.arquitetura})`], ['Node.js', pc.node], ['Processadores', pc.processadores], ['Carga no último minuto', pc.sistema === 'Windows' ? null : pc.carga.toFixed(2).replace('.', ',')], ['Memória', emGB(pc.memoriaTotal)], ['Ligado há', emTempo(pc.ligadoHaMs)]]) : semDados('pc')(l)] })],
            [l => ({ titulo: 'Relógio', blocos: [factos('r', l, [['Diferença para o site', Number.isFinite(agendador?.desvioRelogioMs) ? `${agendador.desvioRelogioMs > 0 ? '+' : ''}${Math.round(agendador.desvioRelogioMs)} ms` : 'sem dados', Math.abs(agendador?.desvioRelogioMs ?? 0) >= 1000 ? T.vermelho : T.texto], ['Margem da medida', Number.isFinite(agendador?.incertezaRelogioMs) ? `±${Math.round(agendador.incertezaRelogioMs)} ms` : null]])] }),
            l => ({ titulo: 'Última leitura do site', blocos: [leitura ? factos('u', l, [['Lida', dataHora(leitura.em, agora)], ['Há quanto tempo', quando(Date.parse(leitura.em), agora)], ['Cadeiras', leitura.cadeiras], ['Turmas', leitura.turmas]]) : semDados('u', 'ainda sem leitura')(l)] }),
            l => ({ titulo: 'Configuração', blocos: [factos('cf', l, [['Situação', { ok: 'válida', invalida: 'inválida' }[estado.painel?.configuracao] ?? null], ['Modo', estado.modo === 'simulacao' ? 'simulação' : 'gravação real', estado.modo === 'simulacao' ? T.texto : T.aviso], ['Cadeiras', estado.alvos.length], ['Turmas de plano B', escolhas.reduce((n, e) => n + e.alternativas.length, 0)], ['Sem plano B', semPlanoB.join(', ') || 'nenhuma', semPlanoB.length ? T.aviso : T.texto]])] }),
            l => ({ titulo: 'Ligação ao site', blocos: [li ? factos('li', l, [['Metade das respostas abaixo de', Number.isFinite(li.medianaMs) ? `${Math.round(li.medianaMs)} ms` : null], ['Pedidos na última ligação', li.pedidos], ['Recusados pelo site', li.recusados, li.recusados ? T.aviso : T.texto], ['Sem resposta', li.falhados ?? 0, li.falhados ? T.aviso : T.texto]]) : semDados('li', 'ainda sem ligação')(l)] }),
            l => ({ titulo: 'Medidas guardadas', blocos: [guardadas.length ? factos('g', l, guardadas) : semDados('g', 'O preflight e o ensaio geral guardam aqui o resultado da sessão, dos planos B e dos avisos.')(l)] }),
            l => ({ titulo: 'Em segundo plano', blocos: [factos('s', l, [['Agendador', agendador?.iniciadoEm ? `iniciado em ${dataHora(agendador.iniciadoEm, agora)}` : 'parado'], ['Pontos de controlo feitos', estado.pontos.length ? `${estado.pontos.filter(p => p.feito).length} de ${estado.pontos.length}` : null], ['Verificação diária', diaria?.disponivel ? (diaria.ativa ? 'ativa' : 'desligada') : 'indisponível neste computador'], ['Última verificação diária', diaria?.ultima ? `${diaria.ultima.estado === 'ok' ? 'concluída' : 'sem sucesso'} a ${diaria.ultima.dia}` : null]])] })]
        ]
    };
}

// ── 3 · Ligação ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NOMES_DO_ESTADO = { 2: 'aceites', 3: 'redirecionadas', 4: 'recusadas', 5: 'erro do site' };
const emMs = v => (Number.isFinite(v) ? `${Math.round(v)} ms` : 'sem dados');
function daLigacao({ estado, semMovimento }) {
    const vivo = estado.painel?.aoVivo, li = vivo?.ligacao, amostras = li?.amostras ?? [], tempos = amostras.map(a => a.ms).filter(Number.isFinite), faixas = distribuicao(tempos), maior = Math.max(1, ...faixas.map(f => f.n)), agora = agoraDe(estado);
    const segundos = em => { const d = new Date(em ?? ''); return Number.isNaN(d.getTime()) ? '--:--:--' : d.toLocaleTimeString('pt-PT', { hour12: false }); }, comHora = amostras.some(a => a.em), porEstado = [...amostras.reduce((m, a) => m.set(a.estado ?? null, (m.get(a.estado ?? null) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
    const linhaDaResposta = (chave, a, l, topo) => { const base = (comHora ? 10 : 0) + 9 + 6, barra = Math.max(4, l - base - 1), boa = Number.isFinite(a.ms); return linha(chave, comHora ? t(`${segundos(a.em)}  `, T.secundario) : '', t((boa ? `${Math.round(a.ms)} ms` : '–').padStart(8), boa ? corDaResposta(a.ms) : T.linha), ' ', boa ? h(Medidor, { valor: a.ms, maximo: topo, largura: barra, cor: corDaResposta(a.ms) }) : ' '.repeat(barra), t(String(a.estado ?? '–').padStart(6), a.estado >= 400 ? T.aviso : T.secundario)); };
    const topo = Math.max(1, ...tempos), dentro = tempos.filter(x => x <= 200).length, recentes = [...amostras].reverse(), ativa = vivo?.ativo;
    return {
        nota: li ? (ativa ? 'InforEstudante, em direto' : `última ligação às ${horaDe(vivo.atualizadoEm) ?? '--:--'}`) : 'InforEstudante', ponto: ativa ? estado.animacao?.ponto ?? true : undefined, pesos: [1.25, 1, 1],
        colunas: [
            [l => ({ titulo: 'Tempo de cada resposta', minimo: 14, ideal: 36, desenhar: a => doPainel(Ligacao, { estado, semMovimento }, l, a) }),
            l => ({ titulo: 'Ritmo dos pedidos', blocos: [li ? factos('r', l, [['Situação', ativa ? { maximo: 'ritmo máximo', abrandado: 'abrandado a pedido do site', pausa: 'em pausa a pedido do site' }[li.ritmo] ?? 'sem dados' : 'sem corrida', ativa && li.ritmo !== 'maximo' ? T.aviso : T.texto], ['Pausa pedida pelo site', li.pausaMs ? emSegundos(li.pausaMs) : 'nenhuma'], ['Pedidos nesta ligação', li.pedidos], ['Recusados pelo site', li.recusados, li.recusados ? T.aviso : T.texto], ['Sem resposta', li.falhados ?? 0, li.falhados ? T.aviso : T.texto], ['Páginas abertas', li.paginas]]) : semDados('r', 'sem ligação em curso')(l)] })],
            [l => ({ titulo: 'Distribuição dos tempos', nota: tempos.length ? emPlural(tempos.length, 'resposta', 'respostas') : '', blocos: [faixas.length ? faixas.map((f, k) => { const nome = f.ate === null ? `mais de ${f.de}` : `${f.de} a ${f.ate}`, barra = l - 14 - 11; return linha(`f${k}`, t(`${nome.padStart(12)}  `, T.secundario), h(Medidor, { valor: f.n, maximo: maior, largura: barra, cor: corDaResposta(f.ate === null ? f.de : (f.de + f.ate) / 2) }), t(String(f.n).padStart(5)), t(`${Math.round(f.n / tempos.length * 100)}%`.padStart(6), T.secundario)); }) : semDados('f')(l), ...(faixas.length ? [paragrafo('ms', 'Tempos em milissegundos.', l)] : [])] }),
            l => ({ titulo: 'Resumo', blocos: [tempos.length ? factos('q', l, [['Mais rápida', emMs(Math.min(...tempos)), corDaResposta(Math.min(...tempos))], ['Metade abaixo de', emMs(percentil(tempos, 50)), corDaResposta(percentil(tempos, 50))], ['90% abaixo de', emMs(percentil(tempos, 90)), corDaResposta(percentil(tempos, 90))], ['99% abaixo de', emMs(percentil(tempos, 99)), corDaResposta(percentil(tempos, 99))], ['Mais lenta', emMs(topo), corDaResposta(topo)], ['Média', emMs(tempos.reduce((a, b) => a + b, 0) / tempos.length)], ['Até 200 ms', `${Math.round(dentro / tempos.length * 100)}%`]]) : semDados('q')(l)] }),
            l => ({ titulo: 'Respostas por tipo', blocos: [porEstado.length ? factos('e', l, porEstado.map(([e, n]) => [e ? `${e}  ${NOMES_DO_ESTADO[Math.floor(e / 100)] ?? ''}` : 'sem resposta', String(n), e && e < 400 ? T.texto : T.aviso])) : semDados('e')(l)] }),
            l => ({ titulo: 'As mais lentas', blocos: [tempos.length ? amostras.filter(a => Number.isFinite(a.ms)).sort((a, b) => b.ms - a.ms).slice(0, 5).map((a, k) => linhaDaResposta(`l${k}`, a, l, topo)) : semDados('l')(l)] })],
            [l => ({ titulo: 'Últimas respostas', nota: recentes.length ? 'a mais recente primeiro' : '', minimo: Math.min(12, Math.max(1, recentes.length)), ideal: Math.max(1, recentes.length), rolo: recentes.length, desenhar: (a, desloca) => (recentes.length ? recentes.slice(desloca, desloca + a).map((x, k) => linhaDaResposta(`x${k}`, x, l, topo)) : semDados('x')(l)) })]
        ], agora
    };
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
    const { aulas = [], semHorario = [], alternam = [] } = estado.painel?.semana ?? {}, dias = diasDaSemana(aulas), comAulas = dias.filter(d => d.minutos), maior = Math.max(1, ...dias.map(d => d.minutos)), total = dias.reduce((n, d) => n + d.minutos, 0), furos = dias.flatMap(d => d.furos.map(f => ({ ...f, dia: d.dia })));
    const corDe = coresDasCadeiras(estado), daCadeira = a => estado.alvos.find(x => a.rotulo.startsWith(`${x.cadeira?.sigla} `)), turma = a => { const alvo = daCadeira(a), codigo = a.rotulo.slice((alvo?.cadeira?.sigla ?? '').length + 1); return alvo ? turmasDaCadeira(estado, alvo).find(x => x.codigo === codigo) : null; };
    const lista = [...aulas].sort((a, b) => DIAS.indexOf(a.dia === 'sab' ? 'sáb' : a.dia) - DIAS.indexOf(b.dia === 'sab' ? 'sáb' : b.dia) || a.inicio.localeCompare(b.inicio)), horas = aulas.length ? Math.ceil(Math.max(...aulas.map(a => Number(a.fim.slice(0, 2)) + Number(a.fim.slice(3)) / 60))) - Math.min(...aulas.map(a => Number(a.inicio.slice(0, 2)))) : 3;
    const ocupacao = ocupacaoPorHora(aulas), porCadeira = estado.alvos.filter(a => a.cadeira).map(a => { const suas = aulas.filter(x => x.rotulo.startsWith(`${a.cadeira.sigla} `)); return { sigla: a.cadeira.sigla, n: suas.length, m: suas.reduce((s, x) => s + minutos(x.fim) - minutos(x.inicio), 0) }; }).filter(x => x.n).sort((a, b) => b.m - a.m);
    const livresNoHorario = estado.alvos.filter(a => a.cadeira).flatMap(a => turmasDaCadeira(estado, a).filter(x => x.papel === 'outra').map(x => ({ ...x, sigla: a.cadeira.sigla })));
    const planosB = estado.alvos.filter(a => a.cadeira).map(a => ({ a, outras: turmasDaCadeira(estado, a).filter(x => x.papel === 'alternativa') })), salas = [...new Set(lista.map(a => turma(a)?.sala).filter(Boolean))], livres = dias.filter(d => !d.minutos).map(d => nomeDoDia(d.dia));
    return {
        nota: aulas.length ? `${estado.alvos.length ? `${estado.alvos.filter(a => ['assegurado', 'simulado'].includes(a.estado)).length} de ${estado.alvos.length} ${estado.modo === 'simulacao' ? 'simuladas' : 'confirmadas'}   ` : ''}${emHoras(total)} de aulas em ${emPlural(comAulas.length, 'dia', 'dias')}` : '', pesos: [1.35, 1, 1.05],
        colunas: [
            [l => { const emLista = aulas.length ? doPainel(Semana, { estado }, l, horas + 4).length : 1, grelha = aulas.length > 0 && !horarioQueCabe(aulas, l, 999, [], { folgada: true }).lista; return { minimo: grelha ? horas + 4 : emLista, ideal: grelha ? horas * 6 + 4 : emLista, desenhar: a => doPainel(Semana, { estado }, l, a) }; }],
            [l => ({ titulo: 'Horas por dia', blocos: [aulas.length ? barrasComTexto('hd', l, dias.map(d => ({ nome: nomeDoDia(d.dia), valor: d.minutos, maximo: maior, textos: d.minutos ? [emHoras(d.minutos), `${d.de}–${d.ate}`] : ['livre'] }))) : semDados('h', 'sem horário lido')(l)] }),
            l => ({ titulo: 'Horas por cadeira', blocos: [porCadeira.length ? barrasComTexto('pc', l, porCadeira.map(({ sigla, m, n }) => ({ nome: sigla, cor: corDe(sigla), valor: m, maximo: porCadeira[0].m, textos: [emHoras(m), emPlural(n, 'aula', 'aulas')] }))) : semDados('pc')(l)] }),
            l => ({ titulo: 'Dias com aulas em cada hora', blocos: [ocupacao.length ? barrasComTexto('oc', l, ocupacao.map(o => ({ nome: `${String(o.hora).padStart(2, '0')}:00`, valor: o.dias, maximo: dias.length, textos: [o.dias ? emPlural(o.dias, 'dia', 'dias') : 'livre'] }))) : semDados('oc')(l)] }),
            l => ({ titulo: 'Furos entre aulas', nota: furos.length ? emHoras(furos.reduce((n, f) => n + f.minutos, 0)) : '', blocos: [furos.length ? tabela(l, [['dia', furos.map(f => nomeDoDia(f.dia))], ['das', furos.map(f => f.de), { cor: T.secundario }], ['às', furos.map(f => f.ate), { cor: T.secundario }], ['duração', furos.map(f => emHoras(f.minutos)), { direita: true, cor: furos.map(f => (f.minutos > 120 ? T.aviso : T.texto)) }]], { chave: 'fu' }) : semDados('fu', aulas.length ? 'Nenhum: as aulas de cada dia são seguidas.' : 'sem dados')(l)] }),
            l => ({ titulo: 'Resumo da semana', blocos: [aulas.length ? factos('re', l, [['Total de aulas', emHoras(total)], ['Dias com aulas', `${comAulas.length} de ${dias.length}`], ['Dias livres', livres.join(', ') || 'nenhum'], ['Dia mais longo', (d => `${nomeDoDia(d.dia)}, ${emHoras(d.minutos)}`)(comAulas.reduce((a, b) => (b.minutos > a.minutos ? b : a)))], ['Primeira aula mais cedo', comAulas.map(d => d.de).sort()[0]], ['Última aula mais tarde', comAulas.map(d => d.ate).sort().at(-1)], ['Salas', salas.length ? salas.join(', ') : null], ['Sem horário publicado', semHorario.length ? semHorario.join(', ') : null, T.aviso], ['Em semanas alternadas', alternam.length ? alternam.map(x => `${x.a} e ${x.b}`).join(', ') : null]]) : semDados('re')(l)] })],
            [l => ({ titulo: 'Todas as aulas', nota: lista.length ? String(lista.length) : '', blocos: [lista.length ? tabela(l, [['dia', lista.map(a => a.dia)], ['horas', lista.map(a => `${a.inicio}–${a.fim}`), { cor: T.secundario }], ['aula', lista.map(a => a.rotulo), { cor: lista.map(a => corDe(daCadeira(a)?.cadeira?.sigla)), forte: true }], ['sala', lista.map(a => turma(a)?.sala), { sai: 1 }], ['docente', lista.map(a => escritaDosDocentes(turma(a)?.docentes ?? [])), { cor: T.secundario, sai: 2 }]], { chave: 'au' }) : semDados('au')(l)] }),
            l => ({ titulo: 'O plano B neste horário', blocos: planosB.some(p => p.outras.length) ? planosB.map(({ a, outras }) => (outras.length ? outras.map((x, k) => { const situacao = !x.aulas.length ? 'sem horário lido' : x.choca ? `sobrepõe ${x.choca.rotulo}` : 'cabe', quandoE = horarioCurto(x.horario), lugar = l - larguraDaSigla(estado) - larguraDoCodigo(estado) - comprimento(situacao) - 1; return linha(`b${a.nome}${k}`, t(caber(k ? '' : a.cadeira.sigla, larguraDaSigla(estado)), corDe(a.cadeira.sigla), { bold: true }), t(caber(x.codigo, larguraDoCodigo(estado))), t(caber(comprimento(quandoE) <= lugar ? quandoE : '', Math.max(0, lugar)), T.secundario), ' ', t(situacao, x.choca ? T.aviso : x.aulas.length ? T.sucesso : T.secundario)); }) : [linha(`b${a.nome}`, t(caber(a.cadeira.sigla, larguraDaSigla(estado)), corDe(a.cadeira.sigla), { bold: true }), t('sem plano B', T.aviso))])) : [semDados('b', 'nenhuma turma de plano B')(l)] }),
            ...(livresNoHorario.length ? [l => ({ titulo: 'Outras turmas neste horário', nota: String(livresNoHorario.length), blocos: [tabela(l, [['turma', livresNoHorario.map(x => `${x.sigla} ${x.codigo}`), { cor: livresNoHorario.map(x => corDe(x.sigla)), forte: true }], ['horário', livresNoHorario.map(x => horarioCurto(x.horario)), { cor: T.secundario, sai: 1 }], ['neste horário', livresNoHorario.map(x => (!x.aulas.length ? 'sem horário lido' : x.choca ? `sobrepõe ${x.choca.rotulo}` : 'cabe')), { cor: livresNoHorario.map(x => (x.choca ? T.aviso : x.aulas.length ? T.sucesso : T.secundario)) }]], { chave: 'ou' })] })] : [])]
        ]
    };
}

// ── 5 · Alvos ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NOMES_DAS_ETAPAS = { abrir: 'abrir', marcar: 'marcar', gravar: 'gravar', confirmar: 'confirmar', pronta: 'pronta' };
const ritmoEscrito = e => (e.porDia === null ? null : Math.abs(e.porDia) < 0.05 ? 'sem alteração' : `${e.porDia > 0 ? '−' : '+'}${Math.abs(e.porDia).toFixed(1).replace('.', ',')} por dia`);
function cartaoDaCadeira(estado, alvo, indice, corridas, horaH, agora, leituras, fila) {
    const c = alvo.cadeira, cor = coresDasCadeiras(estado)(c?.sigla), passo = passoFeito(alvo), escolhido = indice === estado.selecionado, tempos = corridas.get(alvo.nome) ?? {};
    return l => {
        const turmas = turmasDaCadeira(estado, alvo), primeira = turmas[0], papel = x => (x.papel === 'escolhida' ? (x.planoB ? 'plano B, em uso' : 'escolhida') : x.papel === 'alternativa' ? `plano B, ${x.ordem}.ª` : x.choca ? `sobrepõe ${x.choca.rotulo}` : x.aulas.length ? 'cabe no horário' : 'fora do plano');
        const vividas = Object.keys(NOMES_DAS_ETAPAS).filter(e => [...corridas.values()].some(x => x?.[e])), faltam = Math.max(0, ...fila.map(a => turmasDaCadeira(estado, a).length)) - turmas.length, evolucoes = turmas.map(x => evolucaoDe(leituras, `${alvo.nome}|${x.codigo}`)), dela = evolucoes[0], seguida = (c?.escolhas ?? []).flatMap(e => [e.turma, ...e.alternativas]);
        const detalhe = alvo.detalhe && !/^turma |^por inscrever/.test(alvo.detalhe) ? alvo.detalhe : '', aoLado = Boolean(detalhe) && 9 + comprimento(alvo.etapa ?? alvo.estado) + comprimento(detalhe) + (l >= 60 ? 19 : 0) <= l;
        const estadoDela = linha('estado', t('■'.repeat(passo), cor), t('□'.repeat(4 - passo), T.linha), t(`  ${alvo.etapa ?? alvo.estado}`, alvo.estado === 'assegurado' ? T.sucesso : T.texto), t(aoLado ? `   ${detalhe}` : '', T.secundario), t(l >= 60 ? `   ${indice + 1}.ª a inscrever` : '', T.secundario));
        return { titulo: `${escolhido ? '▌' : ''}${c?.sigla ? `${c.sigla}  ` : ''}${alvo.nome}`, nota: '', cor, blocos: [
            [estadoDela, ...(detalhe && !aoLado ? paragrafo('detalhe', detalhe, l) : [])], factos('c', l, [['Ordem de tentativa', seguida.join(' → ')], Number.isFinite(primeira?.vagas) ? ['Vagas na escolhida', `${primeira.vagas}${primeira.maxima ? ` de ${primeira.maxima}` : ''}`, corDasVagas(primeira.vagas)] : null, dela?.porDia !== null && dela?.porDia !== undefined ? ['Ritmo das vagas', ritmoEscrito(dela)] : null, primeira?.docentes.length ? ['Docente', escritaDosDocentes(primeira.docentes)] : null, c?.regime ? ['Regime', c.regime] : null, c?.abertura ? ['Abertura', dataHora(c.abertura, agora)] : null, c?.fimInscricoes ? ['Fim das inscrições', dataHora(c.fimInscricoes, agora)] : null]),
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
    const todas = estado.alvos.flatMap(a => turmasDaCadeira(estado, a)), escolhidas = todas.filter(x => x.papel === 'escolhida');
    if (cartoes.length) colunas.at(-1).push(l => ({ titulo: 'No conjunto', blocos: [factos('g', l, [['Cadeiras inscritas', estado.contagem.replace('/', ' de ')], ['Turmas conhecidas', todas.length], ['Vagas nas escolhidas', escolhidas.reduce((n, x) => n + (x.vagas ?? 0), 0)], ['Turmas de plano B', todas.filter(x => x.papel === 'alternativa').length], ['Sem plano B', estado.alvos.filter(a => a.cadeira && !(a.cadeira.escolhas ?? []).some(e => e.alternativas.length)).map(a => a.cadeira.sigla).join(', ') || 'nenhuma'], [`Escolhidas com ${POUCAS_VAGAS} vagas ou menos`, escolhidas.filter(x => Number.isFinite(x.vagas) && x.vagas <= POUCAS_VAGAS).length]])] }));
    return { nota: estado.contagem, iguais: true, colunas: cartoes.length ? colunas : [[l => ({ blocos: [semDados('a', 'sem cadeiras na configuração')(l)] })]] };
}

// ── 6 · Registo ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NOMES_DOS_ACONTECIMENTOS = { vagas: 'vagas', comecou: 'início', ritmo: 'ritmo', recusa: 'recusa', falha: 'falha', confirmada: 'confirmada', simulada: 'simulada' };
function doRegisto({ estado, consola }) {
    const doLog = consola?.length ? consola : estado.registo.map(r => `${r.hora}  ${r.texto}`), completo = Boolean(consola?.length), agora = agoraDe(estado);
    const acontecimentos = [...(estado.painel?.aoVivo?.acontecimentos ?? [])].reverse(), semHora = x => x.replace(/^\S*\d{2}:\d{2}\S*\s+/, ''), falhas = doLog.filter(x => corDaFrase(semHora(x)) === T.vermelho), avisos = doLog.filter(x => corDaFrase(semHora(x)) === T.aviso);
    const partidas = l => doLog.flatMap((x, k) => { const hora = /^\S*\d{2}:\d{2}\S*\s+/.exec(x)?.[0] ?? '', recuo = l >= 60 ? hora.length : 0, cor = corDaFrase(semHora(x)); return quebrarEmLinhas(semHora(x), l - (recuo || 2)).map((p, j) => (recuo ? [j ? ' '.repeat(recuo) : hora, p, cor] : [j ? '  ' : hora, p, cor])).flatMap((y, j) => (recuo || j || !hora ? [[...y, `${k}.${j}`]] : [[hora.trimEnd(), '', cor, `${k}.h`], ['  ', y[1], cor, `${k}.${j}`]])); });
    return {
        nota: completo ? 'completo, ao vivo' : 'em direto', pesos: [2.6, 1], emDuas: [[0], [1]],
        colunas: [
            [l => { const todas = partidas(l); return { titulo: completo ? 'agendador.log' : 'Esta corrida', nota: emPlural(doLog.length, 'linha', 'linhas'), minimo: 8, ideal: Infinity, rolo: todas.length, desenhar: (a, desloca) => { const fim = Math.max(a, todas.length - desloca); return todas.slice(Math.max(0, fim - a), fim).map(([hora, texto, cor, k]) => linha(k, t(hora, T.secundario), t(texto, cor))); } }; }],
            [l => ({ titulo: 'Acontecimentos', nota: acontecimentos.length ? String(acontecimentos.length) : '', minimo: Math.min(6, Math.max(2, acontecimentos.length)), ideal: Math.max(2, acontecimentos.length), desenhar: a => (acontecimentos.length ? acontecimentos.slice(0, a).map((x, k) => { const d = new Date(x.em ?? ''), hora = Number.isNaN(d.getTime()) ? '--:--:--' : d.toLocaleTimeString('pt-PT', { hour12: false }), sigla = x.cadeira ? siglaDe(estado, x.cadeira) : ''; return linha(`a${k}`, t(`${hora}  `, T.secundario), t(sigla ? `${sigla} ` : '', coresDasCadeiras(estado)(sigla), { bold: true }), t(caber([x.turma, x.texto ?? NOMES_DOS_ACONTECIMENTOS[x.tipo] ?? x.tipo].filter(Boolean).join('  '), Math.max(1, l - 10 - (sigla ? comprimento(sigla) + 1 : 0))))); }) : semDados('a', 'Sem acontecimentos nesta ligação.')(l)) }),
            l => ({ titulo: 'Avisos e falhas', nota: String(avisos.length + falhas.length), blocos: avisos.length + falhas.length ? [...falhas.slice(-4), ...avisos.slice(-4)].map((x, k) => paragrafo(`f${k}`, semHora(x), l, corDaFrase(semHora(x)))) : [semDados('f', 'Nenhum nas linhas à vista.')(l)] }),
            l => ({ titulo: 'Resumo', blocos: [factos('s', l, [['Linhas lidas', doLog.length], ['Falhas', falhas.length, falhas.length ? T.vermelho : T.texto], ['Avisos', avisos.length, avisos.length ? T.aviso : T.texto], ['Agendador iniciado', estado.painel?.agendador?.iniciadoEm ? dataHora(estado.painel.agendador.iniciadoEm, agora) : null], ['Cadeiras', estado.contagem.replace('/', ' de ')]])] })]
        ], doFim: true
    };
}

// ── 7 · Controlos ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TECLAS = [['1 a 9', 'escolher um painel; a mesma tecla outra vez amplia-o'], ['Tab', 'painel seguinte; com Shift, o anterior'], ['Enter', 'ampliar o painel escolhido, ou reduzi-lo'], ['Esc', 'volta'], ['↑ ↓', 'escolher uma cadeira ou percorrer um painel ampliado'], ['Ctrl+C', 'sair; pede confirmação com um segundo Ctrl+C']];
const RATO = [['clique', 'escolher um painel, uma cadeira ou um controlo'], ['segundo clique', 'ampliar o painel'], ['roda', 'o mesmo que ↑ ↓']];
function dosControlos({ estado, controlos = [], refControlos }) {
    const comandos = grupo => l => { const seus = COMANDOS.filter(c => c.grupo === grupo), nome = Math.max(...seus.map(c => comprimento(c.nome))) + 3; return { titulo: GRUPOS[grupo], nota: String(seus.length), blocos: seus.map(c => (l - nome >= 24 ? quebrarEmLinhas(c.descricao, l - nome).map((x, j) => linha(`${c.nome}${j}`, t(caber(j ? '' : `/${c.nome}`, nome), c.cuidado ? T.aviso : T.marca), t(x, T.secundario))) : [linha(c.nome, t(`/${c.nome}`, c.cuidado ? T.aviso : T.marca)), ...paragrafo(`d${c.nome}`, c.descricao, l, T.secundario, 2)])) }; };
    const explicadas = (chave, lista) => l => lista.map(([k, texto]) => quebrarEmLinhas(texto, l - 17).map((x, j) => linha(`${chave}${k}${j}`, t(caber(j ? '' : k, 17), T.marca), t(x, T.secundario))));
    return {
        nota: 'tecla ou clique', pesos: [1, 1.2, 1.2],
        colunas: [
            [l => ({ titulo: 'Neste momento', blocos: [controlos.map((c, k) => h(Box, { key: `c${k}`, ...(k ? {} : { ref: refControlos }), flexShrink: 0, width: l }, linhaDoControlo(c, l)))] }), l => ({ titulo: 'Teclas dos painéis', blocos: explicadas('t', TECLAS)(l) }), l => ({ titulo: 'Rato', blocos: explicadas('r', RATO)(l) }),
            l => ({ titulo: 'Comandos', blocos: [paragrafo('como', 'A tecla / abre a lista e corre o comando escolhido dentro do sniper. A amarelo, os que podem gravar inscrições a sério; esses pedem sempre confirmação.', l), factos('m', l, [['Modo', estado.modo === 'simulacao' ? 'simulação' : 'gravação real', estado.modo === 'simulacao' ? T.texto : T.aviso]])] })],
            [comandos('inscricoes')], [comandos('conta'), comandos('diagnostico')]
        ]
    };
}

// ── 8 · Sequência ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
function daSequencia({ estado }) {
    const p = previsaoDe(estado), { linhas, etapas, medidas, fase } = p, corDe = doAlvo(estado), agora = agoraDe(estado), antes = estado.painel?.aoVivo?.passosAntes, estas = estado.painel?.aoVivo?.passos, siglas = linhas.map(x => x.alvo.cadeira.sigla), vistas = estado.modo === 'simulacao' ? ETAPAS_PREVISTAS.slice(0, 2) : ETAPAS_PREVISTAS;
    const daEtapa = (x, e) => { const seus = x.partes.filter(q => q.etapa === e); return seus.length ? seus.reduce((n, q) => n + q.ate - q.de, 0) : null; }, texto = ms => (ms === null || ms === undefined ? null : emSegundos(ms)), feita = x => x.partes.some(q => q.feito);
    const tabelaDasEtapas = l => tabela(l, [['cadeira', [...siglas, 'previsto'], { cor: [...linhas.map(x => corDe(x.alvo)), T.secundario], forte: siglas.map(() => true) }], ...vistas.map(e => [e, [...linhas.map(x => texto(daEtapa(x, e))), texto(p.duracao(e))], { direita: true, sai: l < 50 ? 1 : 0, cor: [...linhas.map(x => (feita(x) ? T.texto : T.secundario)), T.secundario] }]),
        ['total', [...linhas.map(x => texto(x.partes.length ? x.partes.reduce((n, q) => n + q.ate - q.de, 0) : null)), etapas.length ? texto(etapas.reduce((n, e) => n + (p.duracao(e) ?? 0), 0)) : null], { direita: true, sai: 3 }], ['pronta', [...linhas.map(x => texto(x.ate)), null], { direita: true, sai: l < 50 ? 0 : 4 }]], { chave: 'e' });
    const comparar = fase === 'depois' && antes && estas ? [['Esta corrida', estas], ['A anterior', antes]] : null, ordem = Object.fromEntries((estado.painel?.ordem ?? []).map((n, k) => [n, k + 1]));
    return {
        nota: p.fimPrevisto !== null ? `tudo pronto em ${fase === 'depois' && p.fim !== null ? emSegundos(p.fim) : `cerca de ${emSegundos(p.fimPrevisto)}`}` : 'sem previsão', pesos: [1.2, 1, 1],
        topo: l => { const minimo = Math.max(3, alturaDaPrevisao(estado) - 2), n = Math.max(1, linhas.length); return { minimo, ideal: linhas.length ? 2 + n * 4 + (n - 1) : minimo, desenhar: a => doPainel(Sequencia, { estado }, l, a) }; },
        colunas: [
            [l => ({ titulo: fase === 'antes' ? 'Duração prevista de cada etapa' : 'Duração de cada etapa', blocos: linhas.length ? [tabelaDasEtapas(l), paragrafo('nota', fase === 'antes' ? 'As durações vêm da última medição, ajustadas ao tempo de resposta do site neste momento.' : 'A claro, o que já aconteceu nesta corrida; a última linha é a previsão.', l)] : [semDados('e', 'todas as cadeiras estão inscritas')(l)] })],
            [l => ({ titulo: 'À espera do site', blocos: [medidas ? vistas.filter(e => medidas.etapas[e]).map(e => { const { ms, respostas } = medidas.etapas[e], nota = `${emSegundos(respostas)} de ${emSegundos(ms)}`, barra = Math.max(4, l - 11 - 17 - 5); return linha(`w${e}`, t(caber(e, 11)), h(Medidor, { valor: respostas, maximo: ms, largura: barra, cor: T.marca }), t(nota.padStart(17), T.secundario), t(`${Math.round(respostas / Math.max(1, ms) * 100)}%`.padStart(5))); }) : semDados('w', 'Ainda sem medidas: fazem-se no ensaio e na primeira corrida.')(l), ...(medidas ? [paragrafo('wn', 'O resto de cada etapa é trabalho do próprio computador.', l)] : [])] }),
            l => ({ titulo: 'Comparação com a corrida anterior', blocos: comparar ? [tabela(l, [['etapa', ETAPAS_PREVISTAS], ...comparar.map(([nome, m]) => [nome, ETAPAS_PREVISTAS.map(e => texto(m.etapas[e]?.ms)), { direita: true, sai: m === antes ? 1 : 0 }]), ['diferença', ETAPAS_PREVISTAS.map(e => { const a = antes.etapas[e]?.ms, b = estas.etapas[e]?.ms; return a && b ? `${b < a ? '−' : '+'}${emSegundos(Math.abs(b - a))}` : null; }), { direita: true, cor: ETAPAS_PREVISTAS.map(e => ((estas.etapas[e]?.ms ?? 0) > (antes.etapas[e]?.ms ?? 0) ? T.aviso : T.sucesso)) }]], { chave: 'k' })]
                : [medidas ? factos('k', l, [['Corrida anterior', dataHora(medidas.em, agora)], ['Origem', medidas.ensaio ? 'ensaio' : 'corrida'], ['Cadeiras medidas', medidas.cadeiras], ['Resposta do site nessa altura', Number.isFinite(medidas.medianaMs) ? `${Math.round(medidas.medianaMs)} ms` : null], ['Resposta do site agora', Number.isFinite(p.medianaMs) ? `${Math.round(p.medianaMs)} ms` : null], ['Previsto para esta', p.fimPrevisto !== null ? emSegundos(p.fimPrevisto) : null]]) : semDados('k', 'Ainda sem corrida anterior.')(l)] })],
            [l => ({ titulo: 'Ordem e plano B', blocos: linhas.length ? [tabela(l, [['ordem', linhas.map((x, k) => `${ordem[x.alvo.nome] ?? k + 1}.ª`), { sai: 1 }], ['cadeira', siglas, { cor: linhas.map(x => corDe(x.alvo)), forte: true }], ['turmas e plano B', linhas.map(x => (x.alvo.cadeira.escolhas ?? []).map(e => [e.turma, ...e.alternativas].join(' → ')).join(' + '))], ['vagas', linhas.map(x => (x.alvo.cadeira.escolhas ?? []).map(e => (Number.isFinite(e.vagas) ? e.vagas : '–')).join(' + ')), { direita: true, cor: linhas.map(x => corDasVagas(Math.min(...(x.alvo.cadeira.escolhas ?? []).map(e => e.vagas ?? Infinity)))), sai: 2 }]], { chave: 'o' })] : [semDados('o')(l)] }),
            l => ({ titulo: 'Leitura do gráfico', blocos: [paragrafo('g1', 'Cada barra começa quando a cadeira é aberta e acaba quando fica pronta. Os tons escuros são a previsão; os claros, o que já aconteceu.', l), paragrafo('g2', 'Uma turma sem vagas passa logo à seguinte do plano B, na mesma cadeira. As etapas por medir não entram na previsão.', l)] })]
        ]
    };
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
    const evolucoes = todas.filter(x => x.papel !== 'outra').map(x => ({ ...x, e: evolucaoDe(leituras, `${x.a.nome}|${x.codigo}`) }));
    const ultima = estado.alvos.flatMap(a => (a.cadeira?.escolhas ?? []).map(e => e.vagasEm)).filter(Boolean).sort().at(-1);
    return {
        nota: ultima ? `lidas ${quando(Date.parse(ultima), agora)}` : '', pesos: [1.1, 1, 1],
        colunas: [
            [l => ({ titulo: 'Todas as turmas', nota: todas.length ? String(todas.length) : '', blocos: cadeiras.length ? cadeiras.map(({ a, turmas }) => turmas.map((x, k) => { const nota = x.papel === 'escolhida' ? 'escolhida' : x.papel === 'alternativa' ? 'plano B' : 'outra', livre = l - larguraDaSigla(estado) - larguraDoCodigo(estado) - 9, comNota = livre - 11 >= 4, barra = Math.max(1, livre - (comNota ? 11 : 0)), cor = corDasVagas(x.vagas, x.papel === 'escolhida' ? corDe(a) : T.secundario), valor = Number.isFinite(x.vagas) ? `${x.vagas}${x.maxima ? `/${x.maxima}` : ''}` : '–'; return linha(`v${a.nome}${k}`, t(caber(k ? '' : a.cadeira.sigla, larguraDaSigla(estado)), corDe(a), { bold: true }), t(caber(x.codigo, larguraDoCodigo(estado)), x.papel === 'outra' ? T.secundario : T.texto, { bold: x.papel === 'escolhida' }), h(Medidor, { valor: deslizando(estado, a, x), maximo: maior, largura: barra, cor }), t(`${valor.padStart(7)}${Number.isFinite(x.vagas) && x.vagas <= POUCAS_VAGAS ? ' ⚠' : '  '}`, corDasVagas(x.vagas)), t(comNota ? ` ${nota.padEnd(10)}` : '', T.secundario)); })) : [semDados('v')(l)] })],
            [l => ({ titulo: 'Vagas nas turmas escolhidas', nota: leituras.length ? emPlural(leituras.length, 'leitura', 'leituras') : '', minimo: leituras.length > 1 ? 8 : 2, ideal: leituras.length > 1 ? 20 : 2, desenhar: a => (leituras.length > 1 ? barrasDasLeituras(leituras, totais, l, a, T.marca) : semDados('g', 'A evolução aparece a partir da segunda leitura do site.')(l)) }),
            l => ({ titulo: 'Evolução de cada turma', blocos: evolucoes.length ? [tabela(l, [['turma', evolucoes.map(x => `${x.a.cadeira.sigla} ${x.codigo}`), { cor: evolucoes.map(x => (x.papel === 'escolhida' ? corDe(x.a) : T.secundario)), forte: evolucoes.map(x => x.papel === 'escolhida') }], ['total', evolucoes.map(x => (x.e.mudou === null ? null : x.e.mudou > 0 ? `+${x.e.mudou}` : x.e.mudou ? `−${-x.e.mudou}` : '=')), { direita: true, cor: evolucoes.map(x => (x.e.mudou < 0 ? T.aviso : T.texto)) }], ['últimos valores', evolucoes.map(x => x.e.valores.slice(-Math.max(1, Math.floor((l - 24) / 6))).join(' → '))]], { chave: 'ev' })] : [semDados('ev')(l)] })],
            [l => ({ titulo: 'Ritmo a que esgotam', blocos: evolucoes.some(x => x.e.porDia !== null) ? [tabela(l, [['turma', evolucoes.map(x => `${x.a.cadeira.sigla} ${x.codigo}`), { cor: evolucoes.map(x => (x.papel === 'escolhida' ? corDe(x.a) : T.secundario)), forte: evolucoes.map(x => x.papel === 'escolhida') }], ['ritmo', evolucoes.map(x => ritmoEscrito(x.e))], ['esgota em', evolucoes.map(x => (x.vagas === 0 ? 'sem vagas' : x.e.esgotaEm === null ? null : `cerca de ${emPlural(Math.max(1, Math.round(x.e.esgotaEm)), 'dia', 'dias')}`)), { cor: evolucoes.map(x => (x.vagas === 0 ? T.vermelho : x.e.esgotaEm !== null && x.e.esgotaEm < 7 ? T.aviso : T.secundario)) }]], { chave: 'ri' })] : [semDados('ri', 'O ritmo mede-se entre leituras com meio dia de intervalo, pelo menos.')(l)] }),
            l => ({ titulo: 'Últimas alterações', nota: alteracoes.length ? String(alteracoes.length) : '', minimo: Math.min(4, Math.max(1, alteracoes.length)), ideal: Math.max(1, Math.min(14, alteracoes.length)), desenhar: a => (alteracoes.length ? alteracoes.slice(0, a).map((x, k) => { const [nome, turma] = x.chave.split('|'), sigla = siglaDe(estado, nome); return linha(`al${k}`, t(`${dataHora(x.em, agora).padEnd(14)}`, T.secundario), t(caber(`${sigla} ${turma}`, 12), coresDasCadeiras(estado)(sigla)), t(`${x.de} → ${x.para}`, x.para < x.de ? T.aviso : T.sucesso)); }) : semDados('al', 'Sem alterações entre leituras.')(l)) }),
            l => ({ titulo: 'Totais', blocos: [factos('to', l, [['Vagas nas escolhidas', soma(x => x.papel === 'escolhida')], ['Vagas no plano B', soma(x => x.papel === 'alternativa')], ['Vagas em todas as turmas', soma(() => true)], [`Turmas com ${POUCAS_VAGAS} vagas ou menos`, todas.filter(x => Number.isFinite(x.vagas) && x.vagas <= POUCAS_VAGAS).length], ['Turmas sem vagas', todas.filter(x => x.vagas === 0).length], ['Leituras guardadas', leituras.length]])] })]
        ]
    };
}

const CONTEUDOS = { 1: daHoraH, 2: daProntidao, 3: daLigacao, 4: daSemana, 5: dosAlvos, 6: doRegisto, 7: dosControlos, 8: daSequencia, 9: dasVagas };

/** As linhas de um painel ampliado, e quantas ficam por ver. Puro. */
export function linhasDoAmpliado(numero, dados, largura, altura, desloca = 0) {
    const conteudo = CONTEUDOS[numero](dados, largura - 4), r = desenharConteudo(conteudo, largura - 4, altura - 2, desloca);
    return { ...r, conteudo };
}
/** O painel ampliado. `aoRolar` recebe quantas linhas há para percorrer com ↑↓ e se começa pelo fim (o registo). */
export function Ampliado({ numero, desloca = 0, aoRolar, largura, altura, n, foco, ...dados }) {
    const { linhas, porVer, conteudo } = linhasDoAmpliado(numero, dados, largura, altura, desloca), nome = NOMES_DOS_PAINEIS[numero], andou = Math.min(desloca, porVer), falta = porVer - andou;
    useEffect(() => { aoRolar?.(porVer, Boolean(conteudo.doFim)); });
    const rolo = !porVer ? '' : conteudo.doFim ? (andou ? `↓ ${andou} mais recentes` : `↑ ${falta} anteriores`) : falta ? `↓ mais ${emPlural(falta, 'linha', 'linhas')}` : '↑ fim', notas = [[conteudo.nota, rolo].filter(Boolean).join('   '), rolo || conteudo.nota, ''];
    return h(Painel, { n, foco, nome, nota: notas.find(x => comprimento(x ?? '') <= largura - comprimento(nome) - 12) ?? '', tom: conteudo.tom, ponto: conteudo.ponto, largura, altura }, ...linhas);
}
