// R560 (D488): a proposta do iA desenhada: a semana em blocos (uma coluna por dia, uma linha por hora, uma cor por UC), a tabela das turmas, o que
// pede atenção e o que o «sim» muda. Puro: recebe o que o `resumoDaProposta` leu e devolve linhas { partes: [texto, papel, forte?, bloco?][] };
// o ecrã do iA e a demonstração do site desenham as mesmas. `corrida` é uma linha de texto, que se pode partir. `papel` é uma cor do aspeto ou «uc0»…«uc7»; `bloco` é o número do fundo da UC.

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export const QUANTAS_CORES = 8;
const minutos = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const caber = (texto, largura) => (texto.length <= largura ? texto.padEnd(largura) : `${texto.slice(0, Math.max(0, largura - 1))}…`);
const L = (...partes) => ({ partes: partes.map(p => (typeof p === 'string' ? [p, 'texto'] : p)) });
const VAZIA = L('');
const siglaDe = rotulo => rotulo.split(' ')[0];

/** O número da cor de cada UC, pela ordem das siglas (R571): a cor é da cadeira, e fica a mesma quando uma aula muda de dia ou de um ecrã para outro. @param {{ rotulo: string }[]} aulas @returns {Map<string, number>} */
export const coresPorSigla = aulas => new Map([...new Set(aulas.map(a => siglaDe(a.rotulo)))].sort().map((s, i) => [s, i % QUANTAS_CORES]));

/** «09–11», «16:30–18»: a hora certa escreve-se sem os minutos. */
export const horasCurtas = (inicio, fim) => [inicio, fim].map(x => (x.endsWith(':00') ? x.slice(0, 2) : x)).join('–');

/**
 * R571 (D505): a medida de cada bloco, a mesma na semana inteira, para tudo ficar por baixo do nome do dia. Do mais folgado ao mais apertado: a turma com ar à volta e o sinal na
 * primeira linha; sem o ar; com o sinal na linha das horas; e, quando a turma não cabe ao lado da sigla, por baixo dela.
 * @param {string[]} nomes «ALG TP1» @param {number} bloco colunas do bloco, com a barra @param {boolean} comSinais
 */
function medidaDosBlocos(nomes, bloco, comSinais) {
    const maior = Math.max(...nomes.map(n => n.length)), sigla = Math.max(...nomes.map(n => siglaDe(n).length)), turma = Math.max(...nomes.map(n => n.length - siglaDe(n).length - 1)), extra = comSinais ? 2 : 0;
    if (bloco >= maior + 2 + extra) return { recuo: 1, direita: bloco > maior + 2 + extra ? 1 : 0, partida: false, sinalEm: 0 };
    if (bloco >= maior + 1) return { recuo: 0, direita: 0, partida: false, sinalEm: bloco >= maior + 1 + extra ? 0 : 1 };
    return { recuo: 0, direita: 0, partida: true, sinalEm: bloco >= sigla + 3 ? 0 : bloco >= turma + 3 ? 1 : 2 }; // R573: o sinal nunca corta a sigla nem a turma
}

/**
 * Uma célula: o que há naquele dia nos `passo` minutos a partir de `de`. R570, R571: a barra, a turma e o sinal (✓ confirmada, ◇ simulada, `roda` em curso), e por baixo, nas linhas que houver,
 * a etapa em curso, as horas e a sala: cada texto só se escreve inteiro. A quinta parte diz como se enche: `true` cheio, `'curso'` a meio, `false` em mira. `enche` (R583): a parte já cheia de uma aula que acabou de ficar confirmada, de cima para baixo. O texto começa sempre na coluna do nome do dia.
 */
