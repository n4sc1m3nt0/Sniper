// Ecrã do autopiloto («AUTOPILOTO · SITE REAL»), I4b-2a (C3.10). A vista (`EcraAutopiloto`) só desenha: recebe a fase (aviso, a ler, escolher, escolhidas, fim),
// o texto do «sim», a lista de UCs, as marcadas e o cursor, e não lança nem lê nada (regra 2). O fluxo (`FluxoAutopiloto`) trata do «sim» escrito, do processo
// filho (`--listar`, lançado uma só vez, só depois do «sim»), da escolha das UCs e do Esc, como o ensaio e o configurar. O `--listar` entra no site real mas só lê a lista
// e não escreve nada. Com as UCs escolhidas (I4b-2b) o fluxo lança o mesmo script com `--ucs` (a proposta e o diff, que escreve só a config.proposto.json), mostra o diff e,
// só com o «sim» escrito, lança `--aplicar` (escreve o config.json com cópia da versão anterior). A CLI nunca lê nem escreve o config.json: quem o faz é o script (regra 2). O texto vem do site: já limpo.
import { DE_FORA, avisosDaProposta, coresPorSigla, horasCurtas, linhasEmGrelha, linhasDosDetalhes, poucas, resumoDasMudancas, semanaEmBlocos, turmasSemHorario } from './grelha.js';
import { createElement as h, Fragment, useEffect, useReducer, useRef } from 'react';
import { Box, Text, usePaste } from 'ink';
import { useAvisoDeSaida, useTeclas } from './saida.js';
import { editarComTecla, colarVisivel } from './campo-texto.js';
import { ASPETO as T, CORES_DAS_UCS, REFLEXO } from './aspeto.js';
import { caber } from './paineis.js';
import { FaixaContext, Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, comIA, quebrarEmLinhas, pintar, Corpo, Painel, Interruptor, Medidor, MIN_COLUNAS, MIN_LINHAS } from './pecas.js';
import { semHora } from './ensaio.js';
import { resumoDoAutopiloto, resumoDaProposta, resumoDoAplicar, resumoDaProntidaoDoIA } from './autopiloto.js';
import { fotogramaDosPontos, segmentosDoBrilho, useFotograma, intervaloDeMovimento } from './movimento.js';
import { Tecla } from './ecra-ensaio.js';
import { automacaoLigada } from './automacao.js';
import { armarEResultado, armarPorPedir, linhasDoPedido, fraseDaFalhaAoArmar } from './armar-gravacao.js';
import { janelaEmTorno } from './ecra-escolher-turmas.js';
import { createRequire } from 'node:module';
import { PREFERENCIAS_INICIAIS, teclaNasPreferencias, argumentoDasPreferencias, linhasDasPreferencias } from './preferencias-do-ia.js';

const MAXIMO_DE_LINHAS = 500;
const PEDIDO_DO_SIM = 'sim';
const LINHAS_FIXAS = 6;
/** Uma linha de texto do ecrã do iA: cada referência ao iA («autopiloto») sai na cor do iA (R271, U13b, D265). */
const linha = (chave, cor, texto) => h(Box, { key: chave, paddingX: 1 }, h(Text, { color: cor, wrap: 'wrap' }, ...comIA(texto)));
/** C5.5i-2a (AC-U8): um parágrafo partido por nós em linhas de `largura` colunas (`quebrarEmLinhas`), cada uma à parte, para nenhuma começar por um espaço a mais; devolve uma lista de linhas. */
const paragrafo = (chave, cor, texto, largura) => quebrarEmLinhas(texto, largura - 2).map((l, i) => h(Box, { key: `${chave}-${i}`, paddingX: 1 }, h(Text, { color: cor, wrap: 'truncate-end' }, ...comIA(l))));
/** O título de cada secção do ecrã do iA, na cor do iA (R270, U13b, D265). */
const titulo = (nome, interior) => h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome, largura: interior, ia: true }));
const requerer = createRequire(import.meta.url);
const { lerHoraHManual } = requerer('../../src/horaHManual.js'); // Beta D4: a mesma regra do núcleo (que valida outra vez antes de escrever)

/** Beta D4 (decisão 21): a proposta escrita não traz a hora H (a lista ainda não tem datas) e o aluno ainda não respondeu ao campo dela. */
export const horaHPorPedir = ({ fase, proposta, horaManual }) => fase === 'proposta' && Boolean(proposta?.escrita) && !proposta?.horaH && proposta?.diff?.estado !== 'indisponivel' && !horaManual?.respondida;
/** O campo do «sim» da proposta: há mudanças, ou só a hora H escrita pelo aluno muda. */
/** Beta D7: a proposta foi recusada por uma sobreposição inevitável; o campo pede um «sim» só para a aceitar. */
export const sobreposicoesPorAceitar = ({ fase, proposta }) => fase === 'proposta' && Boolean(proposta?.inevitavel);
export const simDaProposta = f => f.fase === 'proposta' && !horaHPorPedir(f) && (f.proposta?.diff?.estado === 'mudancas' || (f.proposta?.diff?.estado === 'igual' && Boolean(f.horaManual?.valor)));

/** R564: os motivos do núcleo, por palavras. @type {Record<string, string>} */
const PORQUE_NAO_SE_ESCREVEU = {
    'agendador-ativo': 'o agendador está ativo. Pára-o e guarda outra vez.',
    'sem-proposta': 'a proposta já não existe. Corre o iA outra vez.',
    'proposta-ilegivel': 'a proposta está danificada. Corre o iA outra vez.',
    'proposta-recusada': 'a proposta não tem turmas para guardar.',
    'config-ilegivel': 'o ficheiro da configuração está danificado. Corrige-o, ou muda-lhe o nome, e guarda outra vez.',
    'config-invalida': 'com esta proposta, a configuração ficaria inválida. Confirma o ficheiro da configuração e corre o iA outra vez.',
    'sem-alteracoes': 'a configuração já tem esta proposta.',
    'copia-ja-existe': 'a cópia de segurança já existe. Espera um segundo e guarda outra vez.',
    'copia-falhou': 'não foi possível criar a cópia de segurança. Confirma o espaço livre e as permissões da pasta.',
    'escrita-falhou': 'não foi possível escrever no disco. Confirma o espaço livre e as permissões da pasta.',
    'escrita-nao-confirmada': 'o ficheiro relido não corresponde ao que se escreveu. Confirma o ficheiro da configuração antes de continuar.'
};

/** A4c-2 (D322, D323): depois do config.json escrito, há fase do modo quando o `.env` não tem a simulação escrita (`true`). */
export const modoPorEscrever = ({ fase, aplicado, modoEnv, modoFeito }) => fase === 'feito' && Boolean(aplicado?.escrito) && Boolean(modoEnv) && modoEnv !== 'simulacao-escrita' && !modoFeito;
/** A5 (D316, D318): depois do config escrito e do modo resolvido, o iA oferece a automação (LaunchAgent e despertares) com «sim» próprio. Só `instalar`: o `remover` é do ecrã da Automação. */
const automacaoPorResolver = ({ fase, aplicado, modoEnv, modoFeito, auto }) => fase === 'feito' && Boolean(aplicado?.escrito) && !modoPorEscrever({ fase, aplicado, modoEnv, modoFeito }) && Boolean(auto?.dados?.plano?.ok);
const automacaoJaInstalada = automacaoLigada; // a regra é uma só (A8a, D326), a do núcleo da automação
export const automacaoPorEscrever = f => automacaoPorResolver(f) && !f.auto.aCorrer && !f.auto.resultado && !automacaoJaInstalada(f.auto.dados.estado);
const FRASE_DA_FALHA_AUTOMACAO = { logs: 'Não foi possível criar a pasta dos registos.', plist: 'Não foi possível escrever o ficheiro do agente.', validar: 'O macOS recusou o ficheiro do agente.', carregar: 'Não foi possível carregar o agente.' };
const TEXTO_DO_MODO = {
    'nao-escrito': 'O .env não tem o modo escrito: o sniper simula (nada é gravado), mas convém ficar escrito.',
    gravacao: 'O .env está em gravação real: o sniper GRAVARIA A SÉRIO. Aqui podes pô-lo em simulação.',
    desconhecido: 'O .env tem um modo desconhecido: simula (nada é gravado).'
};
const vazia = chave => h(Box, { key: chave, paddingX: 1 }, h(Text, null, ' '));

/** O controlo manual avançado (R337, A7, D316): o que se abre a partir do aviso do iA, com a tecla de cada ecrã. */
export const ECRAS_MANUAIS = Object.freeze([{ tecla: 'c', nome: 'Configurações', ecra: 'configuracoes' }, { tecla: 't', nome: 'Turmas', ecra: 'turmas' }, { tecla: 'a', nome: 'Automação', ecra: 'automacao' }]);

function Aviso({ texto, cursor, interior, manual = [], detalhes = false }) {
    return [
        titulo('iA · site real', interior),
        ...paragrafo('a1', T.aviso, 'O iA entra no InforEstudante com a tua conta, num browser.', interior),
        ...(detalhes ? [
            ...paragrafo('a2', T.texto, 'Primeiro só lê a lista de UCs, para escolheres quais entram: não inscreve em nada.', interior),
            ...paragrafo('a3', T.secundario, 'Agora só escreve o auth.json da sessão. Depois, cada escrita (o config.json, o modo no .env, a automação do computador, a gravação real) pede um «sim» próprio. Recusa se o agendador estiver ativo.', interior),
            ...(manual.length ? [...paragrafo('a4', T.secundario, `Controlo manual avançado (o mesmo que o iA faz, à mão): ${manual.map(m => `${m.tecla} ${m.nome}`).join(' · ')}. Só com o campo vazio.`, interior)] : [])
        ] : [
            ...paragrafo('a2', T.texto, 'Primeiro só lê as tuas UCs: não inscreve em nada.', interior),
            ...paragrafo('a3', T.secundario, 'Cada passo que escreve pede o teu «sim».', interior)
        ]),
        vazia('sp-aviso'),
        h(Box, { key: 'pedido', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.vermelho, bold: true }, 'Escreve sim e carrega em Enter para correr: '), h(Text, { color: T.texto }, `${texto.slice(0, cursor)}▏${texto.slice(cursor)}`)))
    ];
}

