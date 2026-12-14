// Beta, decisão 22 da R440 (U6): fora do macOS não há agente que arranque o Sniper sozinho, e as Configurações só diziam «Automação · indisponível».
// Este ecrã («Como vai correr no dia D», Enter na linha Automação das Configurações) diz o caminho: o comando, até quando o correr (uma hora antes da
// abertura do próximo alvo, para apanhar o T-60), a corrente e a suspensão, e se o agendador já está a correr (o `botACorrer` do estado, E1).
// Só leitura: não instala, não lança nem escreve nada. Os alvos chegam do anfitrião (só o dia e a hora, D173). A automação para Linux e Windows
// (`docs/PLANO-VARIOS-SISTEMAS.md`) fica para depois do site.
import { createElement as h } from 'react';
import { Box, Text, useInput } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra } from './pecas.js';
import { Tecla, linha, titulo } from './ecra-ensaio.js';
import { instanteDoAlvo } from './automacao.js';

/** Quanto antes da hora H o agendador tem de estar a correr: o primeiro ponto de verificação é o T-60. */
export const ANTECEDENCIA_MIN = 60;
const dois = n => String(n).padStart(2, '0');
const horaDe = d => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
const diaDe = d => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;

/** Onde se desliga a suspensão, pelo sistema (texto fixo; nunca lê o sistema). */
function linhaDaSuspensao(plataforma) {
    if (plataforma === 'win32') return '3. Deixa o computador ligado à corrente e sem suspender: em Definições › Sistema › Energia, põe a suspensão em «Nunca». Num portátil, deixa a tampa aberta.';
    return '3. Deixa o computador ligado à corrente e sem suspender: nas definições de energia, desliga a suspensão automática. Num portátil, deixa a tampa aberta.';
}

/**
 * O guia, puro: o próximo alvo (o primeiro que ainda não passou), os passos e a verificação.
 * @param {{ alvos?: { dia: string, hora: string }[], agora?: Date, botACorrer?: boolean, plataforma?: string }} entrada
 * @returns {{ proximo: { dia: string, hora: string } | null, passou: boolean, passos: string[], verificacao: { ok: boolean, texto: string } | null }}
 */
export function planoDoDiaD({ alvos = [], agora = new Date(), botACorrer, plataforma = process.platform }) {
    const validos = alvos.filter(a => a && typeof a.dia === 'string' && typeof a.hora === 'string' && !Number.isNaN(instanteDoAlvo(a).getTime()));
    const futuros = validos.filter(a => instanteDoAlvo(a).getTime() > agora.getTime()).sort((a, b) => instanteDoAlvo(a).getTime() - instanteDoAlvo(b).getTime());
    const proximo = futuros[0] ?? null;
    const passou = validos.length > 0 && !proximo;
    let quando;
    if (proximo) {
        const h0 = instanteDoAlvo(proximo);
        const ate = new Date(h0.getTime() - ANTECEDENCIA_MIN * 60_000);
        quando = `2. Corre-o até às ${horaDe(ate)} de ${diaDe(ate)}: as inscrições abrem às ${horaDe(h0)} de ${diaDe(h0)} e ele verifica tudo uma hora antes. Mais cedo também serve: ele espera.`;
    } else if (passou) {
        quando = '2. O dia D que está na configuração já passou: quando houver uma nova abertura, corre-o pelo menos uma hora antes dela.';
    } else {
        quando = '2. Corre-o pelo menos uma hora antes da abertura das inscrições. Mais cedo também serve: ele espera.';
    }
    const passos = [
        'Neste computador o Sniper não arranca sozinho: no dia D corre numa janela de terminal que deixas aberta.',
        '1. Abre um terminal na pasta do Sniper e corre: npm run agendar',
        quando,
        linhaDaSuspensao(plataforma),
        '4. Não feches esse terminal. Para acompanhar, abre esta CLI noutra janela (npm run cli).'
    ];
    const verificacao = botACorrer === true ? { ok: true, texto: '✓ O agendador está a correr.' }
        : botACorrer === false ? { ok: false, texto: '○ O agendador ainda não está a correr neste computador.' } : null;
    return { proximo, passou, passos, verificacao };
}

/** @param {{ modo: string, hora: string, colunas: number, linhas: number, plano: ReturnType<typeof planoDoDiaD> }} props */
export function EcraDiaD({ modo, hora, colunas, linhas, plano }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const [intro, ...numerados] = plano.passos;
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        titulo('COMO VAI CORRER NO DIA D', interior),
        linha('intro', T.texto, intro),
        h(Box, { key: 'sp2', paddingX: 1 }, h(Text, null, ' ')),
        ...numerados.map((p, i) => linha(`p${i}`, i === 0 ? T.texto : T.secundario, p)),
        ...(plano.verificacao ? [h(Box, { key: 'sp3', paddingX: 1 }, h(Text, null, ' ')), linha('verificacao', plano.verificacao.ok ? T.sucesso : T.aviso, plano.verificacao.texto)] : []),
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