function celula(aulas, dia, de, passo, bloco, medida, cores, { alternam = [], confirmadas = new Set(), simuladas = new Set(), emCurso = new Map(), roda = '◌', enche = undefined, aoCortar = () => {} } = {}) {
    const aqui = aulas.filter(a => a.dia === dia && minutos(a.inicio) < de + passo && minutos(a.fim) > de), { recuo, direita, partida, sinalEm } = medida;
    const margem = ' '.repeat(1 + recuo), dentro = bloco - 1 - recuo;
    if (!aqui.length) return [[margem, 'linha'], [caber('·', dentro), 'linha']];
    const nome = a => `${a.fixa ? '*' : ''}${a.rotulo}`;
    const cruzam = (a, b) => minutos(a.inicio) < minutos(b.fim) && minutos(b.inicio) < minutos(a.fim);
    // R565: a mesma turma com horas que mudam, e as que o núcleo diz que calham em semanas diferentes, não chocam
    const alterna = (a, b) => a.rotulo === b.rotulo || alternam.some(x => x.dia === dia && ((x.a === a.rotulo && x.b === b.rotulo) || (x.a === b.rotulo && x.b === a.rotulo)));
    const pares = aqui.flatMap((a, i) => aqui.slice(i + 1).filter(b => cruzam(a, b)).map(b => [a, b]));
    const modoDe = a => { const s = siglaDe(a.rotulo); return confirmadas.has(s) ? true : simuladas.has(s) || emCurso.has(s) ? 'curso' : false; };
    const porEncher = a => { const parte = enche?.(a) ?? null, desde = Math.floor(minutos(a.inicio) / passo); return parte !== null && (de / passo - desde + 0.5) / (Math.ceil(minutos(a.fim) / passo) - desde) > parte; };
    const cheia = (a, texto, forte, comSinal) => {
        const s = siglaDe(a.rotulo), cor = cores.get(s), real = modoDe(a), modo = porEncher(a) ? 'curso' : real, livre = dentro - direita;
        const sinal = comSinal && real ? (real === true ? '✓' : simuladas.has(s) ? '◇' : roda) : '';
        return [['▌', `uc${cor}`, true, cor, modo], [`${' '.repeat(recuo)}${sinal ? `${caber(texto, livre - 1)}${sinal}` : caber(texto, livre)}${' '.repeat(direita)}`, `uc${cor}`, forte, cor, modo]];
    };
    if (pares.length && pares.every(([a, b]) => alterna(a, b))) {
        const nomes = [...new Set(aqui.map(nome))];
        if ((nomes.length > 1 ? 1 : 0) + nomes.join('/').length > dentro - direita) aoCortar();
        return cheia(aqui[0], nomes.length > 1 ? `⇄${nomes.join('/')}` : nomes[0], true, false);
    }
    if (pares.length) { // sem lugar para as duas turmas, ficam as duas siglas: diz-se sempre quem choca
        const inteiras = `⚠ ${aqui.map(nome).join('/')}`, siglas = `⚠ ${aqui.map(x => siglaDe(nome(x))).join('/')}`;
        if (siglas.length > dentro) aoCortar();
        return [[margem, 'linha'], [caber(inteiras.length <= dentro ? inteiras : siglas, dentro), 'aviso', true]];
    }
    const a = aqui.reduce((x, y) => (minutos(y.inicio) > minutos(x.inicio) ? y : x)); // duas seguidas na mesma hora: vê-se a que começa
    // o nome escreve-se na primeira linha sem choque: por baixo de uma linha «⚠ A/B», o que resta do bloco continua a dizer de quem é
    const choca = n => aulas.some(b => b !== a && b.dia === dia && cruzam(a, b) && !alterna(a, b) && minutos(b.inicio) < (n + 1) * passo && minutos(b.fim) > n * passo);
    let desde = Math.floor(minutos(a.inicio) / passo);
    while (desde * passo < de && choca(desde)) desde++;
    const linha = Math.floor(de / passo) - desde, unica = linha === 0 && minutos(a.fim) <= de + passo, etapa = emCurso.get(siglaDe(a.rotulo));
    const comSinal = Boolean(modoDe(a)) && linha === sinalEm, livre = dentro - direita - (comSinal ? 2 : 0), primeiro = (...textos) => textos.find(x => x && x.length <= livre) ?? '';
    if (linha === 0 && (partida ? unica || choca(desde + 1) || Math.max(...nome(a).split(' ').map(x => x.length)) > dentro : nome(a).length > dentro - direita)) aoCortar();
    if (linha === 0) return cheia(a, partida && !unica ? siglaDe(nome(a)) : (unica && !a.inicio.endsWith(':00') && primeiro(`${nome(a)} ${a.inicio}`)) || primeiro(nome(a)) || siglaDe(nome(a)), true, comSinal); // R573: sem lugar para a turma inteira fica só a sigla
    const textos = [...(partida ? [a.rotulo.slice(siglaDe(a.rotulo).length + 1)] : []), ...(primeiro(etapa) ? [primeiro(etapa)] : []), primeiro(horasCurtas(a.inicio, a.fim), a.inicio), primeiro(a.sala)];
    return cheia(a, textos[linha - 1] ?? '', false, comSinal);
}