function ALer({ registo, fotograma, semMovimento, interior, nome = 'iA · a ler a lista', inicio = 'A arrancar…' }) {
    const n = semMovimento ? 0 : fotograma;
    const ultima = [...registo].reverse().map(semHora).find(l => l.trim());
    const frase = ultima ? ultima.slice(0, 80) : inicio;
    return [
        titulo(nome, interior),
        h(Box, { key: 'spinner', paddingX: 1 }, h(Text, { wrap: 'truncate-end' },
            h(Text, { color: T.vermelho }, `${fotogramaDosPontos(n)} `),
            ...segmentosDoBrilho(frase, n).map((s, i) => h(Text, { key: i, color: s.brilho ? REFLEXO : T.dados, bold: s.brilho }, s.texto))))
    ];
}

function Escolher({ ucs, marcadas, cursor, nota, interior, espaco }) {
    const { inicio, fim, acima, abaixo } = janelaEmTorno(ucs.length, cursor, Math.max(3, espaco - 3));
    return [
        titulo('Escolher UCs', interior),
        linha('conta', T.secundario, `${marcadas.size} de ${ucs.length} marcadas`),
        ...(acima ? [linha('acima', T.secundario, `  … +${acima} acima`)] : []),
        ...ucs.slice(inicio, fim).map((uc, i) => {
            const aqui = inicio + i === cursor;
            return h(Box, { key: `uc${uc.codigo}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.texto, backgroundColor: aqui ? T.selecao : undefined },
                h(Text, { color: T.marca }, aqui ? '❯ ' : '  '), marcadas.has(uc.codigo) ? h(Text, { color: T.sucesso }, '[x] ') : '[ ] ', h(Text, { color: T.secundario }, `${uc.codigo}  `), uc.nome, ...(uc.nota ? [h(Text, { color: T.secundario }, `  ${uc.nota}`)] : []))); // R525: o semestre e a fase
        }),
        ...(abaixo ? [linha('abaixo', T.secundario, `  … +${abaixo} abaixo`)] : []),
        ...(nota ? [linha('nota', T.aviso, nota)] : [])
    ];
}

/** Beta D2 (decisão 20): o passo «As tuas preferências», entre a escolha das UCs e a proposta. */
function Preferencias({ preferencias, interior }) {
    return [
        titulo('As tuas preferências', interior),
        ...paragrafo('p0', T.secundario, 'O iA escolhe as turmas com estes critérios.', interior),
        vazia('sp-pref'),
        ...linhasDasPreferencias(preferencias).map((l, i) => h(Box, { key: `pref${i}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.texto, backgroundColor: l.aqui ? T.selecao : undefined },
            h(Text, { color: T.marca }, l.aqui ? '❯ ' : '  '), h(Text, { color: T.secundario }, `${l.pergunta}: `), l.resposta)))
    ];
}

/** R526 (item 1): o argumento `--docentes` da escolha (sem nenhuma escolha, nada: o config fica como está). @param {Map<string, string>} escolha */
export const argumentoDosDocentes = escolha => {
    if (!escolha || !escolha.size) return [];
    const de = qual => [...escolha].filter(([, v]) => v === qual).map(([n]) => n).join('|');
    return ['--docentes', `preferir=${de('preferir')};evitar=${de('evitar')}`];
};

const SINAL_DA_PRONTIDAO = { verde: '✓', amarelo: '!', vermelho: '✗', 'por-ver': '?' };
const VEREDICTO_DA_PRONTIDAO = { go: 'pronto para o dia D', 'no-go': 'há itens a impedir a inscrição', incompleto: 'faltam itens por ver: ainda não se pode dizer que está tudo pronto' };
/** R526 (item 8): os semáforos da prontidão, com o que fazer nos que não estão verdes. */
const COR_DA_PRONTIDAO = { verde: T.sucesso, amarelo: T.aviso, vermelho: T.vermelho, 'por-ver': T.secundario };
/** R564 (D495): os itens já partidos à largura do ecrã, para se poderem deslocar. */
const linhasDaProntidao = (prontidao, interior) => (prontidao?.itens ?? []).flatMap(i => [
    ...quebrarEmLinhas(`${SINAL_DA_PRONTIDAO[i.estado] ?? '?'} ${i.texto}`, interior - 4).map((t, n) => [n ? `  ${t}` : t, COR_DA_PRONTIDAO[i.estado] ?? T.texto]),
    ...(i.fazer ? quebrarEmLinhas(i.fazer, interior - 6).map(t => [`    ${t}`, T.secundario]) : [])
]);
const fundoDaProntidao = (prontidao, colunas, linhas) => Math.max(0, linhasDaProntidao(prontidao, colunas - 2).length - (linhas - LINHAS_FIXAS - 2));

function Prontidao({ prontidao, interior, posicao = 0, espaco }) {
    if (!prontidao) return [titulo('Prontidão', interior), linha('p-erro', T.aviso, 'Não foi possível ver a prontidão. Abre os comandos com a tecla / e corre prontidao para ver o porquê.')];
    return [
        titulo('Prontidão', interior),
        linha('p-v', prontidao.veredicto === 'go' ? T.sucesso : prontidao.veredicto === 'no-go' ? T.vermelho : T.aviso, `${prontidao.veredicto === 'go' ? 'GO' : prontidao.veredicto === 'no-go' ? 'NO-GO' : 'INCOMPLETO'}: ${VEREDICTO_DA_PRONTIDAO[prontidao.veredicto] ?? prontidao.veredicto}${prontidao.avisos ? ` (${prontidao.avisos} ${prontidao.avisos === 1 ? 'aviso' : 'avisos'})` : ''}`),
        ...linhasDaProntidao(prontidao, interior).slice(posicao, posicao + espaco - 2).map(([texto, cor], n) => h(Box, { key: `p${n}`, paddingX: 1 }, h(Text, { color: cor, wrap: 'truncate-end' }, texto)))
    ];
}

/** R576 (D510): o que um cenário muda, em `linhas` linhas: as mudanças que cabem inteiras e quantas faltam. @param {string} mudancas @param {number} largura @param {number} linhas */
export function mudancasQueCabem(mudancas, largura, linhas) {
    const itens = mudancas.split('; ').filter(Boolean);
    if (!itens.length || linhas < 1) return [];
    for (let n = itens.length; n > 0; n--) {
        const l = quebrarEmLinhas([...itens.slice(0, n), ...(n < itens.length ? [`mais ${itens.length - n}`] : [])].join('; '), largura);
        if (l.length <= linhas && l.every(x => [...x].length <= largura)) return l;
    }
    return [`${itens.length} ${itens.length === 1 ? 'mudança' : 'mudanças'}`];
}

/** R526 (item 2): os cenários, com «As tuas preferências» à cabeça; o atual leva «(agora)». */
function Cenarios({ cenarios, escolhido, cursor, interior }) {
    const opcoes = [{ id: null, rotulo: 'As tuas preferências', mudancas: 'a proposta como a pediste' }, ...cenarios];
    return [
        titulo('Cenários', interior),
        ...paragrafo('c0', T.secundario, 'Outras combinações para as mesmas UCs, com as turmas que mudam. O Enter propõe a escolhida.', interior),
        ...opcoes.map((c, i) => h(Box, { key: `cen${i}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.texto, backgroundColor: i === cursor ? T.selecao : undefined },
            h(Text, { color: T.marca }, i === cursor ? '❯ ' : '  '), h(Text, { bold: true }, c.rotulo), (c.id ?? null) === escolhido ? h(Text, { color: T.sucesso }, ' (agora)') : null, h(Text, { color: T.secundario }, `  ${mudancasQueCabem(c.mudancas, interior - 6 - c.rotulo.length - ((c.id ?? null) === escolhido ? 8 : 0), 1).join('')}`))))
    ];
}

/** A proposta traz a semana? Sem aulas publicadas não há o que desenhar: fica o texto do núcleo. */
const comSemana = proposta => Boolean(proposta?.aulas?.length && proposta?.turmas?.length);
/** As linhas dos detalhes, já partidas à largura do ecrã. */
const linhasDeDetalhe = (proposta, interior) => linhasDosDetalhes(proposta).flatMap(l => (l.partes.length > 1 ? [l] : quebrarEmLinhas(l.partes[0][0], interior - 2).map(t => ({ partes: [[t, l.partes[0][1]]] }))));
/** Até onde se desce nos detalhes. */
export const fundoDosDetalhes = (proposta, colunas, linhas) => Math.max(0, linhasDeDetalhe(proposta, colunas - 2).length - (linhas - LINHAS_FIXAS - 1));

/** R560: «d detalhes»: os motivos, as alternativas e o que muda, linha a linha. */
function Detalhes({ proposta, posicao, interior, espaco }) {
    return [titulo('Proposta · detalhes', interior), ...pintar(linhasDeDetalhe(proposta, interior).slice(posicao, posicao + espaco - 1), 'det')];
}

/** R526 (item 1): a lista dos docentes lidos, com a escolha de cada um. */
function Docentes({ docentes, escolha, cursor, interior, espaco }) {
    const { inicio, fim, acima, abaixo } = janelaEmTorno(docentes.length, cursor, Math.max(3, espaco - 4));
    return [
        titulo('Docentes', interior),
        ...paragrafo('p0', T.secundario, 'O iA prefere ou evita as turmas de quem marcares.', interior),
        ...(acima ? [linha('acima', T.secundario, `  … +${acima} acima`)] : []),
        ...docentes.slice(inicio, fim).map((nome, i) => {
            const aqui = inicio + i === cursor;
            const v = escolha.get(nome);
            return h(Box, { key: `doc${inicio + i}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.texto, backgroundColor: aqui ? T.selecao : undefined },
                h(Text, { color: T.marca }, aqui ? '❯ ' : '  '), h(Text, { color: v === 'preferir' ? T.sucesso : v === 'evitar' ? T.aviso : T.secundario }, (v ?? 'tanto faz').padEnd(10)), nome));
        }),
        ...(abaixo ? [linha('abaixo', T.secundario, `  … +${abaixo} abaixo`)] : [])
    ];
}

