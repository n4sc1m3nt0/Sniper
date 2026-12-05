// Ecrã de automação tático («a», macOS), R171, T6 (D173 a D175, D178, D179): diz o que vai mudar no computador (o agente do launchd e o despertar do Mac),
// pede um «sim» escrito (ou «remover», se já há algo instalado) e faz tudo sozinho. Não corre comandos: recebe `ler` (plano e estado) e `acao`
// (instalar ou remover; pode ser assíncrona) de fora, por isso nada aqui toca no sistema. A janela do administrador pode demorar até 2 minutos:
// o contador anda, o Esc fica desligado e quem contém o ecrã é avisado (`aoOcupar`). A palavra-passe pede-a o macOS, num diálogo seu: esta CLI nunca a vê.
// Substitui, quando a T8 chegar, o `ecra-automacao.js` do estilo antigo.
import { createElement as h, useEffect, useRef, useState } from 'react';
import { Box, Text, useInput, usePaste } from 'ink';
import { vazio, editarComTecla, colarVisivel } from './campo-texto.js';
import { TATICO as T } from './tema-tatico.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizTatica, DIREITA, MIN_COLUNAS, MIN_LINHAS } from './pecas-taticas.js';
import { Tecla, linha, titulo } from './ecra-tatico-ensaio.js';
import { limparLinha } from './ensaio.js';

const PEDIDO_DO_SIM = 'sim';
const PEDIDO_DE_REMOVER = 'remover';
const FRASE_DA_FALHA = {
    logs: 'Não consegui criar a pasta dos registos.', plist: 'Não consegui escrever o ficheiro do agente.', validar: 'O macOS recusou o ficheiro do agente.',
    carregar: 'Não consegui carregar o agente.'
};
const SIMBOLO = { feito: ['✓', T.sucesso], 'por-fazer': ['○', T.secundario], falhou: ['✗', T.vermelho] };

const passo = (chave, estado, texto) => {
    const [simbolo, cor] = SIMBOLO[estado];
    return h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.texto }, h(Text, { color: cor }, `${simbolo} `), texto));
};

/** I5b-2: com mais de um despertar, o estado conta-os («despertares agendados 1/2»); com um só, como sempre. */
const rotuloDoDespertar = (estado, plano) => {
    const n = plano?.despertares?.length ?? 0;
    return n > 1 ? `despertares agendados ${estado?.despertaresAgendados ?? 0}/${n}` : 'despertar agendado';
};
const listaDe = datas => datas.join(', ');

/** R215 (U6g): o painel da direita no plano (a 100×30 ou mais): o que já está no computador, um sinal por linha, e o «remover» só com algo instalado. Só lê `estado`. */
function PainelDoEstado({ estado, plano, podeRemover }) {
    const ja = estado ? [['agente instalado', estado.agenteInstalado], ['agente carregado', estado.agenteCarregado], [rotuloDoDespertar(estado, plano), estado.despertarAgendado]] : [];
    return h(Box, { flexDirection: 'column', width: DIREITA }, h(Titulo, { nome: 'JÁ NO COMPUTADOR', largura: DIREITA }),
        ...(ja.length ? ja.map(([nome, ok]) => h(Text, { key: nome, color: T.texto }, h(Text, { color: ok ? T.sucesso : T.secundario }, ok ? '✓ ' : '○ '), nome)) : [h(Text, { key: 'x', color: T.secundario }, 'Estado não lido.')]),
        ...(podeRemover ? [h(Text, { key: 'r', color: T.secundario, wrap: 'wrap' }, 'remover tira o agente e o despertar.')] : []));
}