const NOMES_DOS_DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const MARGEM_DAS_HORAS = 3;
/** Quantos dias a semana mostra: de segunda a sexta, e o fim de semana só com aulas. */
export const quantosDias = aulas => Math.max(5, ...(aulas ?? []).map(a => DIAS.indexOf(a.dia) + 1));
const colunasDaSemana = (largura, dias, entre = 1) => { const util = largura - MARGEM_DAS_HORAS; return { entre, bloco: Math.floor((util + entre) / dias) - entre, resto: (util + entre) % dias }; };
/** R573 (D507): quantas colunas se tiram a esta largura para a semana a usar toda com os dias iguais. R575: numa janela pequena nenhuma, que fazem falta às palavras. */
export const aMaisParaDiasIguais = (largura, dias) => { let n = 0; if (largura >= 60) while (n < 2 * dias && colunasDaSemana(largura - n, dias).resto) n++; return n; };
/** Onde começa o texto da semana (o nome do primeiro dia): para a legenda ficar alinhada com ele. */
export const inicioDaSemana = linhas => (linhas.length ? linhas[0].partes.map(p => p[0]).join('').search(/\S/u) : 0);
/** @typedef {{ dia: string, inicio: string, fim: string, fixa: boolean, rotulo: string, sala?: string | null }} Aula */
/**
 * A semana em grelha: uma coluna por dia e uma linha por hora. `inteira` diz se tudo ficou por extenso: nenhum nome cortado e nenhuma hora por mostrar.
 * @param {Aula[]} aulas @param {number} separa as colunas em branco entre os dias
 */