const maiuscula = s => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const SINAL_DO_DIFF = { '+': ['+', T.sucesso], '-': ['-', T.aviso], '~': ['~', T.dados] };
const DIAS_DA_SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
const emMinutos = hora => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
/** Os minutos de aulas de cada dia; o que está ocupado por duas aulas conta uma vez. @param {{ dia: string, inicio: string, fim: string }[]} aulas @returns {[string, number][]} */
export const minutosPorDia = aulas => DIAS_DA_SEMANA.filter((d, i) => i < 5 || aulas.some(a => a.dia === d)).map(dia => {
    const ocupados = new Set();
    for (const a of aulas) if (a.dia === dia) for (let m = emMinutos(a.inicio); m < emMinutos(a.fim); m++) ocupados.add(m);
    return [dia, ocupados.size];
});
const emHoras = m => `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;

const texto = (t, cor = T.texto, mais = {}) => h(Text, { color: cor, ...mais }, t);
const numaLinha = (chave, ...filhos) => h(Text, { key: chave, wrap: 'truncate-end' }, ...filhos.map((f, i) => h(Fragment, { key: i }, f)));
const nasPontas = (nome, valor) => h(Box, { key: nome, justifyContent: 'space-between' }, texto(nome), typeof valor === 'string' ? texto(valor, T.dados) : valor);

/** O que se mede de um horário: dias sem aulas, horas de intervalo entre aulas e manhãs com aulas. @param {{ dia: string, inicio: string, fim: string }[]} aulas */
export function medidasDoHorario(aulas) {
    const porDia = minutosPorDia(aulas).slice(0, 5);
    const furos = porDia.reduce((n, [dia, ocupado]) => {
        const doDia = aulas.filter(a => a.dia === dia);
        return ocupado ? n + Math.max(...doDia.map(a => emMinutos(a.fim))) - Math.min(...doDia.map(a => emMinutos(a.inicio))) - ocupado : n;
    }, 0);
    return { livres: porDia.filter(d => !d[1]).length, furos, manhas: porDia.filter(([dia]) => aulas.some(a => a.dia === dia && emMinutos(a.inicio) < 12 * 60)).length };
}

function PainelDosCenarios({ proposta, cenarios, cenario, largura, altura }) {
    const m = medidasDoHorario(proposta.aulas), i = largura - 4;
    const lista = [{ id: null, rotulo: 'As preferências', mudancas: '' }, ...cenarios], lugares = altura - 2;
    const escolhido = Math.max(0, lista.findIndex(c => (c.id ?? null) === cenario));
    const grupo = (c, n, quantas) => {
        const atual = n === escolhido;
        return [h(Box, { key: n, ...(atual ? { backgroundColor: T.selecao } : {}) }, numaLinha('r', texto(atual ? '◉ ' : '○ ', atual ? T.marca : T.secundario), texto(c.rotulo.padEnd(i - 2), T.texto, { bold: atual }))),
            ...(atual ? [numaLinha(`${n}a`, texto('  dias livres  ', T.secundario), texto(String(m.livres))), numaLinha(`${n}c`, texto('  intervalos   ', T.secundario), texto(m.furos ? emHoras(m.furos) : 'nenhum', m.furos > 120 ? T.aviso : T.texto)),
                numaLinha(`${n}b`, texto('  manhãs       ', T.secundario), h(Medidor, { valor: m.manhas, maximo: 5, largura: 5, cor: T.dados }), texto(`  ${m.manhas} de 5`))]
                : mudancasQueCabem(c.mudancas, i - 2, quantas).map((l, k) => numaLinha(`${n}${k}`, texto(`  ${l}`, T.secundario))))];
    };
    // O que cada cenário muda por inteiro, em menos linhas, ou só o nome; se nem assim couberem todos, os que faltam contam-se.
    const dispor = quantas => lista.map((c, n) => grupo(c, n, quantas)), altos = g => g.reduce((x, l) => x + l.length, 0);
    const grupos = [8, 4, 3, 2, 1, 0].map(dispor).find(g => altos(g) <= lugares) ?? dispor(0), faltam = Math.max(0, altos(grupos) - lugares + (altos(grupos) > lugares ? 1 : 0));
    const de = faltam ? Math.max(0, Math.min(escolhido, faltam)) : 0, vistos = faltam ? grupos.slice(de, de + lista.length - faltam) : grupos;
    return h(Painel, { nome: 'Cenários', nota: cenarios.length ? 'c muda' : '', largura, altura }, ...vistos.flat(), ...(faltam ? [numaLinha('mais', texto(`… mais ${faltam} (c)`, T.secundario))] : []));
}

function PainelDasPreferencias({ preferencias: p, largura, altura }) {
    return h(Painel, { nome: 'Preferências', largura, altura },
        nasPontas('Almoço livre', h(Interruptor, { ligado: p.almoco })), nasPontas('Evitar intervalos', h(Interruptor, { ligado: p.buracos })), nasPontas('Mesmo edifício', h(Interruptor, { ligado: p.edificio })),
        nasPontas('Período', { qualquer: 'qualquer', manha: 'de manhã', tarde: 'à tarde', noite: 'à noite' }[p.periodo]), nasPontas('Dias livres', p.livres.join(', ') || 'qualquer'),
        nasPontas('Horas por dia', !p.horas || p.horas === 'qualquer' ? 'qualquer' : `até ${p.horas}`));
}

function PainelDasHoras({ aulas, largura, altura }) {
    const horas = minutosPorDia(aulas), maior = Math.max(...horas.map(d => d[1]), 8 * 60), n = largura - 17;
    return h(Painel, { nome: 'Horas por dia', nota: emHoras(horas.reduce((x, d) => x + d[1], 0)), largura, altura },
        ...horas.map(([dia, m]) => numaLinha(dia, texto(`${dia}  `, T.secundario), h(Medidor, { valor: m, maximo: maior, largura: n, cor: T.dados }), texto(`  ${(m ? emHoras(m) : 'livre').padStart(6)}`, m ? T.texto : T.sucesso))));
}

function PainelDosDetalhes({ proposta, largura, altura }) {
    const todas = linhasDeDetalhe(proposta, largura - 2), cabem = altura - 2;
    return h(Painel, { nome: 'Detalhes', nota: todas.length > cabem ? 'd mostra tudo' : '', largura, altura }, ...pintar(todas.slice(0, cabem), 'det', 0));
}

const corDaTurma = (cores, t) => (cores.has(t.sigla) ? CORES_DAS_UCS[cores.get(t.sigla)] : T.texto);
/** A tabela das turmas, com os nomes das colunas; as barras comparam as vagas com as da turma que tem mais. */
function PainelDasTurmas({ proposta, escolhida, largura, altura }) {
    const { turmas, fora = [] } = proposta, i = largura - 4, cores = coresPorSigla(proposta.aulas);
    const maior = (valores, minimo, maximo) => Math.min(maximo, Math.max(minimo, ...valores.map(v => [...v].length)));
    const sigla = maior([...turmas, ...fora].map(t => t.sigla), 3, 7) + 1, turma = maior(turmas.map(t => t.codigo), 5, 8) + 2, planos = maior(turmas.map(t => t.planosB.join(', ')), 7, 16);
    const barra = i >= 70 ? 12 : 6, uc = Math.max(8, i - 2 - sigla - turma - barra - 9 - planos), mais = Math.max(1, ...turmas.map(t => t.vagas ?? 0));
    const linhas = [
        ...turmas.map((t, n) => {
            const sel = n === escolhida, poucasVagas = poucas(t);
            return h(Box, { key: `t${n}`, ...(sel ? { backgroundColor: T.selecao } : {}) }, numaLinha('l', texto(sel ? '▌ ' : '  ', T.marca), texto(caber(t.sigla, sigla), corDaTurma(cores, t), { bold: true }), texto(`${caber(t.uc, uc - 1)} `, T.texto, { bold: sel }), texto(caber(t.codigo, turma), T.texto, { bold: true }),
                h(Medidor, { valor: t.vagas ?? 0, maximo: mais, largura: barra, cor: poucasVagas ? T.aviso : corDaTurma(cores, t) }), texto(`${String(t.vagas ?? '–').padStart(4)}${poucasVagas ? ' ⚠ ' : '   '}`, poucasVagas ? T.aviso : T.texto), '  ', texto(caber(t.planosB.join(', ') || 'nenhum', planos), t.planosB.length ? T.secundario : T.aviso)));
        }),
        ...fora.map((f, n) => numaLinha(`f${n}`, '  ', texto(caber(f.sigla, sigla), T.secundario), texto(`${caber(f.uc, uc - 1)} `, T.secundario), texto(f.motivo, T.aviso)))
    ];
    const lugares = altura - 3, { inicio, fim, acima, abaixo } = linhas.length <= lugares ? { inicio: 0, fim: linhas.length, acima: 0, abaixo: 0 } : janelaEmTorno(linhas.length, escolhida, lugares);
    const cadeiras = new Set([...turmas, ...fora].map(t => t.uc)).size, escondidas = acima + abaixo;
    return h(Painel, { nome: 'Turmas', nota: escondidas ? `mais ${escondidas} · ↑↓` : `${cadeiras} ${cadeiras === 1 ? 'cadeira' : 'cadeiras'}`, largura, altura },
        numaLinha('colunas', texto(`  ${caber('', sigla)}${caber('cadeira', uc)}${caber('turma', turma)}${caber('vagas', barra + 9)}plano B`, T.secundario)), ...linhas.slice(inicio, fim));
}

function PainelDaTurma({ proposta, turma, largura, altura }) {
    const doRotulo = proposta.aulas.filter(a => a.rotulo === `${turma.sigla} ${turma.codigo}`), nome = n => n.padEnd(11);
    const quando = doRotulo.map(a => `${a.dia} ${horasCurtas(a.inicio, a.fim)}`).join(' · ');
    const codigo = texto(turma.codigo, T.texto, { bold: true }), separadas = altura >= 6; // R573 (D507): a turma escreve-se dentro do painel, porque ao lado de um nome comprido não cabia no título
    return h(Painel, { nome: turma.uc, largura, altura },
        separadas ? numaLinha('turma', texto(nome('Turma'), T.secundario), codigo) : null,
        numaLinha('aulas', texto(nome(separadas ? 'Aulas' : 'Turma'), T.secundario), ...(separadas ? [] : [codigo, '  ']), texto(quando || 'sem horário publicado', quando ? T.texto : T.aviso)),
        numaLinha('vagas', texto(nome('Vagas'), T.secundario), texto(turma.vagas === null ? 'sem dados' : String(turma.vagas), poucas(turma) ? T.aviso : T.texto), texto(poucas(turma) ? '   ⚠ risco de esgotar' : '', T.aviso)),
        numaLinha('plano', texto(nome('Plano B'), T.secundario), texto(turma.planosB.join(' → ') || 'nenhum', turma.planosB.length ? T.texto : T.aviso)));
}

/**
 * R570 (D504): a proposta nos ecrãs largos, como na maquete: a semana, as turmas, a turma escolhida e o que se guarda; à direita os cenários, as preferências e as horas de cada
 * dia. O campo do «sim» e os avisos têm sempre lugar: quem cede linhas é a semana e a lista das turmas (que se percorre com ↑↓).
 */
function PropostaEmPaineis({ proposta, preferencias, cenarios, cenario, escolhida = 0, horaH, guardar, comMudancas, colunas, altura }) {
    const d = colunas >= 180 ? 56 : colunas >= 116 ? 42 : 36, e = colunas - d, i = e - 4, { turmas, aulas, alternam = [], fora = [] } = proposta;
    const n = Math.min(escolhida, turmas.length - 1), semHorario = turmasSemHorario(proposta);
    const avisos = [...(semHorario.length ? [`Sem horário publicado: ${semHorario.map(t => `${t.uc} ${t.codigo}`).join(', ')}`] : []), ...avisosDaProposta(proposta).filter(l => !proposta.fora?.length || !DE_FORA.test(l))].flatMap(l => quebrarEmLinhas(l, i));
    const doGuardar = guardar.length + 2, livre = altura - doGuardar;
    const simples = semanaEmBlocos(aulas, i, Infinity, alternam), osOutros = turmas.length + fora.length + 5 + (avisos.length ? avisos.length + 2 : 0); // a lista das turmas e os avisos
    const marcas = [aulas.some(a => a.fixa) ? '* já inscrito' : '', alternam.length ? '⇄ semanas alternadas' : ''].filter(Boolean);
    // R573 (D507): as turmas todas, em filas iguais de painéis; e a semana com tantas linhas por hora quantas couberem por cima delas
    const cabemLado = Math.max(1, Math.floor(e / 32)), porFila = turmas.length <= cabemLado ? turmas.length : Array.from({ length: cabemLado }, (_, k) => cabemLado - k).find(k => k > 1 && turmas.length % k === 0) ?? Math.max(1, Math.floor(e / 45)), DA_TURMA = 5;
    const cabeCom = (k, filas) => semanaEmBlocos(aulas, i, Infinity, alternam, { folgada: k }).length + 2 + (marcas.length ? 1 : 0) + osOutros + filas * DA_TURMA <= livre, doDetalhe = Math.ceil(turmas.length / porFila);
    const folgada = [8, 6, 5, 4, 3, 2].find(k => cabeCom(k, doDetalhe)) ?? [4, 3, 2].find(k => cabeCom(k, 1)) ?? false, dupla = folgada ? semanaEmBlocos(aulas, i, Infinity, alternam, { folgada }) : simples, semanaInteira = dupla;
    const choca = semanaInteira.some(l => l.partes.some(p => p[0].startsWith('⚠')));
    const lista = turmas.length + fora.length + 3, aSemana = semanaInteira.length + 2 + (marcas.length ? 1 : 0) + (folgada && semanaEmBlocos(aulas, i, dupla.length, alternam, { folgada }).length < dupla.length ? 1 : 0);
    const dosAvisos = avisos.length ? Math.min(avisos.length, livre - aSemana - lista >= avisos.length + 2 ? avisos.length : 2) + 2 : 0;
    const paraDois = livre - dosAvisos, daLista = Math.min(lista, Math.max(6, paraDois - aSemana)), sobra = paraDois - aSemana - daLista;
    const doPormenor = sobra >= 5 ? sobra : 0, daSemana = paraDois - daLista - doPormenor;
    const linhasDaSemana = semanaEmBlocos(aulas, i, daSemana - 2 - (marcas.length ? 1 : 0), alternam, { folgada });
    const filasDeTurmas = doPormenor >= doDetalhe * DA_TURMA ? doDetalhe : doPormenor ? 1 : 0, porOrdem = turmas.map((_, k) => turmas[(n + k) % turmas.length]); // R572 (D506): a escolhida e, com lugar, as seguintes
    const visiveis = avisos.length <= dosAvisos - 2 ? avisos : [...avisos.slice(0, dosAvisos - 3), `… mais ${avisos.length - dosAvisos + 3} linhas de avisos (tecla d)`];
    const dasPreferencias = 8, comTudo = altura >= 45, inteiros = 6 + cenarios.reduce((x, c) => x + 1 + quebrarEmLinhas(c.mudancas, d - 6).length, 0); // as horas de cada dia ficam sempre à vista
    const dosCenarios = Math.min(comTudo ? inteiros : 6 + cenarios.length * 3, Math.max(8, altura - 15)), naoCenarios = altura - dosCenarios - dasPreferencias;
    const asHoras = minutosPorDia(aulas).length + 2, dosDetalhes = comTudo && naoCenarios - asHoras >= 8 ? naoCenarios - asHoras : 0, dasHoras = naoCenarios - dosDetalhes; // R572 (D506): em ecrã inteiro, também os detalhes da tecla d
    return h(Box, { key: 'proposta', height: altura, flexShrink: 0 },
        h(Box, { flexDirection: 'column', width: e }, h(Painel, { nome: 'Proposta', ia: true, nota: horaH ?? (choca ? '⚠ com sobreposições' : 'sem sobreposições'), largura: e, altura: daSemana }, ...pintar(linhasDaSemana, 's', 0),
            ...(marcas.length ? [numaLinha('marcas', texto(`    ${marcas.join('   ')}`, T.secundario))] : [])),
            h(PainelDasTurmas, { proposta, escolhida: n, largura: e, altura: daLista }),
            ...Array.from({ length: filasDeTurmas }, (_, f) => { const vizinhas = porOrdem.slice(f * porFila, (f + 1) * porFila), alto = Math.floor(doPormenor / filasDeTurmas) + (f < doPormenor % filasDeTurmas ? 1 : 0);
                return h(Box, { key: `turmas${f}`, flexShrink: 0 }, ...vizinhas.map((t, k) => h(PainelDaTurma, { key: k, proposta, turma: t, largura: Math.floor(e / vizinhas.length) + (k < e % vizinhas.length ? 1 : 0), altura: alto }))); }),
            dosAvisos ? h(Painel, { nome: 'Atenção', tom: T.aviso, largura: e, altura: dosAvisos }, ...visiveis.map((l, k) => numaLinha(k, texto(l, T.aviso)))) : null,
            h(Painel, { nome: comMudancas ? 'Ao guardar' : 'Configuração', ia: true, tom: 'ia', largura: e, altura: doGuardar, folga: 0 }, ...guardar)),
        h(Box, { flexDirection: 'column', width: d }, h(PainelDosCenarios, { proposta, cenarios, cenario, largura: d, altura: dasHoras >= 4 ? dosCenarios : altura - dasPreferencias }), h(PainelDasPreferencias, { preferencias, largura: d, altura: dasPreferencias }),
            dasHoras >= 4 ? h(PainelDasHoras, { aulas, largura: d, altura: dasHoras }) : null,
            dosDetalhes ? h(PainelDosDetalhes, { proposta, largura: d, altura: dosDetalhes }) : null));
}

/** A proposta do iA: as turmas (o texto do núcleo), o diff e, só se há mudanças, o campo do «sim». */
function Proposta({ proposta, texto, cursor, interior, espaco, horaManual = null, aoLado = null }) {
    const { diff } = proposta;
    const pedirHora = horaHPorPedir({ fase: 'proposta', proposta, horaManual }); // Beta D4
    const comSim = simDaProposta({ fase: 'proposta', proposta, horaManual });
    const emGrelha = comSemana(proposta);
    const mudancas = diff?.estado === 'mudancas' && !pedirHora;
    const horaH = proposta.horaH ? `Hora H: ${proposta.horaH}` : horaManual?.valor ? `Hora H: ${horaManual.valor} (escrita por ti)` : null; // A4b (D320), Beta D4: o momento em que abrem as inscrições, sempre à vista
    const campo = (chave, frase) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: aoLado ? 'truncate-end' : 'wrap' }, h(Text, { color: T.vermelho, bold: true }, `${frase} `), h(Text, { color: T.texto }, `${texto.slice(0, cursor)}▏${texto.slice(cursor)}`)));
    const fim = pedirHora ? [ // Beta D4: a lista ainda não tem datas; o aluno escreve a hora H (ou deixa como está)
        linha('sem-hora', T.aviso, 'A lista ainda não diz quando abrem as inscrições.'),
        ...(horaManual?.erro ? [linha('hora-erro', T.vermelho, horaManual.erro)] : []),
        campo('pedido-hora', aoLado ? 'Hora H (AAAA-MM-DD HH:MM; vazio mantém):' : 'Hora H (AAAA-MM-DD HH:MM; Enter vazio deixa como está):')
    ] : comSim ? [vazia('sp-sim'), ...(emGrelha ? [] : [linha('copia', T.secundario, 'A versão anterior da configuração fica guardada em configs/anteriores/.')]), campo('pedido', `Escreve sim e carrega em Enter para guardar${aoLado ? '' : ' a configuração'}:`)]
        : sobreposicoesPorAceitar({ fase: 'proposta', proposta }) ? [vazia('sp-sob'), campo('pedido-sob', aoLado ? 'Escreve sim e Enter para aceitar as sobreposições:' : 'Escreve sim e carrega em Enter para aceitar estas sobreposições:')] // Beta D7
        : diff?.estado === 'igual' ? [linha('igual', T.dados, 'A configuração já tem isto: nada a escrever.')]
        : diff?.estado === 'indisponivel' ? [linha('indisp', T.aviso, 'Não foi possível comparar com a configuração. Nada foi escrito; a proposta ficou guardada à parte.')]
        : [linha('nada', T.dados, 'Nada foi escrito: a configuração não foi alterada e nada foi inscrito.')];
    if (emGrelha) {
        const resumo = mudancas ? resumoDasMudancas(diff) : comSim ? 'Ao guardar: muda a hora H' : null;
        if (aoLado) { // R568, R570: no ecrã largo, cada coisa tem o seu painel
            const frase = resumo ? quebrarEmLinhas(maiuscula(resumo.replace(/^Ao guardar: /, '')), aoLado.colunas - 48) : [];
            return h(PropostaEmPaineis, { key: 'proposta', proposta, horaH, comMudancas: comSim, guardar: [...frase.slice(0, 3).map((l, k) => linha(`g${k}`, T.texto, l)), ...fim.filter(no => !String(no.key).startsWith('sp-'))], ...aoLado });
        }
        return [titulo('Proposta', interior), ...pintar(linhasEmGrelha({ proposta, largura: interior - 2, espaco: espaco - 1 - fim.length, horaH, resumo, quebrar: t => quebrarEmLinhas(t, interior - 2) }), 'pg'), ...fim];
    }
    const itens = mudancas ? diff.itens : [];
    const lugarDoDiff = Math.min(itens.length, Math.max(3, Math.floor(espaco / 2)));
    const lugarDasTurmas = Math.max(1, espaco - lugarDoDiff - 7 - (horaH ? 1 : 0) - (pedirHora ? 1 + (horaManual?.erro ? 1 : 0) : 0));
    const turmas = proposta.linhas.slice(0, lugarDasTurmas);
    const maisTurmas = proposta.linhas.length - turmas.length;
    return [
        titulo('Proposta', interior),
        ...(horaH ? [linha('horaH', T.dados, horaH)] : []),
        ...turmas.map((l, i) => linha(`t${i}`, T.texto, l)),
        ...(maisTurmas > 0 ? [linha('mt', T.secundario, `  … +${maisTurmas} linhas`)] : []),
        ...(mudancas ? [
            linha('tdiff', T.secundario, 'O que muda na configuração:'),
            ...itens.slice(0, lugarDoDiff).map((d, i) => h(Box, { key: `d${i}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.texto }, h(Text, { color: SINAL_DO_DIFF[d.sinal][1] }, `${SINAL_DO_DIFF[d.sinal][0]} `), d.texto))),
            ...(itens.length > lugarDoDiff ? [linha('md', T.secundario, `  … +${itens.length - lugarDoDiff} mudanças`)] : [])
        ] : comSim ? [linha('so-hora', T.secundario, 'O que muda na configuração: só a hora H.')] : []),
        ...fim
    ];
}

