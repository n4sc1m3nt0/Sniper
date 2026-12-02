// Ecrã do ensaio (C3.8, D116): diz em claro que o ensaio entra no site real com a conta do dono, pede um «sim» escrito
// e só então corre o ensaio do bot, mostrando as linhas do registo e o «Resumo do ensaio». Esc cancela e volta (o
// processo é parado). Não grava nada nem lê o `config.json`; quem o lê é o ensaio (D116).
import { createElement as h, useEffect, useReducer, useRef } from 'react';
import { Text, useInput } from 'ink';
import { TEMA } from './tema.js';
import { Ecra } from './ecra.js';
import { Painel, ListaEstados } from './componentes.js';
import { resumoDoEnsaio, ucAEnsaiar, semHora } from './ensaio.js';
import { ATrabalhar, useFotograma, intervaloDeMovimento } from './movimento.js';

const ESTADOS = { ok: 'feito', 'ja-inscrito': 'porFazer', falhou: 'falhou' };
const MAXIMO_DE_LINHAS = 500;
const PEDIDO_DO_SIM = 'sim';

function Aviso({ texto }) {
    return h(Painel, { titulo: 'Site real: lê isto antes de correr', tom: 'erro' },
        h(Text, { color: TEMA.aviso, wrap: 'wrap' }, 'Este ensaio entra no InforEstudante a sério, com a tua conta (a do .env). Abre um browser.'),
        h(Text, { color: TEMA.texto, wrap: 'wrap' }, 'Não clica em Gravar e não inscreve em nada: marca checkboxes de «Ver Horário» e restaura-as no fim.'),
        h(Text, { color: TEMA.atenuado, wrap: 'wrap' }, 'Escreve auth.json, um ficheiro teste-fluxo-….log e capturas de ecrã nesta pasta, e lê o config.json (que esta CLI não lê).'),
        h(Text, null, h(Text, { color: TEMA.identidade, bold: true }, `Escreve ${PEDIDO_DO_SIM} e carrega em Enter para correr: `), h(Text, { color: TEMA.texto }, `${texto}▏`)));
}

function Registo({ linhas, quantas }) {
    return h(Painel, { titulo: 'Registo do ensaio' },
        linhas.slice(-quantas).map((l, i) => h(Text, { key: i, color: TEMA.atenuado, wrap: 'truncate-end' }, semHora(l))));
}

function Fim({ fim, linhas, quantas }) {
    const { resultados, totais } = resumoDoEnsaio(linhas);
    if (fim.erro) return h(Text, { color: TEMA.erro, wrap: 'wrap' }, 'Não consegui arrancar o ensaio. Nada foi tocado no site.');
    if (fim.sinal) return h(Text, { color: TEMA.erro, wrap: 'wrap' }, `O ensaio foi parado (${String(fim.sinal).slice(0, 12)}). Vê o ficheiro teste-fluxo-*.log desta pasta.`);
    if (fim.codigo !== 0) return h(Painel, { titulo: 'O ensaio falhou', tom: 'erro' },
        h(Text, { color: TEMA.erro, wrap: 'wrap' }, `O ensaio parou com um erro (código ${fim.codigo}). Vê as últimas linhas e o ficheiro teste-fluxo-*.log desta pasta.`),
        h(Registo, { linhas, quantas }));
    if (!totais) return h(Painel, { titulo: 'Ensaio', ativo: true },
        h(Text, { color: TEMA.aviso, wrap: 'wrap' }, 'O ensaio terminou sem o resumo final. Vê o ficheiro teste-fluxo-*.log desta pasta.'),
        resultados.length ? h(ListaEstados, { itens: resultados.map(r => ({ nome: r.uc, estado: ESTADOS[r.estado], detalhe: r.motivo })) }) : null);
    return h(Painel, { titulo: 'Resumo do ensaio', ativo: true },
        h(ListaEstados, { itens: resultados.slice(0, quantas).map(r => ({ nome: r.uc, estado: ESTADOS[r.estado], detalhe: r.motivo })) }),
        h(Text, { color: TEMA.texto, wrap: 'wrap' }, `${totais.ensaiadas} de ${totais.total} ensaiadas · ${totais.jaInscritas} já inscrita(s) · ${totais.falhas} falha(s)`),
        totais.falhas ? h(Text, { color: TEMA.aviso, wrap: 'wrap' }, 'Há falhas: vê o ficheiro teste-fluxo-*.log desta pasta e as capturas de ecrã.') : null,
        h(Text, { color: TEMA.info, wrap: 'wrap' }, 'Nada foi inscrito: o ensaio não clica em Gravar.'));
}