function emGrelha(aulas, largura, altura, alternam, { confirmadas, simuladas, emCurso, roda, enche, folgada = false }, separa) {
    const dias = DIAS.slice(0, quantosDias(aulas));
    const primeira = Math.floor(Math.min(...aulas.map(a => minutos(a.inicio))) / 60);
    const ultima = Math.ceil(Math.max(...aulas.map(a => minutos(a.fim))) / 60) - 1;
    const { bloco, resto } = colunasDaSemana(largura, dias.length, separa), entre = ' '.repeat(separa);
    if (bloco < 5) return { linhas: [], inteira: false }; // a barra, o nome do dia e uma coluna de folga
    const comEntre = k => (k < dias.length - 1 ? entre : ''), margem = ' '.repeat(MARGEM_DAS_HORAS + resto);
    const medida = medidaDosBlocos(aulas.map(a => `${a.fixa ? '*' : ''}${a.rotulo}`), bloco, Boolean(confirmadas || simuladas || emCurso));
    const cores = coresPorSigla(aulas);
    let horas = Array.from({ length: ultima - primeira + 1 }, (_, i) => primeira + i), inteira = true;
    const aCerto = aulas.every(a => minutos(a.inicio) % 60 === 0 && minutos(a.fim) % 60 === 0);
    const maximo = folgada === true ? 8 : Number(folgada);
    const porHora = !folgada ? 1 : [8, 6, ...(aCerto ? [5] : []), 4, ...(aCerto ? [3] : [])].find(k => k <= maximo && horas.length * k + 2 <= altura) ?? (horas.length * 2 + 1 <= altura ? 2 : 1); // R572: três linhas por hora só com aulas a horas certas, para nenhuma começar fora do sítio
    if (horas.length + 1 > altura) horas = horas.filter(hora => aulas.some(a => minutos(a.inicio) < (hora + 1) * 60 && minutos(a.fim) > hora * 60));
    if (horas.length + 1 > altura) return { linhas: [], inteira: false };
    const cabecas = dias.map((d, k) => `${caber(`${' '.repeat(1 + medida.recuo)}${bloco >= 12 ? NOMES_DOS_DIAS[DIAS.indexOf(d)] : d}`, bloco)}${comEntre(k)}`);
    const mais = { alternam, confirmadas, simuladas, emCurso, roda, enche, aoCortar: () => { inteira = false; } };
    const linhas = [
        L([`${margem}${cabecas.join('')}`, 'secundario']),
        ...horas.flatMap(hora => Array.from({ length: porHora }, (_, i) => L([i ? margem : String(hora).padStart(2, '0').padEnd(margem.length), 'secundario'],
            ...dias.flatMap((dia, k) => [...celula(aulas, dia, hora * 60 + i * 60 / porHora, 60 / porHora, bloco, medida, cores, mais), comEntre(k)]))))
    ];
    return { linhas, inteira };
}

/**
 * R575 (D509): a semana em lista, para onde a grelha não cabe com tudo inteiro: uma linha por aula, por ordem, em colunas (o dia, as horas, a turma e a sala, ou com quem choca).
 * A sala é a primeira a sair, e só inteira; as aulas que não cabem contam-se na última linha.
 * @param {Aula[]} aulas
 */