function Plano({ dados, modo, texto, cursor = texto.length, podeRemover, interior, comPainel = false }) {
    const { plano, alvo, estado } = dados;
    const alvos = dados.alvos ?? [];
    const ja = estado ? [['agente instalado', estado.agenteInstalado], ['agente carregado', estado.agenteCarregado], [rotuloDoDespertar(estado, plano), estado.despertarAgendado]] : [];
    return [
        titulo('AUTOMAÇÃO · O QUE VAI MUDAR NO COMPUTADOR', interior),
        ...(alvos.length > 1 ? [linha('alvo', T.dados, `Horas H: ${alvos.map(a => `${a.dia} ${a.hora}`).join(' · ')}`)] : alvo ? [linha('alvo', T.dados, `Hora H: ${alvo.dia} ${alvo.hora}`)] : []),
        ...plano.passos.map((p, i) => passo(`p${i}`, 'por-fazer', p.texto)),
        ...(plano.aviso ? [linha('aviso', T.aviso, plano.aviso)] : []),
        ...((plano.despertares?.length ?? 0) > 1 ? [linha('umavez', T.secundario, `O macOS pede a palavra-passe uma só vez, para os ${plano.despertares.length} despertares.`)] : []),
        modo === 'gravacao'
            ? h(Box, { key: 'modo', paddingX: 1 }, h(Text, { color: T.vermelho, bold: true, wrap: 'wrap' }, 'GRAVAÇÃO REAL: o agendador vai inscrever a sério na hora H (DRY_RUN=false no .env).'))
            : linha('modo', T.secundario, 'Em simulação o agendador não grava nada. O modo muda no .env, não aqui.'),
        linha('nota', T.secundario, 'Deixa o Mac ligado à corrente e com a tampa aberta; o macOS pede a palavra-passe do administrador numa janela sua.'),
        ...(ja.length && !comPainel ? [h(Box, { key: 'ja', paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.secundario }, 'Já no computador:  ',
            ...ja.map(([nome, ok], i) => h(Text, { key: nome }, i ? '  ' : '', h(Text, { color: ok ? T.sucesso : T.secundario }, ok ? '✓ ' : '○ '), nome))))] : []),
        h(Box, { key: 'pedido', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.vermelho, bold: true }, `Escreve ${PEDIDO_DO_SIM} e carrega em Enter para instalar${podeRemover ? ` (ou ${PEDIDO_DE_REMOVER} para tirar)` : ''}: `), h(Text, { color: T.texto }, `${texto.slice(0, cursor)}▏${texto.slice(cursor)}`)))
    ];
}

function Fim({ resultado, qual, plano, interior }) {
    if (resultado.ok && qual === 'remover') return [titulo('AUTOMAÇÃO REMOVIDA', interior), linha('r', T.sucesso, 'Removi o agente e cancelei o despertar do Mac. O agendador já não arranca sozinho.')];
    if (resultado.ok) return [
        titulo('PRONTO', interior),
        ...plano.passos.map((p, i) => passo(`p${i}`, 'feito', p.texto)),
        linha('desp', T.texto, resultado.despertar ? `O agendador está a correr e o Mac acorda às ${listaDe(resultado.despertares?.length ? resultado.despertares : [resultado.despertar])}.` : 'O agendador está a correr. O despertar do Mac não ficou agendado.'),
        linha('corrente', T.aviso, 'Até à hora H: Mac ligado à corrente e a tampa aberta.')
    ];
    const motivo = limparLinha(resultado.motivo ?? '');
    const ids = plano.passos.map(p => p.id);
    const falhou = ids.indexOf(resultado.passo);
    return [
        titulo('NÃO FICOU TUDO FEITO', interior),
        ...plano.passos.map((p, i) => passo(`p${i}`, falhou < 0 ? 'por-fazer' : i < falhou ? 'feito' : i === falhou ? 'falhou' : 'por-fazer', p.texto)),
        resultado.passo === 'despertar'
            ? linha('f', T.aviso, 'O agente ficou instalado e a correr; só o despertar do Mac falhou (cancelaste a janela do macOS?). Volta a abrir este ecrã e tenta outra vez.')
            : linha('f', T.vermelho, qual === 'remover' ? 'Não consegui remover a automação por completo.' : FRASE_DA_FALHA[resultado.passo] ?? 'Não consegui instalar a automação.'),
        ...(resultado.passo === 'despertar' && qual !== 'remover' && Array.isArray(resultado.despertaresAgendados)
            ? [linha('ficaram', T.texto, resultado.despertaresAgendados.length ? `Só ficaram agendados: ${listaDe(resultado.despertaresAgendados)}.` : 'Nenhum despertar ficou agendado.')] : []),
        ...(motivo ? [linha('motivo', T.secundario, motivo)] : [])
    ];
}

/**
 * O ecrã com fluxo: lê o plano uma vez ao abrir; o «sim» instala, o «remover» (só com algo instalado) tira; o Esc volta, menos a meio da ação.
 * Um `ler` ou uma `acao` que rebentam mostram frases fixas ou o motivo já limpo de escapes; fechar a meio nunca desenha depois.
 * @param {{ modo: string, hora: string, colunas: number, linhas: number, ler: () => any, acao: (qual: 'instalar' | 'remover') => any, aoTerminar: () => void, aoOcupar?: (ocupado: boolean) => void }} props
 */
