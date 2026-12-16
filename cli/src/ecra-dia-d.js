// Beta, decisão 22 da R440 (U6): fora do macOS não há agente que arranque o sniper sozinho, e as Configurações só diziam «Automação · indisponível».
// Este ecrã («Como vai correr no dia D», Enter na linha Automação das Configurações) diz o caminho: o comando, a janela em que o arrancar, a corrente e a suspensão.
// R466 corrige a R464: o agendador só corre no macOS (`src/hostGuard.js` recusa os outros sistemas com NO-GO), por isso o caminho é arrancar a inscrição à mão
// (`npm run inscrever-agora`, que entra e espera pela abertura até `timeoutEsperaMinutos`, 20 por omissão), entre 15 e 5 minutos antes; sem os pontos de controlo
// do agendador. Também já não diz se «o agendador está a correr»: o `inscrever-agora` não escreve o estado que a CLI lê. Só leitura: não instala, não lança
// nem escreve nada. Os alvos chegam do anfitrião (só o dia e a hora, D173). A automação para Linux e Windows (`docs/PLANO-VARIOS-SISTEMAS.md`) fica para depois do site.
import { createElement as h } from 'react';
import { Box, Text, useInput } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra } from './pecas.js';
import { Tecla, linha, titulo } from './ecra-ensaio.js';
import { instanteDoAlvo } from './automacao.js';

/** A janela para arrancar o `inscrever-agora` à mão: de 15 a 5 minutos antes da hora H (dentro dos 20 minutos que ele espera por omissão). */
export const JANELA_DE_ARRANQUE_MIN = Object.freeze({ de: 15, ate: 5 });
const dois = n => String(n).padStart(2, '0');
const horaDe = d => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
const diaDe = d => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;

/** Onde se desliga a suspensão, pelo sistema (texto fixo; nunca lê o sistema). */
function linhaDaSuspensao(plataforma) {
    if (plataforma === 'win32') return '3. Deixa o computador ligado à corrente e sem suspender: em Definições › Sistema › Energia, põe a suspensão em «Nunca». Num portátil, deixa a tampa aberta.';
    return '3. Deixa o computador ligado à corrente e sem suspender: nas definições de energia, desliga a suspensão automática. Num portátil, deixa a tampa aberta.';
}

/**
 * O guia, puro: o próximo alvo (o primeiro que ainda não passou) e os passos.
 * @param {{ alvos?: { dia: string, hora: string }[], agora?: Date, plataforma?: string }} entrada
 * @returns {{ proximo: { dia: string, hora: string } | null, passou: boolean, passos: string[] }}
 */
export function planoDoDiaD({ alvos = [], agora = new Date(), plataforma = process.platform }) {
    const validos = alvos.filter(a => a && typeof a.dia === 'string' && typeof a.hora === 'string' && !Number.isNaN(instanteDoAlvo(a).getTime()));
    const futuros = validos.filter(a => instanteDoAlvo(a).getTime() > agora.getTime()).sort((a, b) => instanteDoAlvo(a).getTime() - instanteDoAlvo(b).getTime());
    const proximo = futuros[0] ?? null;
    const passou = validos.length > 0 && !proximo;
    let quando;
    if (proximo) {
        const h0 = instanteDoAlvo(proximo);
        const de = new Date(h0.getTime() - JANELA_DE_ARRANQUE_MIN.de * 60_000);
        const ate = new Date(h0.getTime() - JANELA_DE_ARRANQUE_MIN.ate * 60_000);
        const janela = diaDe(de) === diaDe(ate) ? `entre as ${horaDe(de)} e as ${horaDe(ate)} de ${diaDe(ate)}` : `entre as ${horaDe(de)} de ${diaDe(de)} e as ${horaDe(ate)} de ${diaDe(ate)}`;
        quando = `2. Corre-o ${janela}: as inscrições abrem às ${horaDe(h0)} de ${diaDe(h0)}. Ele entra e espera pela abertura (até 20 minutos).`;
    } else if (passou) {
        quando = '2. O dia D que está na configuração já passou: quando houver uma nova abertura, corre-o uns 10 minutos antes dela.';
    } else {
        quando = '2. Corre-o uns 10 minutos antes da abertura das inscrições. Ele entra e espera pela abertura (até 20 minutos).';
    }
    const passos = [
        'Neste computador o sniper ainda não arranca sozinho (o agendador só corre no macOS): no dia D arrancas tu a inscrição, num terminal.',
        '1. Abre um terminal na pasta do sniper e corre: npm run inscrever-agora',
        quando,
        linhaDaSuspensao(plataforma),
        '4. Não feches esse terminal até ele acabar. Sem o agendador não há os pontos de controlo de antes da hora: faz um ensaio (e no Estado) uns dias antes.'
    ];
    return { proximo, passou, passos };
}

/** @param {{ modo: string, hora: string, colunas: number, linhas: number, plano: ReturnType<typeof planoDoDiaD> }} props */
export function EcraDiaD({ modo, hora, colunas, linhas, plano }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const [intro, ...numerados] = plano.passos;
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        titulo('Como vai correr no dia D', interior),
        linha('intro', T.texto, intro),
        h(Box, { key: 'sp2', paddingX: 1 }, h(Text, null, ' ')),
        ...numerados.map((p, i) => linha(`p${i}`, i === 0 ? T.texto : T.secundario, p)),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Tecla, { tecla: 'Esc', texto: 'volta' }), h(Tecla, { tecla: 'q', texto: 'sair' }))));
}

/**
 * O ecrã com as teclas: Esc volta (às Configurações, pelo anfitrião) e `q` sai. Não há campo nem processo.
 * @param {{ aoTerminar: () => void, aoSair?: () => void } & Parameters<typeof EcraDiaD>[0]} props
 */
export function FluxoDiaD({ aoTerminar, aoSair, ...resto }) {
    useInput((entrada, chave) => {
        if (chave.escape) aoTerminar();
        else if (entrada === 'q') aoSair?.();
    });
    return h(EcraDiaD, resto);
}