function emLista(aulas, largura, altura, alternam, { confirmadas = new Set(), simuladas = new Set(), emCurso = new Map(), roda = '◌' }) {
    const nome = a => `${a.fixa ? '*' : ''}${a.rotulo}`, cores = coresPorSigla(aulas), alterna = (a, b) => a.rotulo === b.rotulo || alternam.some(x => x.dia === a.dia && [x.a, x.b].includes(a.rotulo) && [x.a, x.b].includes(b.rotulo));
    const porOrdem = [...aulas].sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) || minutos(a.inicio) - minutos(b.inicio) || minutos(a.fim) - minutos(b.fim));
    const turma = Math.max(5, ...aulas.map(a => nome(a).length)), [escreverHoras, horas] = /** @type {[(a: Aula) => string, number][]} */ ([[a => `${a.inicio}–${a.fim}`, 11], [a => horasCurtas(a.inicio, a.fim), Math.max(5, ...aulas.map(a => horasCurtas(a.inicio, a.fim).length))], [a => a.inicio, 5]]).find(([, n], k) => k === 2 || 5 + n + 2 + turma <= largura) ?? [a => a.inicio, 5];
    const comSinal = confirmadas.size + simuladas.size + emCurso.size > 0 && largura >= 5 + horas + 2 + turma + 2, livre = largura - 5 - horas - 2 - turma - (comSinal ? 2 : 0) - 2;
    const aCaber = (partes, cabem = largura) => ({ partes: partes.flatMap(([s, ...resto]) => { const n = Math.min([...s].length, cabem); cabem -= n; return n ? [[[...s].slice(0, n).join(''), ...resto]] : []; }) });
    const mostradas = porOrdem.length + 1 <= altura ? porOrdem : porOrdem.slice(0, altura - 2), faltam = porOrdem.length - mostradas.length;
    // o que vem no fim da linha tem a mesma forma em todas: com quem choca por extenso, só as siglas ou só o sinal; e as salas todas, ou nenhuma
    const outrasDe = (a, quais) => [...new Set(aulas.filter(b => b !== a && b.dia === a.dia && minutos(a.inicio) < minutos(b.fim) && minutos(b.inicio) < minutos(a.fim) && b.rotulo !== a.rotulo && alterna(a, b) === quais).map(b => siglaDe(b.rotulo)))].join(', ');
    const chocam = porOrdem.map(a => outrasDe(a, false)), trocam = porOrdem.map((a, k) => (chocam[k] ? '' : outrasDe(a, true)));
    const formaQueCabe = (siglas, formas) => formas.find(f => siglas.every(x => !x || f(x).length <= livre)) ?? (() => '');
    const doChoque = formaQueCabe(chocam, [x => `⚠ choca com ${x}`, x => `⚠ ${x}`, () => '⚠']), daTroca = formaQueCabe(trocam, [x => `⇄ alterna com ${x}`, x => `⇄ ${x}`, () => '⇄']);
    const comSala = porOrdem.some(a => a.sala) && porOrdem.every((a, k) => chocam[k] || trocam[k] || !a.sala || a.sala.length <= livre) && livre >= 4;
    const doFim = k => { const texto = chocam[k] ? doChoque(chocam[k]) : trocam[k] ? daTroca(trocam[k]) : comSala ? porOrdem[k].sala ?? '' : ''; return texto ? [['  ', 'texto'], [texto, chocam[k] ? 'aviso' : 'secundario']] : []; };
    const sinalDe = a => { const s = siglaDe(a.rotulo); return confirmadas.has(s) ? '✓' : simuladas.has(s) ? '◇' : emCurso.has(s) ? roda : ' '; };
    return [
        aCaber([[`dia  ${'horas'.padEnd(horas)}  ${'turma'.padEnd(turma)}${comSala ? `${comSinal ? '  ' : ''}  sala` : ''}`, 'secundario']]),
        ...mostradas.map((a, k) => { const cor = `uc${cores.get(siglaDe(a.rotulo))}`; return aCaber([[mostradas[k - 1]?.dia === a.dia ? '    ' : `${a.dia} `, 'secundario'], ['▌', cor, true], [escreverHoras(a).padEnd(horas + 2), 'texto'], [nome(a).padEnd(turma), cor, true], ...(comSinal ? [[` ${sinalDe(a)}`, cor, true]] : []), ...doFim(k)]); }),
        ...(faltam ? [aCaber([[`… +${faltam} ${faltam === 1 ? 'aula' : 'aulas'}`, 'secundario']])] : [])
    ];
}

/**
 * R575 (D509): o horário neste lugar: a grelha quando nela tudo se escreve inteiro (primeiro com uma coluna entre os dias, depois sem ela), e senão a lista.
 * @param {Aula[]} aulas
 * @param {number} largura a semana usa-a toda: os dias têm todos a mesma largura e o que sobra fica do lado das horas (R573)
 * @param {number} altura linhas que há para a semana: sem lugar para todas saem primeiro as horas sem aulas
 * @param {{ dia: string, a: string, b: string }[]} [alternam]
 * @param {{ confirmadas?: Set<string>, simuladas?: Set<string>, emCurso?: Map<string, string>, roda?: string, enche?: (aula: Aula) => number | null, folgada?: boolean | number }} [mais] `folgada`: um máximo, ou tantas linhas por hora quantas couberem, até oito
 * @returns {{ linhas: { partes: any[] }[], lista: boolean }}
 */