/** A5: as linhas da automação no ecrã «feito»: o que muda, o pedido do «sim», a trabalhar, o resultado. Só texto fixo e códigos de passo (nunca o motivo bruto). */
function LinhasDaAutomacao({ auto, texto, cursor, aplicado, modoEnv, modoFeito }) {
    if (!automacaoPorResolver({ fase: 'feito', aplicado, modoEnv, modoFeito, auto })) return [];
    const { plano, alvo, estado } = auto.dados;
    const r = auto.resultado;
    const cabeca = [vazia('sp-auto')];
    if (automacaoJaInstalada(estado) && !r && !auto.aCorrer) return [...cabeca, linha('auto-ja', T.sucesso, 'A automação já está instalada neste computador: o agendador arranca sozinho e o Mac acorda antes da hora H.')];
    if (auto.aCorrer) return [...cabeca, linha('auto-corre', T.texto, 'A instalar a automação… Se o macOS abrir uma janela a pedir a palavra-passe, escreve-a lá.')];
    if (r?.ok) return [...cabeca, linha('auto-ok', T.sucesso, r.despertar ? `Automação instalada. O agendador está a correr e o Mac acorda às ${(r.despertares?.length ? r.despertares : [r.despertar]).join(', ')}.` : 'Automação instalada. O agendador está a correr; o despertar do Mac não ficou agendado.'),
        linha('auto-corrente', T.aviso, 'Até à hora H: Mac ligado à corrente e a tampa aberta.')];
    if (r) return [...cabeca, linha('auto-falhou', r.passo === 'despertar' ? T.aviso : T.vermelho, r.passo === 'despertar'
        ? 'O agente ficou instalado e a correr; só o despertar do Mac falhou (cancelaste a janela do macOS?). O ecrã da Automação (tecla a, no aviso do iA) tenta outra vez.'
        : FRASE_DA_FALHA_AUTOMACAO[r.passo] ?? 'Não foi possível instalar a automação.')];
    return [...cabeca,
        linha('auto-t', T.dados, `Automação${alvo ? ` · hora H ${alvo.dia} ${alvo.hora}` : ''}: o que vai mudar no computador`),
        ...plano.passos.map((p, i) => linha(`auto-p${i}`, T.texto, `○ ${p.texto}`)),
        linha('auto-n', T.secundario, 'Deixa o Mac ligado à corrente e com a tampa aberta. O macOS vai pedir a palavra-passe do administrador.'),
        h(Box, { key: 'pedido-auto', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.vermelho, bold: true }, 'Escreve sim e carrega em Enter para instalar a automação: '), h(Text, { color: T.texto }, `${texto.slice(0, cursor)}▏${texto.slice(cursor)}`)))];
}

