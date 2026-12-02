// Ecrã de automação (C3.8, ecrã 4 de docs/DESIGN-CLI.md; tecla «a»): diz o que vai mudar no computador (o agente do
// launchd e o despertar do Mac), pede um «sim» escrito e faz tudo sozinho; para tirar, «remover». Não corre comandos:
// recebe `ler` (plano e estado) e `acao` (instalar ou remover; pode ser assíncrona) de fora, por isso nada aqui toca no sistema (R155).
// A janela de administrador pode demorar até 2 minutos: a ação não bloqueia o processo, o ecrã mostra o tempo a passar e
// avisa quem o contém (`aoOcupar`) para o Esc não o fechar a meio (R156).
// A palavra-passe de administrador pede-a o macOS, num diálogo seu: esta CLI nunca a vê.
import { createElement as h, useEffect, useRef, useState } from 'react';
import { Text, useInput } from 'ink';
import { TEMA } from './tema.js';
import { Ecra } from './ecra.js';
import { Painel, ListaEstados } from './componentes.js';
import { limparLinha } from './ensaio.js';

const PEDIDO_DO_SIM = 'sim';
const PEDIDO_DE_REMOVER = 'remover';
const FRASE_DA_FALHA = {
    logs: 'Não consegui criar a pasta dos registos.', plist: 'Não consegui escrever o ficheiro do agente.', validar: 'O macOS recusou o ficheiro do agente.',
    carregar: 'Não consegui carregar o agente.'
};

function Mudancas({ dados, modo }) {
    const { plano, alvo } = dados;
    return h(Painel, { titulo: 'O que vai mudar no computador', ativo: true },
        alvo ? h(Text, { color: TEMA.info, wrap: 'wrap' }, `Hora H: ${alvo.dia} ${alvo.hora}`) : null,
        h(ListaEstados, { itens: plano.passos.map(p => ({ nome: p.texto, estado: 'porFazer' })) }),
        plano.aviso ? h(Text, { color: TEMA.aviso, wrap: 'wrap' }, plano.aviso) : null,
        modo === 'gravacao'
            ? h(Text, { color: TEMA.erro, bold: true, wrap: 'wrap' }, 'GRAVAÇÃO REAL: o agendador vai inscrever a sério na hora H (DRY_RUN=false no .env).')
            : h(Text, { color: TEMA.texto, wrap: 'wrap' }, 'Em simulação o agendador não grava nada. O modo muda no .env, não aqui.'),
        h(Text, { color: TEMA.atenuado, wrap: 'wrap' }, 'Deixa o Mac ligado à corrente e com a tampa aberta; o macOS pede a palavra-passe do administrador numa janela sua.'));
}

function EstadoAtual({ estado }) {
    return h(Painel, { titulo: 'Já está no computador' },
        h(ListaEstados, { itens: [
            { nome: 'Agente instalado', estado: estado.agenteInstalado ? 'feito' : 'porFazer' },
            { nome: 'Agente carregado', estado: estado.agenteCarregado ? 'feito' : 'porFazer' },
            { nome: 'Despertar do Mac agendado', estado: estado.despertarAgendado ? 'feito' : 'porFazer' }
        ] }));
}

function Fim({ resultado, qual, plano }) {
    if (resultado.ok && qual === 'remover') return h(Painel, { titulo: 'Automação removida', ativo: true },
        h(Text, { color: TEMA.sucesso, wrap: 'wrap' }, 'Removi o agente e cancelei o despertar do Mac. O agendador já não arranca sozinho.'));
    if (resultado.ok) return h(Painel, { titulo: 'Pronto', ativo: true },
        h(ListaEstados, { itens: plano.passos.map(p => ({ nome: p.texto, estado: 'feito' })) }),
        h(Text, { color: TEMA.texto, wrap: 'wrap' }, resultado.despertar ? `O agendador está a correr e o Mac acorda às ${resultado.despertar}.` : 'O agendador está a correr. O despertar do Mac não ficou agendado.'),
        h(Text, { color: TEMA.aviso, wrap: 'wrap' }, 'Até à hora H: Mac ligado à corrente e a tampa aberta.'));
    const motivo = limparLinha(resultado.motivo ?? '');
    const passos = plano.passos.map(p => p.id);
    const falhou = passos.indexOf(resultado.passo);
    return h(Painel, { titulo: 'Não ficou tudo feito', tom: 'erro' },
        passos.length ? h(ListaEstados, { itens: plano.passos.map((p, i) => ({ nome: p.texto, estado: falhou < 0 || i < falhou ? (falhou < 0 ? 'porFazer' : 'feito') : i === falhou ? 'falhou' : 'porFazer' })) }) : null,
        resultado.passo === 'despertar'
            ? h(Text, { color: TEMA.aviso, wrap: 'wrap' }, 'O agente ficou instalado e a correr; só o despertar do Mac falhou (cancelaste a janela do macOS?). Volta a abrir este ecrã e tenta outra vez.')
            : h(Text, { color: TEMA.erro, wrap: 'wrap' }, qual === 'remover' ? 'Não consegui remover a automação por completo.' : FRASE_DA_FALHA[resultado.passo] ?? 'Não consegui instalar a automação.'),
        motivo ? h(Text, { color: TEMA.atenuado, wrap: 'wrap' }, motivo) : null);
}