export function horarioQueCabe(aulas, largura, altura, alternam = [], mais = {}) {
    const validas = (aulas ?? []).filter(a => DIAS.includes(a.dia) && minutos(a.fim) > minutos(a.inicio));
    if (!validas.length || altura < 3) return { linhas: [], lista: false };
    for (const separa of [1, 0]) { const { linhas, inteira } = emGrelha(validas, largura, altura, alternam, mais, separa); if (inteira) return { linhas, lista: false }; }
    return { linhas: emLista(validas, largura, altura, alternam, mais), lista: true };
}
/** As linhas do horário neste lugar. @param {Aula[]} aulas @param {number} largura @param {number} altura @param {{ dia: string, a: string, b: string }[]} [alternam] @param {{ confirmadas?: Set<string>, simuladas?: Set<string>, emCurso?: Map<string, string>, roda?: string, enche?: (aula: Aula) => number | null, folgada?: boolean | number }} [mais] */
export const semanaEmBlocos = (aulas, largura, altura, alternam = [], mais = {}) => horarioQueCabe(aulas, largura, altura, alternam, mais).linhas;

const PORMENOR = /^(?: {4}|Horário: |Resistência: |Proposta escrita em |Situação: |Calendário do horário proposto: |Para ensaiar o dia D )/;
/** As linhas do núcleo que pedem atenção: tudo o que não é a descrição de uma turma nem um pormenor conhecido (uma frase nova mostra-se). */
export function avisosDaProposta({ linhas, turmas }) {
    return linhas.filter(l => !PORMENOR.test(l) && !turmas.some(t => l.startsWith(`${t.uc} ${t.tipo}: ${t.codigo} `)));
}

const DE_CONFIG = [[/^Hora H: /, 'a hora H'], [/^Preferências: /, 'as preferências'], [/^Ordem das cadeiras: /, 'a ordem das UCs'], [/^Horários: /, 'os choques de horário']];
/** O que o «sim» muda, numa frase: quantas UCs entram e mudam, e o nome de todas as que saem. */
export function resumoDasMudancas(diff) {
    const partes = [], ucs = { '+': [], '~': [], '-': [] };
    const deConfig = DE_CONFIG.filter(([regra]) => diff.itens.some(d => regra.test(d.texto))).map(([, nome]) => nome);
    for (const d of diff.itens) if (!DE_CONFIG.some(([regra]) => regra.test(d.texto))) ucs[d.sinal].push(d.texto.split(': ')[0]);
    const contar = (n, uma, varias) => { if (n) partes.push(`${n} ${n === 1 ? uma : varias}`); };
    contar(ucs['+'].length, 'UC nova', 'UCs novas');
    contar(ucs['~'].length, 'UC alterada', 'UCs alteradas');
    if (ucs['-'].length) partes.push(`${ucs['-'].length === 1 ? 'sai' : 'saem'} ${ucs['-'].join(', ')}`);
    if (deConfig.length) partes.push(`${deConfig.length === 1 && !deConfig[0].startsWith('as ') && !deConfig[0].startsWith('os ') ? 'muda' : 'mudam'} ${deConfig.join(', ')}`);
    return `Ao guardar: ${partes.join(' · ')}`;
}

export const DE_FORA = /^\d+ UCs? de fora: /;
const POUCAS = 5; // como o POUCAS_VAGAS do núcleo
export const poucas = t => t.vagas !== null && t.vagas > 0 && t.vagas <= POUCAS;

/** R564: um nome que não cabe corta-se antes do «(PL)» do fim, que diz de que turmas se fala. */
const caberNome = (nome, largura) => {
    const tipo = nome.length > largura ? / \([^()]{1,8}\)$/.exec(nome)?.[0] ?? '' : '';
    return tipo ? `${caber(nome.slice(0, -tipo.length), largura - tipo.length)}${tipo}` : caber(nome, largura);
};