/** A6-2c (D209, D318, D329): a fase de armar a gravação real, no «feito», depois do modo e da automação: o pedido do «sim» ou, fechado o pedido, só o resultado (o resto do «feito» sai, para caber em 80×24 e não contradizer). */
function Armar({ interior, auto, proposta, conta, armado, texto, cursor }) {
    const automacao = Boolean(auto?.dados?.plano?.ok) && (auto.resultado?.ok === true || automacaoLigada(auto.dados.estado));
    const resultado = armado?.erro ? [linha('armado-erro', armado.erro === 'sem-confirmacao' ? T.aviso : T.vermelho, fraseDaFalhaAoArmar(armado.erro))]
        : !armado?.mudou ? [linha('armado-ok', T.aviso, 'A gravação real já estava ligada.')]
            : [linha('armado-ok', T.aviso, 'Gravação real ligada.'),
                linha('armado-serio', T.vermelho, 'Agora é a sério: na hora H o sniper inscreve e grava na tua conta.'),
                linha('armado-corrente', T.aviso, automacao ? 'Deixa o Mac ligado à corrente e com a tampa aberta até à hora H.' : 'A automação não está ligada: Configurações › Automação diz como arrancar a inscrição no dia D.'),
                linha('armado-volta', T.secundario, 'Para voltar à simulação, corre o iA outra vez e diz «sim» quando ele a propuser.')];
    if (armado) return [titulo('Gravação real', interior), ...resultado];
    const cor = { modo: T.vermelho, horaH: T.dados, conta: T.dados, sozinho: T.aviso, pedido: T.vermelho };
    return [titulo('Gravação real', interior),
        ...linhasDoPedido({ horaH: String(proposta.horaH), conta: { utilizador: conta.utilizador }, automacao }).map(l => linha(l.chave, cor[l.chave] ?? T.texto, l.texto)),
        h(Box, { key: 'campo', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.vermelho, bold: true }, '> '), h(Text, { color: T.texto }, `${texto.slice(0, cursor)}▏${texto.slice(cursor)}`)))];
}

function Feito({ aplicado, interior, modoEnv = null, modoFeito = null, texto = '', cursor = 0, auto = null, proposta = null, conta = null, armado = null }) {
    if (aplicado.escrito && (armado || armarPorPedir({ fase: 'feito', aplicado, modoEnv, modoFeito, auto, proposta, conta, armado }))) return Armar({ interior, auto, proposta, conta, armado, texto, cursor });
    const modo = aplicado.escrito && modoEnv && modoEnv !== 'simulacao-escrita' ? [
        vazia('sp-modo'),
        linha('modo', modoEnv === 'gravacao' ? T.vermelho : T.aviso, TEXTO_DO_MODO[modoEnv] ?? TEXTO_DO_MODO.desconhecido),
        ...(modoFeito?.erro ? [linha('modo-erro', T.vermelho, `Não foi possível escrever o .env (${modoFeito.erro}), que ficou como estava.`)]
            : modoFeito ? [linha('modo-ok', T.sucesso, 'Simulação escrita no .env: nada é gravado. Para gravar a sério, corre o iA outra vez.')]
                : [h(Box, { key: 'pedido-modo', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.vermelho, bold: true }, 'Escreve sim e carrega em Enter para escrever a simulação no .env: '), h(Text, { color: T.texto }, `${texto.slice(0, cursor)}▏${texto.slice(cursor)}`)))])
    ] : [];
    if (aplicado.escrito) return [
        titulo('Configuração guardada', interior),
        linha('ok', T.sucesso, 'A proposta está guardada na configuração.'),
        ...(aplicado.copia ? [linha('copia', T.texto, `A versão anterior ficou em ${aplicado.copia}`)] : []),
        linha('nada', T.dados, 'Nada foi inscrito.'),
        ...(aplicado.verificacao === true ? [linha('diaria', T.texto, 'Verificação diária ativa: receberás uma notificação se houver publicações ou alterações.')]
            : aplicado.verificacao === false ? [linha('diaria', T.aviso, 'Não foi possível ativar a verificação diária. Tenta em Configurações.')] : []), // R563
        ...modo,
        ...LinhasDaAutomacao({ auto, texto, cursor, aplicado, modoEnv, modoFeito })
    ];
    return [
        titulo('Configuração por escrever', interior),
        linha('motivo', T.vermelho, `A configuração não foi escrita: ${PORQUE_NAO_SE_ESCREVEU[aplicado.motivo] ?? 'ocorreu um erro inesperado. Corre o iA outra vez.'}`),
        linha('nada', T.dados, aplicado.motivo === 'escrita-nao-confirmada' ? 'Nada foi inscrito.' : 'A configuração ficou como estava e nada foi inscrito.')
    ];
}

