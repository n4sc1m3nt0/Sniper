// R559 (D487), R571 (D505): o motor da demonstração do site. Puro: recebe teclas e a passagem do tempo e devolve o estado seguinte; não toca no
// DOM, não pede nada à rede e não guarda nada. Os ecrãs não se desenham aqui: são os da CLI (`ecras.mjs`). Os dados e a hora H são os do sniper (R577, D511).
import { PREFERENCIAS_INICIAIS, teclaNasPreferencias } from '../../../cli/src/preferencias-do-ia.js';
import { UCS, UTILIZADOR, cenariosDa, estadoDaCli, guiao, propor } from '../../../cli/src/demonstracao.js';
export * from '../../../cli/src/demonstracao.js';

// ── O estado e as teclas ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const ETAPAS = [
    { id: 'boas-vindas', nome: 'Boas-vindas' }, { id: 'conta', nome: 'A conta' }, { id: 'ia', nome: 'O horário' },
    { id: 'ativar', nome: 'Ativar' }, { id: 'hora', nome: 'A hora H' }, { id: 'resultado', nome: 'O resultado' }
];
const MAXIMO_DO_CAMPO = 20;
/** O que o iA escreve no registo enquanto trabalha (`src/autopiloto-cli.js`), e a fase que se segue. */
export const LEITURAS = {
    'a-ler': { registo: ['A fazer login (via .env)...'], depois: 'escolher' },
    'a-propor': { registo: ['A fazer login (via .env)...', 'A ler as tuas UCs...'], depois: 'proposta' },
    'a-aplicar': { registo: [], depois: 'automacao' },
    'a-instalar': { registo: [], depois: 'armar' }
};
const COM_CAMPO = new Set(['aviso', 'proposta', 'automacao', 'armar']);

const NOVO = { fase: 'boas-vindas', pagina: 0, texto: '', passo: 0, marcadas: UCS.map(u => u.codigo), posicao: 0, nota: null, preferencias: PREFERENCIAS_INICIAIS, proposta: null, real: null, instante: 0, corre: false, linha: 0, foco: 0, zoom: false, cenario: null, cenarios: [], turmaVista: 0, tecla: null };
export const inicio = () => ({ ...NOVO });
const em = (e, fase, mais = {}) => ({ ...e, fase, texto: '', passo: 0, nota: null, linha: 0, foco: 0, zoom: false, tecla: null, ...mais });
const comProposta = e => ({ ...e, proposta: propor(e.marcadas, e.preferencias, e.cenario), cenarios: e.cenario ? e.cenarios : cenariosDa(e.marcadas, e.preferencias) });

/** Começa numa etapa, com as respostas por omissão no que ficou para trás. */
export function irPara(etapa, { real = true } = {}) {
    const e = comProposta(inicio());
    if (etapa === 'conta') return em(inicio(), 'arranque');
    if (etapa === 'ia') return em(inicio(), 'aviso');
    if (etapa === 'ativar') return em(e, 'automacao');
    if (etapa === 'hora') return em(e, 'estado', { real });
    if (etapa === 'resultado') return em(e, 'estado', { real, instante: guiao({ ...e, real }).length - 1 });
    return inicio();
}

export function etapaDe(e) {
    if (e.fase === 'boas-vindas') return 'boas-vindas';
    if (['arranque', 'utilizador', 'palavra', 'guardadas'].includes(e.fase)) return 'conta';
    if (['automacao', 'a-instalar', 'armar', 'armado'].includes(e.fase)) return 'ativar';
    if (e.fase === 'estado') return e.instante === guiao(e).length - 1 ? 'resultado' : 'hora';
    return 'ia';
}

const VOLTA = { arranque: ['boas-vindas', { pagina: 3 }], utilizador: ['arranque'], palavra: ['arranque'], aviso: ['arranque'], 'a-ler': ['arranque'], escolher: ['arranque'], preferencias: ['escolher'], 'a-propor': ['arranque'], proposta: ['preferencias'], detalhes: ['proposta'], cenarios: ['proposta'] };
const aVoltar = e => (['detalhes', 'cenarios'].includes(e.fase) ? { linha: e.turmaVista } : {}); // os detalhes e os cenários devolvem a proposta como estava