/** R564 (D495): a legenda em `quantas` linhas, uma vez cada cadeira; as que não cabem contam-se. */
function legendaDasTurmas(turmas, largura, quantas, cores) {
    const cadeiras = [...new Map(turmas.map(t => [t.sigla, t])).values()];
    const dispor = fim => {
        const linhas = [];
        let tamanho = Infinity, postas = 0;
        for (const t of cadeiras) {
            const nome = caber(t.uc, Math.min(t.uc.length, largura - t.sigla.length - 1));
            const pedaco = t.sigla.length + 1 + nome.length;
            const limite = i => largura - (i === quantas - 1 ? fim : 0);
            if (tamanho + 3 + pedaco > limite(linhas.length - 1)) {
                if (linhas.length === quantas || pedaco > limite(linhas.length)) break;
                linhas.push([]);
                tamanho = -3;
            }
            linhas.at(-1).push(...(tamanho > 0 ? [['   ', 'texto']] : []), [`${t.sigla} `, cores.has(t.sigla) ? `uc${cores.get(t.sigla)}` : 'texto', true], [nome, 'secundario']);
            tamanho += 3 + pedaco;
            postas++;
        }
        return { linhas, faltam: cadeiras.length - postas };
    };
    if (quantas < 1) return [];
    let { linhas, faltam } = dispor(0);
    if (faltam) {
        ({ linhas, faltam } = dispor(17));
        if (linhas.length < quantas) linhas.push([]);
        linhas.at(-1).push([`${linhas.at(-1).length ? '   ' : ''}+${faltam} ${faltam === 1 ? 'cadeira' : 'cadeiras'}`, 'secundario']);
    }
    return linhas.map(partes => ({ partes }));
}

/** R564 (D495): no máximo `quantas` linhas de avisos; as que não cabem contam-se, e estão nos detalhes. */
const avisosQueCabem = (avisos, quantas) => (avisos.length <= quantas ? avisos
    : quantas < 1 ? [] : [...avisos.slice(0, quantas - 1), L([`… +${avisos.length - quantas + 1} ${avisos.length - quantas + 1 === 1 ? 'linha' : 'linhas'} de avisos (tecla d)`, 'aviso'])]);

/** «sem horário publicado»: as turmas escolhidas que não têm aulas para desenhar. */
export const turmasSemHorario = ({ turmas, aulas }) => turmas.filter(t => !aulas.some(a => a.rotulo === `${t.sigla} ${t.codigo}`));

function tabelaDasTurmas(turmas, largura, cores, fora = []) {
    const maior = (nome, valores, maximo) => Math.min(maximo, Math.max(nome.length, ...valores.map(v => v.length)));
    const sigla = maior('', [...turmas, ...fora].map(t => t.sigla), 8), turma = maior('Turma', turmas.map(t => t.codigo), 8);
    const uc = maior('UC', [...turmas, ...fora].map(t => t.uc), Math.min(Math.max(34, largura - sigla - turma - 45), Math.max(10, largura - sigla - turma - 21)));
    const planos = Math.max(7, largura - sigla - uc - turma - 13);
    const cor = t => (cores.has(t.sigla) ? `uc${cores.get(t.sigla)}` : 'texto');
    return [
        L([`${caber('', sigla)}  ${caber('UC', uc)}  ${caber('Turma', turma)}  Vagas  Plano B`, 'secundario']),
        ...turmas.map(t => L([`${caber(t.sigla, sigla)}  `, cor(t), true], `${caber(t.uc, uc)}  ${caber(t.codigo, turma)}  `, [caber(`${t.vagas ?? '?'}${poucas(t) ? ' ⚠' : ''}`, 7), poucas(t) ? 'aviso' : 'texto'], [caber(t.planosB.join(', ') || 'nenhum', planos).trimEnd(), 'secundario'])),
        ...fora.map(f => L([`${caber(f.sigla, sigla)}  ${caberNome(f.uc, uc)}  `, 'secundario'], [caber(f.motivo, Math.max(1, largura - sigla - uc - 4)).trimEnd(), 'aviso'])) // R562: as que ficaram de fora, com o porquê
    ];
}

/**
 * O corpo da proposta em `espaco` linhas: a hora H, a semana, a tabela (ou só a legenda), os avisos e o resumo das mudanças. A semana cede lugar aos avisos.
 * @param {{ proposta: any, largura: number, espaco: number, horaH?: string | null, resumo?: string | null, quebrar?: (texto: string) => string[] }} p
 */