export function FluxoAutomacaoTatico({ modo, hora, colunas, linhas, ler, acao, aoTerminar, aoOcupar }) {
    const [dados] = useState(() => { try { return ler(); } catch { return null; } });
    const [fase, definirFase] = useState('plano'); // plano → a-correr → fim
    const [campo, definirCampo] = useState(vazio());
    const texto = campo.t;
    const [resultado, definirResultado] = useState(null);
    const [segundos, definirSegundos] = useState(0);
    const qual = useRef('instalar');
    const temporizador = useRef(null);
    const vivo = useRef(true);
    useEffect(() => { vivo.current = true; return () => { vivo.current = false; clearTimeout(temporizador.current); }; }, []);
    useEffect(() => { // o contador só anda enquanto a ação corre
        if (fase !== 'a-correr') return undefined;
        aoOcupar?.(true);
        definirSegundos(0);
        const relogio = setInterval(() => definirSegundos(s => s + 1), 1000);
        return () => { clearInterval(relogio); aoOcupar?.(false); };
    }, [fase]);
    const podeRemover = Boolean(dados?.estado && (dados.estado.agenteInstalado || dados.estado.despertarAgendado));
    const correr = pedido => {
        qual.current = pedido;
        definirFase('a-correr');
        // Os comandos do sistema são síncronos: deixa-se o ecrã «a trabalhar» desenhar-se antes de os correr.
        temporizador.current = setTimeout(async () => {
            let r;
            try { r = await acao(pedido); } catch (err) { r = { ok: false, passo: 'acao', motivo: /** @type {Error} */ (err)?.message ?? String(err) }; }
            if (!vivo.current) return;
            definirResultado(r); definirFase('fim');
        }, 80);
    };
    usePaste(colado => definirCampo(c => colarVisivel(c, colado, 20)), { isActive: fase === 'plano' && Boolean(dados?.plano?.ok) });
    useInput((entrada, chave) => {
        if (chave.escape) { if (fase !== 'a-correr') aoTerminar(); return; }
        if (fase !== 'plano' || !dados?.plano?.ok) return;
        if (chave.return) {
            const pedido = texto.trim().toLowerCase();
            if (pedido === PEDIDO_DO_SIM) correr('instalar');
            else if (pedido === PEDIDO_DE_REMOVER && podeRemover) correr('remover');
            return;
        }
        definirCampo(c => editarComTecla(c, entrada, chave, { maximo: 20 }) ?? c);
    });

    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const plano = dados?.plano;
    const comPainel = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS && Boolean(dados) && Boolean(plano.ok) && fase === 'plano'; // R215 (U6g): só o plano; a trabalhar e o fim ficam numa coluna
    const esq = comPainel ? colunas - DIREITA - 1 : colunas;
    let corpo;
    let teclas = [['Esc', 'volta'], ['Ctrl+C', 'sair']];
    if (!dados) corpo = [titulo('AUTOMAÇÃO', interior), linha('erro', T.vermelho, 'Não consegui ler o estado do computador.')];
    else if (!plano.ok) corpo = [titulo('AUTOMAÇÃO', interior), linha('motivo', T.aviso, plano.motivo)];
    else if (fase === 'a-correr') {
        corpo = [titulo(qual.current === 'remover' ? 'AUTOMAÇÃO · A REMOVER' : 'AUTOMAÇÃO · A INSTALAR', interior),
            linha('t', T.texto, 'A trabalhar… Se o macOS abrir uma janela a pedir a palavra-passe, escreve-a lá.'),
            linha('s', T.secundario, `À espera há ${segundos} s (a janela do macOS espera até 2 minutos; o Esc fica desligado até acabar).`)];
        teclas = [['', 'a aguardar'], ['Ctrl+C', 'sair']];
    } else if (fase === 'fim') corpo = Fim({ resultado, qual: qual.current, plano, interior });
    else {
        corpo = Plano({ dados, modo, texto, cursor: campo.c, podeRemover, interior: esq - 2, comPainel });
        teclas = [['Enter', podeRemover ? 'sim instala · remover tira' : 'instala (só com sim)'], ['Esc', 'volta'], ['Ctrl+C', 'sair']];
    }
    return h(Box, raizTatica({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        ...(comPainel ? [h(Box, { key: 'corpo', paddingRight: 1 }, h(Box, { flexDirection: 'column', width: esq }, ...corpo), h(PainelDoEstado, { estado: dados.estado, plano, podeRemover }))] : corpo),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...teclas.map(([tecla, nome]) => h(Tecla, { key: nome, tecla, texto: nome })))));
}