const comSim = e => e.texto.trim().toLowerCase() === 'sim';
function enter(e) {
    switch (e.fase) {
        case 'boas-vindas': return e.pagina < 3 ? { ...e, pagina: e.pagina + 1 } : em(e, 'arranque');
        case 'arranque': return em(e, 'utilizador');
        case 'utilizador': return e.texto === UTILIZADOR ? em(e, 'palavra') : { ...e, texto: UTILIZADOR };
        case 'palavra': return em(e, 'guardadas');
        case 'guardadas': return em(e, 'aviso');
        case 'aviso': return comSim(e) ? em(e, 'a-ler') : e;
        case 'escolher': return e.marcadas.length ? em(e, 'preferencias') : { ...e, nota: 'Marca pelo menos uma UC (Espaço).' };
        case 'preferencias': return em(comProposta({ ...e, cenario: null }), 'a-propor');
        case 'proposta': return comSim(e) ? em(e, 'a-aplicar') : e;
        case 'detalhes': return em(e, 'proposta', aVoltar(e));
        case 'cenarios': return em(comProposta({ ...e, cenario: e.linha ? e.cenarios[e.linha - 1].id : null }), 'a-propor');
        case 'automacao': return comSim(e) ? em(e, 'a-instalar') : e;
        case 'armar': return e.texto.trim() ? em(e, 'armado', { real: comSim(e) }) : e; // o campo vazio não conta como resposta
        case 'armado': return em(e, 'estado', { instante: 0, corre: false });
        case 'estado': return e.instante === 0 && !e.corre ? { ...e, corre: true, instante: 1 } : e;
        default: return e;
    }
}

const alternar = (lista, codigo) => UCS.map(u => u.codigo).filter(c => (c === codigo ? !lista.includes(c) : lista.includes(c)));

/**
 * @param {ReturnType<typeof inicio>} e
 * @param {string} t 'Enter', 'Esc', 'cima', 'baixo', 'esquerda', 'direita', 'espaco', 'apagar', uma letra, 'sim' (escreve-o de uma vez), 'uc:N' ou 'pref:N' ou 'dia:N' (um toque na linha), 'de-novo'
 */
export function tecla(antes, t) {
    const e = antes.tecla ? { ...antes, tecla: null } : antes;
    if (t === 'de-novo') return inicio();
    if (t === 'Enter') return enter(e);
    if (t === 'Esc') { const [fase, mais] = VOLTA[e.fase] ?? []; return fase ? em(e, fase, mais ?? aVoltar(e)) : e; }
    if (e.fase === 'boas-vindas') {
        if (t === 'direita') return e.pagina < 3 ? enter(e) : e;
        if (t === 'esquerda') return { ...e, pagina: Math.max(0, e.pagina - 1) };
        return t === 's' ? em(e, 'arranque') : e;
    }
    if (e.fase === 'arranque') return t === 'c' ? enter(e) : e;
    if (e.fase === 'proposta' && t === 'd' && e.texto === '') return em(e, 'detalhes', { turmaVista: e.linha });
    if (e.fase === 'proposta' && t === 'c' && e.texto === '' && e.cenarios.length) return em(e, 'cenarios', { turmaVista: e.linha });
    const passo = t === 'baixo' ? 1 : t === 'cima' ? -1 : 0, ultima = { proposta: e.proposta?.escolhas.length - 1, estado: e.proposta?.escolhas.length - 1, cenarios: e.cenarios.length, detalhes: Infinity }[e.fase];
    if (passo && ultima !== undefined) return { ...e, linha: Math.min(ultima, Math.max(0, e.linha + passo)) };
    if (e.fase === 'cenarios') { const toque = /^cen:([0-3])$/.exec(t); return toque && Number(toque[1]) <= ultima ? { ...e, linha: Number(toque[1]) } : e; }
    if (e.fase === 'estado') { const toque = /^alvo:(\d)$/.exec(t); return toque ? { ...e, linha: Math.min(ultima, Number(toque[1])) } : /^[eircd/?]$/.test(t) ? { ...e, tecla: t } : e; }
    if (COM_CAMPO.has(e.fase)) {
        if (t === 'sim') return { ...e, texto: 'sim' };
        if (t === 'nao') return { ...e, texto: 'não' };
        if (t === 'apagar') return { ...e, texto: e.texto.slice(0, -1) };
        const letra = t === 'espaco' ? ' ' : t;
        return [...letra].length === 1 && e.texto.length < MAXIMO_DO_CAMPO ? { ...e, texto: e.texto + letra } : e;
    }
    if (e.fase === 'escolher') {
        const s = { ...e, nota: null };
        if (t === 'cima') return { ...s, posicao: Math.max(0, e.posicao - 1) };
        if (t === 'baixo') return { ...s, posicao: Math.min(UCS.length - 1, e.posicao + 1) };
        if (t === 'espaco') return { ...s, marcadas: alternar(e.marcadas, UCS[e.posicao].codigo) };
        if (t === 'a') return { ...s, marcadas: e.marcadas.length === UCS.length ? [] : UCS.map(u => u.codigo) };
        const toque = /^uc:([0-4])$/.exec(t);
        return toque ? { ...s, posicao: Number(toque[1]), marcadas: alternar(e.marcadas, UCS[Number(toque[1])].codigo) } : e;
    }
    if (e.fase === 'preferencias') {
        const p = e.preferencias;
        const dia = /^dia:([0-5])$/.exec(t), linha = /^pref:([1-5])$/.exec(t);
        const novas = dia ? teclaNasPreferencias({ ...p, linha: 0, dia: Number(dia[1]) }, { espaco: true })
            : linha ? teclaNasPreferencias({ ...p, linha: Number(linha[1]) }, { espaco: true })
                : teclaNasPreferencias(p, { cima: t === 'cima', baixo: t === 'baixo', esquerda: t === 'esquerda', direita: t === 'direita', espaco: t === 'espaco' });
        return { ...e, preferencias: novas };
    }
    return e;
}