function Fim({ fim, registo, interior, espaco }) {
    const registoEm = n => registo.slice(-n).map((l, i) => h(Box, { key: `r${i}`, paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'truncate-end' }, semHora(l))));
    if (fim?.erro) return [titulo('iA', interior), linha('erro', T.vermelho, 'Não foi possível arrancar o iA. Nada foi tocado no site.')];
    if (fim?.sinal) return [titulo('iA', interior), linha('sinal', T.vermelho, `O iA foi parado (${String(fim.sinal).slice(0, 12)}). Nada foi escrito.`)];
    const resumo = resumoDoAutopiloto(registo);
    if (resumo.recusa === 'agendador-ativo') return [
        titulo('iA em espera', interior),
        linha('recusa', T.aviso, 'O agendador está ativo, e a conta só aceita uma sessão de cada vez. Pára o agendador e tenta outra vez. Nada foi tocado.')
    ];
    if (fim?.codigo !== 0) return [
        titulo('O iA falhou', interior),
        linha('codigo', T.vermelho, `O iA parou com um erro (código ${fim?.codigo}).${resumo.erro ? ` ${resumo.erro}` : ''}`),
        ...registoEm(Math.max(1, espaco - 3))
    ];
    return [
        titulo('iA', interior),
        linha('sem', T.aviso, 'A leitura acabou sem nenhuma UC. As últimas linhas:'),
        ...registoEm(Math.max(1, espaco - 3))
    ];
}

/**
 * @param {{ modo: string, hora: string, colunas: number, linhas: number, fase: 'aviso' | 'a-ler' | 'escolher' | 'preferencias' | 'a-propor' | 'proposta' | 'a-aplicar' | 'feito' | 'fim', bloqueio?: string | null, texto?: string, cursor?: number,
 *   registo?: string[], fim?: { codigo?: number | null, sinal?: string | null, erro?: string } | null, ucs?: { codigo: string, nome: string }[], marcadas?: Set<string>, posicao?: number,
 *   nota?: string | null, proposta?: ReturnType<typeof resumoDaProposta> | null, aplicado?: ReturnType<typeof resumoDoAplicar> | null, fotograma?: number, semMovimento?: boolean }} props
 */
export function EcraAutopiloto({ posTurma = 0, posDetalhe = 0, prontidao = null, cenario = null, cenariosVistos = [], posCenario = 0, escolhaDocentes = new Map(), posDocente = 0, modo, hora, colunas, linhas, fase, bloqueio = null, texto = '', cursor = texto.length, registo = [], fim = null, ucs = [], marcadas = new Set(), posicao = 0, nota = null, preferencias = PREFERENCIAS_INICIAIS, proposta = null, aplicado = null, fotograma = 0, semMovimento = false, manual = [], modoEnv = null, modoFeito = null, auto = null, conta = null, armado = null, detalhes = false, horaManual = null }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const espaco = Math.max(1, linhas - LINHAS_FIXAS);
    const campoDaAuto = automacaoPorEscrever({ fase, aplicado, modoEnv, modoFeito, auto }); // A5: o campo do «sim» da automação
    const campoDoArmar = armarPorPedir({ fase, aplicado, modoEnv, modoFeito, auto, proposta, conta, armado }); // A6-2c: o campo do «sim» para armar a gravação real
    const campoDoModo = modoPorEscrever({ fase, aplicado, modoEnv, modoFeito }) || campoDaAuto || campoDoArmar;
    const campoDaHora = horaHPorPedir({ fase, proposta, horaManual }); // Beta D4
    const campoDoSim = simDaProposta({ fase, proposta, horaManual });
    const campoDasSobreposicoes = sobreposicoesPorAceitar({ fase, proposta }); // Beta D7
    const teclas = [...(bloqueio ? [['Esc', 'volta']]
        : fase === 'aviso' ? [['Enter', 'corre (só com sim)'], ...(texto === '' ? [['d', detalhes ? 'menos detalhes' : 'mais detalhes']] : []), ['Esc', 'volta']]
            : fase === 'a-ler' || fase === 'a-propor' || fase === 'a-verificar' ? [['Esc', 'cancela e volta']]
                : fase === 'a-aplicar' || (fase === 'feito' && auto?.aCorrer) ? []
                    : fase === 'escolher' ? [['↑↓', 'move'], ['Espaço', 'marca'], ['a', 'todas'], ['Enter', 'segue'], ['Esc', 'volta']]
                        : fase === 'preferencias' ? [['↑↓', 'pergunta'], ['←→', 'muda'], ['Espaço', 'marca'], ['Enter', 'propõe'], ['Esc', 'volta']]
                        : fase === 'docentes' ? [['↑↓', 'move'], ['Espaço', 'muda'], ['Enter', 'propõe outra vez'], ['Esc', 'volta']]
                        : fase === 'detalhes' ? [['↑↓', 'desce e sobe'], ['Esc', 'volta']]
                        : fase === 'prontidao' ? [...(fundoDaProntidao(prontidao, colunas, linhas) ? [['↑↓', 'desce e sobe']] : []), ['Esc', 'volta']]
                        : fase === 'cenarios' ? [['↑↓', 'move'], ['Enter', 'propõe com este'], ['Esc', 'volta']]
                        : campoDaHora ? [['Enter', 'segue'], ['Esc', 'volta']]
                        : campoDasSobreposicoes ? [['Enter', 'aceita (só com sim)'], ['Esc', 'volta']]
                        : campoDoSim || campoDoModo ? (campoDoArmar ? [['Enter', 'arma (só com sim)'], ['Esc', 'volta']] : campoDaAuto ? [['Enter', 'instala (só com sim)'], ['Esc', 'volta']] : [['Enter', 'guarda (só com sim)'], ['Esc', 'volta']]) : [['Esc', 'volta']]), ['Ctrl+C', 'sair']];
    if (fase === 'feito' && aplicado?.escrito && texto === '' && !auto?.aCorrer) teclas.splice(teclas.length - 1, 0, ['r', 'prontidão']); // R526 (item 8)
    if (fase === 'proposta' && comSemana(proposta) && colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS && proposta.turmas.length > 1) teclas.splice(teclas.length - 1, 0, ['↑↓', 'cadeira']); // R570
    if (fase === 'proposta' && cenariosVistos.length && texto === '') teclas.splice(teclas.length - 1, 0, ['c', 'cenários']); // R526 (item 2)
    if (fase === 'proposta' && comSemana(proposta) && texto === '') teclas.splice(teclas.length - 1, 0, ['d', 'detalhes']); // R560 (D488)
    if (fase === 'proposta' && proposta?.docentes?.length && texto === '') teclas.splice(teclas.length - 1, 0, ['p', 'docentes']); // R526 (item 1)
    const aoLado = !bloqueio && fase === 'proposta' && comSemana(proposta) && colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS;
    const corpo = bloqueio ? [titulo('iA', interior), linha('bloqueio', T.aviso, bloqueio)]
        : fase === 'aviso' ? Aviso({ texto, cursor, interior, manual, detalhes })
            : fase === 'a-ler' ? ALer({ registo, fotograma, semMovimento, interior })
                : fase === 'escolher' ? Escolher({ ucs, marcadas, cursor: posicao, nota, interior, espaco })
                : fase === 'prontidao' ? Prontidao({ prontidao, interior, posicao: posDetalhe, espaco })
                : fase === 'a-verificar' ? [titulo('Prontidão', interior), linha('av', T.secundario, 'A ver o relógio, o computador e as medidas guardadas…')]
                : fase === 'cenarios' ? Cenarios({ cenarios: cenariosVistos, escolhido: cenario, cursor: posCenario, interior })
                : fase === 'detalhes' && proposta ? Detalhes({ proposta, posicao: posDetalhe, interior, espaco })
                : fase === 'docentes' && proposta ? Docentes({ docentes: proposta.docentes ?? [], escolha: escolhaDocentes, cursor: posDocente, interior, espaco })
                    : fase === 'preferencias' ? Preferencias({ preferencias, interior })
                    : fase === 'a-propor' ? ALer({ registo, fotograma, semMovimento, interior, nome: 'iA · a propor', inicio: 'A ler as UCs escolhidas…' })
                        : fase === 'proposta' && proposta ? Proposta({ proposta, texto, cursor, interior, espaco, horaManual, aoLado: aoLado ? { preferencias, cenarios: cenariosVistos, cenario, escolhida: posTurma, colunas, altura: linhas - 3 } : null })
                            : fase === 'a-aplicar' ? ALer({ registo, fotograma, semMovimento, interior, nome: 'iA · a guardar', inicio: 'A escrever a configuração…' })
                                : fase === 'feito' && aplicado ? Feito({ aplicado, interior, modoEnv, modoFeito, texto, cursor, auto, proposta, conta, armado })
                                    : Fim({ fim, registo, interior, espaco });
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        aoLado ? corpo : h(Corpo, { key: 'corpo', colunas, elementos: corpo }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...teclas.map(([tecla, nome]) => h(Tecla, { key: tecla, tecla, texto: nome })))));
}