/** @param {{ colunas: number, linhas: number, modo: string, versao: string, ler: () => any, acao: (qual: 'instalar' | 'remover') => any, aoOcupar?: (ocupado: boolean) => void }} props */
export function EcraAutomacao({ colunas, linhas, modo, versao, ler, acao, aoOcupar }) {
    const [dados] = useState(() => { try { return ler(); } catch { return null; } });
    const [fase, definirFase] = useState('plano'); // plano → a-correr → fim
    const [texto, definirTexto] = useState('');
    const [resultado, definirResultado] = useState(null);
    const qual = useRef('instalar');
    const temporizador = useRef(null);
    const vivo = useRef(true);
    const [segundos, definirSegundos] = useState(0);
    useEffect(() => { vivo.current = true; return () => { vivo.current = false; clearTimeout(temporizador.current); }; }, []);
    useEffect(() => { // o contador só anda enquanto a ação corre; o Esc fica com quem contém o ecrã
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
            if (!vivo.current) return; // o ecrã já foi fechado: nada a desenhar
            definirResultado(r); definirFase('fim');
        }, 80);
    };
    useInput((entrada, tecla) => {
        if (fase !== 'plano' || !dados?.plano?.ok) return;
        if (tecla.return) {
            const pedido = texto.trim().toLowerCase();
            if (pedido === PEDIDO_DO_SIM) correr('instalar');
            else if (pedido === PEDIDO_DE_REMOVER && podeRemover) correr('remover');
        } else if (tecla.backspace || tecla.delete) definirTexto(t => t.slice(0, -1));
        else if (entrada && !tecla.ctrl && !tecla.meta && !tecla.tab && !tecla.escape) definirTexto(t => (t + entrada).slice(0, 20));
    });

    const base = { colunas, linhas, modo, nome: 'Sniper', versao };
    if (!dados) return h(Ecra, { ...base, contexto: 'Automação', teclas: 'Esc volta' }, h(Painel, { titulo: 'Automação', tom: 'erro' }, h(Text, { color: TEMA.erro, wrap: 'wrap' }, 'Não consegui ler o estado do computador.')));
    if (!dados.plano.ok) return h(Ecra, { ...base, contexto: 'Automação', teclas: 'Esc volta' }, h(Painel, { titulo: 'Automação', ativo: true }, h(Text, { color: TEMA.aviso, wrap: 'wrap' }, dados.plano.motivo)));
    if (fase === 'a-correr') return h(Ecra, { ...base, contexto: 'Automação · a trabalhar', teclas: 'a aguardar' },
        h(Painel, { titulo: qual.current === 'remover' ? 'A remover' : 'A instalar', ativo: true },
            h(Text, { color: TEMA.texto, wrap: 'wrap' }, 'A trabalhar… Se o macOS abrir uma janela a pedir a palavra-passe, escreve-a lá.'),
            h(Text, { color: TEMA.atenuado, wrap: 'wrap' }, `À espera há ${segundos} s (a janela do macOS espera até 2 minutos; o Esc fica desligado até acabar).`)));
    if (fase === 'fim') return h(Ecra, { ...base, contexto: 'Automação · fim', teclas: 'Esc volta' }, h(Fim, { resultado, qual: qual.current, plano: dados.plano }));
    return h(Ecra, { ...base, contexto: 'Automação', teclas: podeRemover ? 'sim instala · remover tira · Esc volta' : 'Enter instala (só com sim) · Esc volta' },
        h(Mudancas, { dados, modo }),
        dados.estado ? h(EstadoAtual, { estado: dados.estado }) : null,
        h(Text, null, h(Text, { color: TEMA.identidade, bold: true }, `Escreve ${PEDIDO_DO_SIM} e carrega em Enter para instalar${podeRemover ? ` (ou ${PEDIDO_DE_REMOVER} para tirar)` : ''}: `), h(Text, { color: TEMA.texto }, `${texto}▏`)));
}