const ASTERISCOS = 12;
/** Quanto falta (em ms) para o ecrã avançar sozinho, ou `null` se espera pela pessoa. */
export function espera(e) {
    if (e.fase === 'utilizador') return e.texto === UTILIZADOR ? null : 45;
    if (e.fase === 'palavra') return e.texto.length < ASTERISCOS ? 90 : null;
    if (e.fase === 'a-instalar') return 1300;
    if (LEITURAS[e.fase]) return 750;
    if (e.fase === 'estado' && e.corre) { const g = guiao(e); return e.instante < g.length - 1 ? g[e.instante].dura : null; }
    return null;
}

export function passar(e) {
    if (espera(e) === null) return e;
    if (e.fase === 'utilizador') return { ...e, texto: UTILIZADOR.slice(0, e.texto.length + 1) };
    if (e.fase === 'palavra') return { ...e, texto: '*'.repeat(e.texto.length + 1) }; // R580: não há palavra-passe nenhuma, só os asteriscos
    if (e.fase === 'estado') return { ...e, instante: e.instante + 1 };
    const { registo, depois } = LEITURAS[e.fase];
    return e.passo < registo.length ? { ...e, passo: e.passo + 1 } : em(e, depois);
}
// O guia, por baixo do terminal: o que se está a ver, em palavras do site, e o que carregar a seguir. Aqui não fala a CLI.
const B = (nome, t) => ({ nome, tecla: t });
const pedirSim = (e, porque) => (comSim(e) ? { ...porque, outros: [], botoes: [B('Confirmar', 'Enter')] } : { ...porque, botoes: [B('Escrever «sim»', 'sim')] });
const NO_SNIPER = 'Esta tecla abre um ecrã do sniper instalado. Na demonstração, o que se vê é a hora H.';
const GUIA = {
    'boas-vindas': e => ({ texto: ['É isto que aparece na primeira vez que abres o sniper: um assistente que te leva do zero ao horário pronto.', 'Três passos: tu escolhes, o sniper espera, e à hora certa inscreve-te.', 'Só precisas da conta que já usas no InforEstudante.', 'A conta primeiro, o iA depois. E está pronto.'][e.pagina], botoes: [B(e.pagina === 3 ? 'Começar' : 'Seguinte', 'Enter')] }),
    arranque: () => ({ texto: 'O sniper vê o que falta e pede-to. Ainda não sabe quem és.', botoes: [B('Continuar', 'Enter')] }),
    utilizador: () => ({ texto: 'Na demonstração o utilizador é inventado e escreve-se sozinho. Não escrevas aqui o teu.', botoes: [B('Confirmar', 'Enter')] }),
    palavra: () => ({ texto: 'No sniper a sério, a palavra-passe fica só no teu computador e no ecrã veem-se apenas asteriscos. Aqui não se escreve nenhuma.', botoes: [B('Continuar', 'Enter')] }),
    guardadas: () => ({ texto: 'A conta está ligada. A partir daqui, o iA trata do resto.', botoes: [B('Chamar o iA', 'Enter')] }),
    aviso: e => pedirSim(e, { texto: 'O sniper nunca avança sem ti: cada passo que conta pede um «sim» escrito.' }),
    'a-ler': () => ({ texto: 'O iA entra na conta e lê as tuas UCs. Na demonstração, as cinco são inventadas.', botoes: [] }),
    escolher: () => ({ texto: 'As tuas UCs, já marcadas. Tira as que não queres: toca numa linha ou usa as setas e o espaço.', botoes: [B('Seguir com estas', 'Enter')] }),
    preferencias: e => ({ texto: e.preferencias.livres.length || e.preferencias.periodo !== 'qualquer' ? 'Muda o que quiseres: a proposta segue mesmo as tuas respostas.' : 'Experimenta: marca a sexta como dia sem aulas, ou pede aulas só de manhã. A proposta muda contigo.', botoes: [B('Pedir a proposta', 'Enter')] }),
    'a-propor': () => ({ texto: 'O iA lê as turmas e os horários e procura a combinação que melhor te serve.', botoes: [] }),
    proposta: e => pedirSim(e, { texto: 'A tua semana, com uma cor por UC. Por baixo, as vagas e os planos B de cada turma. Só fica guardada com o teu «sim».', outros: [B('Ver os detalhes', 'd'), ...(e.cenarios.length ? [B('Outros cenários', 'c')] : []), B('Mudar respostas', 'Esc')] }),
    detalhes: () => ({ texto: 'O porquê de cada turma e o que muda na configuração.', botoes: [B('Voltar à proposta', 'Enter')] }),
    cenarios: () => ({ texto: 'O mesmo horário com outro compromisso. Escolhe com as setas ou toca numa linha: a proposta volta a fazer-se com ele.', botoes: [B('Propor com este', 'Enter')], outros: [B('Voltar à proposta', 'Esc')] }),
    'a-aplicar': () => ({ texto: 'A guardar a configuração.', botoes: [] }),
    automacao: e => pedirSim(e, { texto: 'Com isto, o Mac acorda sozinho antes da hora H e o sniper arranca sem ti.' }),
    'a-instalar': () => ({ texto: 'A preparar o Mac para o dia.', botoes: [] }),
    armar: e => ({ ...pedirSim(e, { texto: 'O último «sim» é o que conta: sem ele, o sniper só simula e não grava nada.' }), ...(e.texto ? {} : { outros: [B('Ficar em simulação', 'nao')] }), ...(e.texto ? { botoes: [B('Confirmar', 'Enter')] } : {}) }),
    armado: e => ({ texto: e.real ? 'Está armado. Agora é só esperar pelo dia.' : 'Fica em simulação: no dia faz tudo, menos gravar.', botoes: [B('Ver o ecrã do dia', 'Enter')] }),
    estado: e => {
        const g = guiao(e), s = g[e.instante], ultimo = s.registo.at(-1).texto;
        if (e.instante === g.length - 1) return { texto: e.real === false ? 'Um ensaio do princípio ao fim, sem tocar nas tuas inscrições.' : 'Estás inscrito, e a notificação já está no telemóvel. Tu não carregaste em nada.', botoes: [], fim: true };
        if (!e.corre) return { texto: 'Faltam duas horas. O sniper está à espera; na demonstração, o tempo passa depressa.', botoes: [B('Avançar até à hora H', 'Enter')] };
        if (/não disponível/.test(ultimo)) return { texto: 'A turma favorita esgotou. O sniper passa logo ao plano B.', botoes: [] };
        if (/^16:46/.test(s.agora)) return { texto: 'As inscrições abriram: uma UC a seguir à outra, cada uma confirmada na lista.', botoes: [] };
        return { texto: 'A 60 e a 10 minutos confere a sessão, os horários e a página; a 2 minutos, o computador, a rede e o relógio.', botoes: [] };
    }
};

/** O que a página mostra à volta do terminal: o modo, a hora, o guia, os botões e a notificação. O ecrã é de `ecras.mjs`. */
export function desenhar(e) {
    const s = e.fase === 'estado' ? estadoDaCli(e) : null;
    const guia = e.tecla ? { ...GUIA[e.fase](e), texto: NO_SNIPER } : GUIA[e.fase](e);
    const acabou = etapaDe(e) === 'resultado';
    const n = e.proposta?.escolhas.length;
    return {
        modo: s ? (e.real === false ? 'SIMULAÇÃO' : 'GRAVAÇÃO REAL') : e.fase === 'armado' && e.real ? 'GRAVAÇÃO REAL' : 'SIMULAÇÃO',
        hora: s ? s.agora : '09:41',
        guia: guia.texto, botoes: guia.botoes, outros: guia.outros ?? [], fim: Boolean(guia.fim),
        notificacao: acabou ? (e.real === false ? `${n} de ${n} turmas simuladas, nada gravado` : `${n} de ${n} turmas inscritas e confirmadas`) : null
    };
}