const FASES_COM_LISTA = new Set(['escolher', 'docentes', 'cenarios', 'detalhes', 'prontidao']);
/** R569 (D503): o que o Ctrl+C interrompe em cada fase. @param {{ fase: string, auto?: { aCorrer?: boolean } | null }} s @returns {string | null} */
export function avisoDeSaidaDoIA({ fase, auto }) {
    if (auto?.aCorrer) return 'a automação está a ser instalada';
    if (fase === 'a-aplicar') return 'a configuração está a ser guardada';
    return ['a-ler', 'a-propor', 'a-verificar'].includes(fase) ? 'o iA pára' : null;
}

/**
 * O ecrã com fluxo: o «sim» escrito, o processo (lançado uma só vez, só depois do «sim»), o spinner, a escolha das UCs e o Esc. O estado vive numa referência; o Esc volta e,
 * a ler, pára o processo (desmontar a ler também). `aoEscolher(codigos)` recebe os códigos marcados, por ordem da lista. Um erro ao lançar mostra só «Não foi possível arrancar».
 * @param {{ modo: string, hora: string, colunas: number, linhas: number, bloqueio?: string | null, lancar: (pedido: { argumentos?: string[], aoLinha: (l: string) => void, aoFim: (f: any) => void }) => { cancelar: () => void }, aoTerminar: () => void, aoEscolher?: (codigos: string[]) => void, semMovimento?: boolean }} props
 */