/** @param {{ colunas: number, linhas: number, modo: string, versao: string, bloqueio?: string | null, lancar: (pedido: { aoLinha: (l: string) => void, aoFim: (f: any) => void }) => { cancelar: () => void } }} props */
export function EcraEnsaio({ colunas, linhas, modo, versao, bloqueio = null, lancar, semMovimento = false }) {
    const e = useRef({ fase: 'aviso', texto: '', registo: [], fim: null, ctrl: null, agendado: null, comRelogio: false });
    const [, redesenhar] = useReducer(n => n + 1, 0);
    // Um só ritmo para o ecrã (R158): com o spinner a andar, o relógio dele redesenha também o registo (lê-o de `e.current`);
    // sem spinner (--no-motion), o registo agenda o seu próprio redesenho ao mesmo ritmo. No máximo 10 por segundo, 1 no dia D.
    const fotograma = useFotograma({ ativo: e.current.fase === 'a-correr' && !semMovimento, intervaloMs: intervaloDeMovimento(modo) });
    e.current.comRelogio = e.current.fase === 'a-correr' && !semMovimento;
    const agendar = () => {
        if (e.current.agendado || e.current.comRelogio) return;
        e.current.agendado = setTimeout(() => { e.current.agendado = null; redesenhar(); }, intervaloDeMovimento(modo));
    };
    useEffect(() => () => {
        clearTimeout(e.current.agendado);
        if (e.current.fase === 'a-correr') e.current.ctrl?.cancelar(); // sair com o ensaio a correr pára-o
    }, []);

    const iniciar = () => {
        const s = e.current;
        s.fase = 'a-correr';
        try {
            s.ctrl = lancar({
                aoLinha: linha => { s.registo.push(linha); if (s.registo.length > MAXIMO_DE_LINHAS) s.registo.shift(); agendar(); },
                aoFim: fim => { s.fim = fim; s.fase = 'fim'; redesenhar(); }
            });
        } catch { s.fim = { erro: 'nao-arrancou' }; s.fase = 'fim'; }
        redesenhar();
    };
    useInput((entrada, tecla) => {
        const s = e.current;
        if (s.fase !== 'aviso' || bloqueio) return;
        if (tecla.return) { if (s.texto.trim().toLowerCase() === PEDIDO_DO_SIM) iniciar(); }
        else if (tecla.backspace || tecla.delete) { s.texto = s.texto.slice(0, -1); redesenhar(); }
        else if (entrada && !tecla.ctrl && !tecla.meta && !tecla.tab && !tecla.escape) { s.texto = (s.texto + entrada).slice(0, 20); redesenhar(); }
    });

    const base = { colunas, linhas, modo, nome: 'Sniper', versao };
    const { fase, texto, registo, fim } = e.current;
    const quantas = Math.max(3, linhas - 14);
    if (bloqueio) return h(Ecra, { ...base, contexto: 'Ensaio', teclas: 'Esc volta' },
        h(Painel, { titulo: 'Ensaio', ativo: true }, h(Text, { color: TEMA.aviso, wrap: 'wrap' }, bloqueio)));
    if (fase === 'aviso') return h(Ecra, { ...base, contexto: 'Ensaio', teclas: 'Enter corre (só com sim) · Esc volta' }, h(Aviso, { texto }));
    if (fase === 'a-correr') {
        const uc = ucAEnsaiar(registo);
        return h(Ecra, { ...base, contexto: 'Ensaio · a correr', teclas: 'Esc cancela e volta' },
            h(ATrabalhar, { texto: uc ? `A ensaiar: ${uc}` : 'A arrancar o ensaio…', modo, ativo: !semMovimento, fotograma }),
            h(Registo, { linhas: registo, quantas }));
    }
    return h(Ecra, { ...base, contexto: 'Ensaio · fim', teclas: 'Esc volta' }, h(Fim, { fim, linhas: registo, quantas }));
}