export function linhasEmGrelha({ proposta, largura, espaco, horaH = null, resumo = null, quebrar = t => [t] }) {
    const { turmas, aulas, fora = [], alternam = [] } = proposta;
    const cores = coresPorSigla(aulas);
    const inscrito = [aulas.some(a => a.fixa) ? '* já inscrito' : '', alternam.length ? '⇄ semanas alternadas' : ''].filter(Boolean).join('   ') || null;
    const cabeca = horaH || inscrito ? [L([horaH ?? '', 'dados'], [`${horaH && inscrito ? '   ' : ''}${inscrito ?? ''}`, 'secundario'])] : [];
    const semHorario = turmasSemHorario({ turmas, aulas });
    const linhasDosAvisos = frases => [...(semHorario.length ? [`Sem horário publicado: ${semHorario.map(t => `${t.uc} ${t.codigo}`).join(', ')}`] : []), ...frases].flatMap(quebrar).map(t => ({ ...L([t, 'aviso']), corrida: true }));
    const avisos = linhasDosAvisos(avisosDaProposta(proposta));
    const fim = resumo ? quebrar(resumo).map(t => ({ ...L([t, 'secundario']), corrida: true })) : [];
    const comPoucas = turmas.filter(poucas);
    const linhasDasPoucas = comPoucas.length ? quebrar(`Poucas vagas: ${comPoucas.map(t => `${t.sigla} ${t.codigo} (${t.vagas})`).join(', ')}`).map(t => ({ ...L([t, 'aviso']), corrida: true })) : [];
    const tabela = tabelaDasTurmas(turmas, largura, cores, fora);
    const semFora = fora.length ? linhasDosAvisos(avisosDaProposta(proposta).filter(l => !DE_FORA.test(l))) : avisos; // R562: com a tabela, já lá estão
    const livre = espaco - cabeca.length - avisos.length - fim.length;
    const inteira = semanaEmBlocos(aulas, largura, Infinity, alternam);
    if (inteira.length + tabela.length + 2 <= livre + avisos.length - semFora.length) return [...cabeca, ...inteira, VAZIA, ...tabela, ...(semFora.length || fim.length ? [VAZIA] : []), ...semFora, ...fim];
    // R564 (D495): sem lugar para tudo, o que muda na configuração fica sempre; os avisos deixam lugar à semana, e o que não cabe conta-se.
    const altura = Math.max(1, espaco);
    const noFim = fim.slice(0, altura);
    const noTopo = cabeca.slice(0, altura - noFim.length);
    const paraDividir = altura - noFim.length - noTopo.length;
    const daSemana = Math.min(inteira.length, 8) + 1;
    const osAvisos = avisosQueCabem([...linhasDasPoucas, ...avisos], Math.min(paraDividir, Math.max(1, paraDividir - daSemana)));
    const resto = paraDividir - osAvisos.length;
    const semana = semanaEmBlocos(aulas, largura, resto - 1, alternam);
    return [...noTopo, ...semana, ...legendaDasTurmas(turmas, largura, resto - semana.length, cores), ...osAvisos, ...noFim];
}

const COR_DO_SINAL = { '+': 'sucesso', '-': 'aviso', '~': 'dados' };
/** «d detalhes»: tudo o que o núcleo disse, e a lista do que muda, linha a linha. */
export function linhasDosDetalhes({ linhas, diff }) {
    const itens = diff?.estado === 'mudancas' ? diff.itens : [];
    return [
        ...linhas.map(l => L([l, l.startsWith('    ') ? 'secundario' : 'texto'])),
        ...(itens.length ? [VAZIA, L(['O que muda na configuração:', 'secundario']), ...itens.map(d => L([`${d.sinal} `, COR_DO_SINAL[d.sinal]], d.texto)), L(['A versão anterior fica guardada em configs/anteriores/.', 'secundario'])] : [])
    ];
}