export function FluxoAutopiloto({ janelaToda = 0, modo, hora, colunas, linhas, bloqueio = null, lancar, aoTerminar, aoEscolher, rodaRef = null, semMovimento = false, manual = [], aoAbrirManual, lerModoEnv, escreverModo, lerAutomacao, executarAutomacao, lerConta, armarGravacao }) {
    const e = useRef({ fase: 'aviso', detalhes: false, texto: '', cursor: 0, registo: [], fim: null, ctrl: null, agendado: null, comRelogio: false, ucs: [], marcadas: new Set(), posicao: 0, nota: null, preferencias: PREFERENCIAS_INICIAIS, codigos: [], proposta: null, aplicado: null, aGravar: false, modoEnv: null, modoFeito: null, auto: null, conta: null, armado: null, horaManual: null, escolhaDocentes: new Map(), posDocente: 0, cenario: null, cenariosVistos: [], posCenario: 0, posDetalhe: 0, posTurma: 0 });
    const [, redesenhar] = useReducer(n => n + 1, 0);
    const fotograma = useFotograma({ ativo: ['a-ler', 'a-propor', 'a-aplicar'].includes(e.current.fase) && !semMovimento, intervaloMs: intervaloDeMovimento(modo) });
    e.current.comRelogio = ['a-ler', 'a-propor', 'a-aplicar'].includes(e.current.fase) && !semMovimento;
    const agendar = () => {
        if (e.current.agendado || e.current.comRelogio) return;
        e.current.agendado = setTimeout(() => { e.current.agendado = null; redesenhar(); }, intervaloDeMovimento(modo));
    };
    useEffect(() => () => {
        clearTimeout(e.current.agendado);
        if (e.current.fase === 'a-ler' || e.current.fase === 'a-propor') e.current.ctrl?.cancelar(); // a escrever não se interrompe
    }, []);
    /** Lança o processo da fase `fase` (uma só vez por fase) com os argumentos dados; `aoAcabar` decide a fase seguinte quando ele fecha. */
    const lancarFase = (fase, argumentos, aoAcabar) => {
        const s = e.current;
        s.fase = fase;
        s.registo = [];
        s.fim = null;
        const pedido = {
            aoLinha: l => { s.registo.push(l); if (s.registo.length > MAXIMO_DE_LINHAS) s.registo.shift(); agendar(); },
            aoFim: fim => { s.fim = fim; aoAcabar(fim); redesenhar(); }
        };
        try { s.ctrl = lancar(argumentos ? { argumentos, ...pedido } : pedido); } catch { s.fim = { erro: 'nao-arrancou' }; s.fase = 'fim'; }
        redesenhar();
    };
    const limpo = fim => fim?.codigo === 0 && !fim?.sinal && !fim?.erro;
    const iniciar = () => lancarFase('a-ler', undefined, fim => {
        const s = e.current;
        const resumo = limpo(fim) ? resumoDoAutopiloto(s.registo) : null;
        if (resumo && resumo.ucs.length) { s.ucs = resumo.ucs; s.marcadas = new Set(resumo.sugeridas ?? resumo.ucs.map(u => u.codigo)); s.fase = 'escolher'; } else s.fase = 'fim'; // Beta D3 (U9): a lista é a do aluno; R525 (D434): começam marcadas as do semestre a preparar (sem sugestão, todas)
    });
    const propor = (codigos, preferencias, aceitar = false) => lancarFase('a-propor', ['--ucs', codigos.join(','), '--preferencias', argumentoDasPreferencias(preferencias), ...argumentoDosDocentes(e.current.escolhaDocentes), ...(e.current.cenario ? ['--cenario', e.current.cenario] : []), ...(aceitar ? ['--aceitar-sobreposicoes'] : [])], fim => { // Beta D7: `aceitar` só depois do «sim» próprio
        const s = e.current;
        const resumo = fim?.erro || fim?.sinal ? null : resumoDaProposta(s.registo);
        if (resumo?.cenarios?.length) s.cenariosVistos = resumo.cenarios; // R526 (item 2): a lista fica para depois de escolher um
        if (resumo && resumo.linhas.length) { s.proposta = resumo; s.posTurma = 0; s.horaManual = null; s.texto = ''; s.cursor = 0; s.fase = 'proposta'; } else s.fase = 'fim'; // sem texto da proposta: recusa do agendador ou erro (o Fim diz qual)
    });
    const escrever = () => lancarFase('a-aplicar', ['--aplicar', ...(e.current.horaManual?.valor ? ['--hora-h', e.current.horaManual.valor] : [])], fim => {
        const s = e.current;
        const resumo = resumoDoAplicar(s.registo);
        s.aplicado = resumo;
        if (resumo.horaH && s.proposta) s.proposta = { ...s.proposta, horaH: resumo.horaH }; // Beta D4: a hora H que o núcleo confirmou; o armar mostra-a
        s.modoEnv = null; s.modoFeito = null; s.texto = ''; s.cursor = 0;
        if (resumo.escrito && lerModoEnv && escreverModo) { try { s.modoEnv = lerModoEnv() ?? null; } catch { s.modoEnv = null; } } // A4c-2: só quando o config.json foi escrito
        s.auto = null;
        if (resumo.escrito && lerAutomacao && executarAutomacao) { try { s.auto = { dados: lerAutomacao() ?? null, aCorrer: false, resultado: null }; } catch { s.auto = null; } } // A5: só quando o config.json foi escrito e há automação neste computador
        s.conta = null; s.armado = null;
        if (resumo.escrito && lerConta && armarGravacao) { try { s.conta = lerConta() ?? null; } catch { s.conta = null; } } // A6-2b (D331): só o utilizador; ainda nada o mostra (A6-2c)
        s.fase = fim?.erro || fim?.sinal || (!resumo.escrito && !resumo.motivo) ? 'fim' : 'feito';
    });
    const verProntidao = () => lancarFase('a-verificar', ['--prontidao'], fim => { // R526 (item 8): sem login nem browser
        const s = e.current;
        if (s.fase !== 'a-verificar') return; // cancelada com o Esc
        s.prontidao = fim?.erro || fim?.sinal ? null : resumoDaProntidaoDoIA(s.registo);
        s.fase = 'prontidao'; s.posDetalhe = 0;
    });
    const aplicar = estado => { e.current.texto = estado.t; e.current.cursor = estado.c; redesenhar(); };
    const comCampo = f => f.fase === 'aviso' || horaHPorPedir(f) || sobreposicoesPorAceitar(f) || simDaProposta(f) || modoPorEscrever(f) || automacaoPorEscrever(f) || armarPorPedir(f);
    const escreverOModo = () => { // A4c-2 (D322): só `DRY_RUN=true`; a função não recebe valor nenhum
        const s = e.current;
        try { s.modoFeito = { mudou: Boolean(escreverModo().mudou) }; } catch (err) { s.modoFeito = { erro: String(/** @type {any} */ (err)?.codigo ?? 'erro-de-escrita').slice(0, 40) }; }
        s.texto = ''; s.cursor = 0;
        redesenhar();
    };
    const armar = () => { // A6-2b: ainda sem tecla que a chame; a A6-2c liga-a ao «sim» escrito do pedido. `armarGravacao` não recebe valor nenhum (o «sim» fixo está em `entrada.js`)
        const s = e.current;
        s.armado = armarEResultado(armarGravacao);
        s.texto = ''; s.cursor = 0;
        redesenhar();
    };
    const recusarArmar = () => { // A6-2c: uma resposta que não é «sim» fecha o pedido em simulação; `armarGravacao` não é chamado
        const s = e.current;
        s.armado = { erro: 'sem-confirmacao' }; s.texto = ''; s.cursor = 0;
        redesenhar();
    };
    const vivo = useRef(true);
    useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
    const instalarAutomacao = () => { // A5 (D316, D318): só `instalar`; os comandos do sistema são síncronos, por isso o ecrã «a trabalhar» desenha-se antes
        const s = e.current;
        s.auto.aCorrer = true; s.texto = ''; s.cursor = 0;
        redesenhar();
        setTimeout(async () => {
            let r;
            try { r = await executarAutomacao('instalar'); } catch { r = { ok: false, passo: 'acao' }; }
            if (!vivo.current) return;
            s.auto.aCorrer = false; s.auto.resultado = r && typeof r === 'object' ? r : { ok: false, passo: 'acao' };
            redesenhar();
        }, 80);
    };
    usePaste(colado => { const s = e.current; if (comCampo(s) && !bloqueio) aplicar(colarVisivel({ t: s.texto, c: s.cursor }, colado, 20)); }, { isActive: comCampo(e.current) && !bloqueio });
    const aoTecla = (entrada, chave) => {
        const s = e.current;
        if (chave.escape) {
            if (s.fase === 'prontidao') { s.fase = 'feito'; redesenhar(); return; } // R526 (item 8)
            if (s.fase === 'a-verificar') { s.fase = 'feito'; s.ctrl?.cancelar(); redesenhar(); return; } // cancela a verificação e volta ao «feito», sem sair
            if (s.fase === 'docentes' || s.fase === 'detalhes' || s.fase === 'cenarios') { s.fase = 'proposta'; redesenhar(); return; } // R526: volta à proposta sem propor de novo
            if (s.fase === 'proposta') { s.fase = 'preferencias'; s.texto = ''; s.cursor = 0; redesenhar(); return; } // R571 (D505): mudar as respostas sem começar do princípio
            if (s.fase === 'preferencias') { s.fase = 'escolher'; redesenhar(); return; } // Beta D2: volta à escolha das UCs, com as marcas e as respostas
            if (s.fase === 'a-aplicar' || s.auto?.aCorrer) return; // a escrever o config.json (ou a instalar a automação) não se interrompe: espera pelo resultado
            if (s.fase === 'a-ler' || s.fase === 'a-propor') { s.fase = 'fim'; s.ctrl?.cancelar(); } // marca o fim antes, para o cancelamento não se repetir ao desmontar
            aoTerminar();
            return;
        }
        if (bloqueio) return;
        if (s.fase === 'aviso' && s.texto === '' && !chave.ctrl && !chave.meta) { // com o campo vazio, `d` abre e fecha «mais detalhes» (C5.5g-2b); `c`, `t` e `a` abrem o controlo manual (R337, A7); nenhuma começa «sim»
            if (entrada === 'd') { s.detalhes = !s.detalhes; redesenhar(); return; }
            const destino = aoAbrirManual ? manual.find(m => m.tecla === entrada) : null;
            if (destino) { aoAbrirManual(destino.ecra); return; }
        }
        if (s.fase === 'docentes') { // R526 (item 1)
            const lista = s.proposta?.docentes ?? [];
            if (chave.upArrow) s.posDocente = Math.max(0, s.posDocente - 1);
            else if (chave.downArrow) s.posDocente = Math.min(lista.length - 1, s.posDocente + 1);
            else if (entrada === ' ' && lista.length) {
                const nome = lista[s.posDocente];
                const seguinte = { undefined: 'preferir', preferir: 'evitar', evitar: undefined }[String(s.escolhaDocentes.get(nome))];
                if (seguinte) s.escolhaDocentes.set(nome, seguinte); else s.escolhaDocentes.delete(nome);
            } else if (chave.return) { propor(s.codigos, s.preferencias); return; }
            redesenhar();
            return;
        }
        if (s.fase === 'prontidao') { // R526 (item 8): o Esc (tratado acima) volta ao «feito»; R564: ↑↓ percorrem os itens
            s.posDetalhe = Math.min(fundoDaProntidao(s.prontidao, colunas, linhas), Math.max(0, s.posDetalhe + (chave.downArrow ? 1 : chave.upArrow ? -1 : 0)));
            redesenhar();
            return;
        }
        if (s.fase === 'feito' && s.texto === '' && entrada === 'r' && !chave.ctrl && !chave.meta && !s.auto?.aCorrer && s.aplicado?.escrito) { verProntidao(); return; }
        if (s.fase === 'cenarios') { // R526 (item 2): a 1.ª linha são as tuas preferências (sem cenário)
            if (chave.upArrow) s.posCenario = Math.max(0, s.posCenario - 1);
            else if (chave.downArrow) s.posCenario = Math.min(s.cenariosVistos.length, s.posCenario + 1);
            else if (chave.return) { s.cenario = s.posCenario === 0 ? null : s.cenariosVistos[s.posCenario - 1].id; propor(s.codigos, s.preferencias); return; }
            redesenhar();
            return;
        }
        if (s.fase === 'proposta' && (chave.upArrow || chave.downArrow) && comSemana(s.proposta)) { // R570: a turma de que se veem as aulas, as vagas e o plano B
            s.posTurma = Math.min(s.proposta.turmas.length - 1, Math.max(0, s.posTurma + (chave.downArrow ? 1 : -1)));
            redesenhar();
            return;
        }
        if (s.fase === 'proposta' && s.texto === '' && entrada === 'c' && !chave.ctrl && !chave.meta && s.cenariosVistos.length) { s.fase = 'cenarios'; s.posCenario = 0; redesenhar(); return; }
        if (s.fase === 'detalhes') { // R560
            if (chave.return) s.fase = 'proposta';
            else s.posDetalhe = Math.min(fundoDosDetalhes(s.proposta, colunas, linhas), Math.max(0, s.posDetalhe + (chave.downArrow ? 1 : chave.upArrow ? -1 : 0)));
            redesenhar();
            return;
        }
        if (s.fase === 'proposta' && s.texto === '' && entrada === 'd' && !chave.ctrl && !chave.meta && comSemana(s.proposta)) { s.fase = 'detalhes'; s.posDetalhe = 0; redesenhar(); return; }
        if (s.fase === 'proposta' && s.texto === '' && entrada === 'p' && !chave.ctrl && !chave.meta && s.proposta?.docentes?.length) { s.fase = 'docentes'; s.posDocente = 0; redesenhar(); return; } // R526: com o campo vazio («sim» não tem p)
        if (comCampo(s)) {
            if (chave.return && horaHPorPedir(s)) { // Beta D4: vazio deixa como está; senão a regra do núcleo valida
                const escrito = s.texto.trim();
                if (!escrito) s.horaManual = { respondida: true, valor: null };
                else {
                    try { const par = lerHoraHManual(escrito); s.horaManual = { respondida: true, valor: `${par.diaExecucao} ${par.horaExecucao}` }; } catch (err) { s.horaManual = { respondida: false, erro: String(/** @type {any} */ (err)?.message ?? 'Hora H inválida.').slice(0, 120) }; }
                }
                s.texto = ''; s.cursor = 0; redesenhar(); return;
            }
            if (chave.return && sobreposicoesPorAceitar(s)) { if (s.texto.trim().toLowerCase() === PEDIDO_DO_SIM) propor(s.codigos, s.preferencias, true); return; } // Beta D7: só o «sim» aceita; outra resposta não faz nada
            if (chave.return && armarPorPedir(s)) { const resposta = s.texto.trim().toLowerCase(); if (resposta === PEDIDO_DO_SIM) armar(); else if (resposta) recusarArmar(); return; } // A6-2c: o campo vazio não conta como resposta
            if (chave.return) { if (s.texto.trim().toLowerCase() === PEDIDO_DO_SIM) (s.fase === 'aviso' ? iniciar : s.fase === 'feito' ? (modoPorEscrever(s) ? escreverOModo : instalarAutomacao) : escrever)(); return; }
            const novo = editarComTecla({ t: s.texto, c: s.cursor }, entrada, chave, { maximo: 20 });
            if (novo) aplicar(novo);
            return;
        }
        if (s.fase === 'preferencias') { // Beta D2
            if (chave.return) { aoEscolher?.(s.codigos); s.cenario = null; s.cenariosVistos = []; propor(s.codigos, s.preferencias); return; }
            s.preferencias = teclaNasPreferencias(s.preferencias, { cima: chave.upArrow, baixo: chave.downArrow, esquerda: chave.leftArrow, direita: chave.rightArrow, espaco: entrada === ' ' });
            redesenhar();
            return;
        }
        if (s.fase !== 'escolher') return;
        s.nota = null;
        if (chave.upArrow) s.posicao = Math.max(0, s.posicao - 1);
        else if (chave.downArrow) s.posicao = Math.min(s.ucs.length - 1, s.posicao + 1);
        else if (entrada === ' ') { const c = s.ucs[s.posicao].codigo; if (!s.marcadas.delete(c)) s.marcadas.add(c); }
        else if (entrada === 'a') s.marcadas = s.marcadas.size === s.ucs.length ? new Set() : new Set(s.ucs.map(u => u.codigo));
        else if (chave.return) {
            const codigos = s.ucs.map(u => u.codigo).filter(c => s.marcadas.has(c));
            if (!codigos.length) s.nota = 'Marca pelo menos uma UC (Espaço).';
            else { s.codigos = codigos; s.fase = 'preferencias'; } // Beta D2: antes da proposta, as preferências
        }
        redesenhar();
    };
    useAvisoDeSaida(() => avisoDeSaidaDoIA(e.current));
    useTeclas(aoTecla);
    useEffect(() => { // R562 (D490): a roda anda nas listas como ↑↓; nas outras fases não faz nada
        if (!rodaRef) return undefined;
        rodaRef.current = passo => { if (FASES_COM_LISTA.has(e.current.fase)) aoTecla('', passo < 0 ? { upArrow: true } : { downArrow: true }); };
        return () => { rodaRef.current = null; };
    });
    const { fase, detalhes, texto, cursor, registo, fim, ucs, marcadas, posicao, nota, preferencias, proposta, aplicado, modoEnv, modoFeito, auto, conta, armado, horaManual, escolhaDocentes, posDocente, cenario, cenariosVistos, posCenario, prontidao, posDetalhe, posTurma } = e.current;
    const inteiro = janelaToda > linhas && fase === 'proposta' && comSemana(proposta); // a proposta usa a janela toda; as outras fases deixam a faixa dos painéis ao vivo (R573)
    const ecra = h(EcraAutopiloto, { posTurma, posDetalhe, prontidao, cenario, cenariosVistos, posCenario, escolhaDocentes, posDocente, modo, hora, colunas, linhas: inteiro ? janelaToda : linhas, fase, bloqueio, texto, cursor, registo, fim, ucs, marcadas, posicao, nota, preferencias, proposta, aplicado, fotograma, semMovimento, manual: aoAbrirManual ? manual : [], modoEnv, modoFeito, auto, conta, armado, detalhes, horaManual }); // sem a função que abre o ecrã, o aviso não oferece o controlo manual
    return inteiro ? h(FaixaContext.Provider, { value: null }, ecra) : ecra;
}
