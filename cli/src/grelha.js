// R560 (D488): a proposta do iA desenhada: a semana em blocos (uma coluna por dia, uma linha por hora, uma cor por UC), a tabela das turmas, o que
// pede atenção e o que o «sim» muda. Puro: recebe o que o `resumoDaProposta` leu e devolve linhas { partes: [texto, papel, forte?, bloco?][] };
// o ecrã do iA e a demonstração do site desenham as mesmas. `corrida` é uma linha de texto, que se pode partir. `papel` é uma cor do aspeto ou «uc0»…«uc7»; `bloco` é o número do fundo da UC.

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export const QUANTAS_CORES = 8;
const COLUNA_MAXIMA = 24;
const minutos = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const caber = (texto, largura) => (texto.length <= largura ? texto.padEnd(largura) : `${texto.slice(0, Math.max(0, largura - 1))}…`);
const L = (...partes) => ({ partes: partes.map(p => (typeof p === 'string' ? [p, 'texto'] : p)) });
const VAZIA = L('');
const siglaDe = rotulo => rotulo.split(' ')[0];

/** O número da cor de cada UC, pela ordem em que aparecem. @param {{ rotulo: string }[]} aulas @returns {Map<string, number>} */
export const coresPorSigla = aulas => new Map([...new Set(aulas.map(a => siglaDe(a.rotulo)))].map((s, i) => [s, i % QUANTAS_CORES]));

/** Uma célula: o que há naquele dia àquela hora. */
function celula(aulas, dia, hora, coluna, cores, alternam = []) {
    const aqui = aulas.filter(a => a.dia === dia && minutos(a.inicio) < (hora + 1) * 60 && minutos(a.fim) > hora * 60);
    if (!aqui.length) return [[caber('·', coluna), 'linha']];
    const nome = a => `${a.fixa ? '*' : ''}${a.rotulo}`;
    const cruzam = (a, b) => minutos(a.inicio) < minutos(b.fim) && minutos(b.inicio) < minutos(a.fim);
    // R565: a mesma turma com horas que mudam, e as que o núcleo diz que calham em semanas diferentes, não chocam
    const alterna = (a, b) => a.rotulo === b.rotulo || alternam.some(x => x.dia === dia && ((x.a === a.rotulo && x.b === b.rotulo) || (x.a === b.rotulo && x.b === a.rotulo)));
    const pares = aqui.flatMap((a, i) => aqui.slice(i + 1).filter(b => cruzam(a, b)).map(b => [a, b]));
    if (pares.length && pares.every(([a, b]) => alterna(a, b))) {
        const nomes = [...new Set(aqui.map(nome))], primeira = cores.get(siglaDe(aqui[0].rotulo));
        return [['▌', `uc${primeira}`, true, primeira], [caber(nomes.length > 1 ? `⇄${nomes.join('/')}` : nomes[0], coluna - 1), `uc${primeira}`, true, primeira]];
    }
    if (pares.length) return [[caber(`▲${aqui.map(nome).join('/')}`, coluna), 'aviso', true]];
    const a = aqui.reduce((x, y) => (minutos(y.inicio) > minutos(x.inicio) ? y : x)); // duas seguidas na mesma hora: vê-se a que começa
    const cor = cores.get(siglaDe(a.rotulo)), dentro = coluna - 1;
    const passo = hora - Math.floor(minutos(a.inicio) / 60);
    const acaba = minutos(a.fim) <= (hora + 1) * 60;
    const horas = `${a.inicio}–${a.fim}`;
    const texto = passo === 0 ? (acaba && !a.inicio.endsWith(':00') && nome(a).length + 6 <= dentro ? `${nome(a)} ${a.inicio}` : nome(a)) : passo === 1 ? (horas.length <= dentro ? horas : a.inicio) : '';
    return [['▌', `uc${cor}`, true, cor], [caber(texto, dentro), passo === 0 ? `uc${cor}` : 'texto', passo === 0, cor]];
}

/**
 * @param {{ dia: string, inicio: string, fim: string, fixa: boolean, rotulo: string }[]} aulas
 * @param {number} largura
 * @param {number} altura linhas que há para a semana: sem lugar para todas saem primeiro as horas sem aulas
 */
export function semanaEmBlocos(aulas, largura, altura, alternam = []) {
    const validas = (aulas ?? []).filter(a => DIAS.includes(a.dia) && minutos(a.fim) > minutos(a.inicio));
    if (!validas.length || altura < 3) return [];
    const dias = DIAS.slice(0, Math.max(5, ...validas.map(a => DIAS.indexOf(a.dia) + 1)));
    const primeira = Math.floor(Math.min(...validas.map(a => minutos(a.inicio))) / 60);
    const ultima = Math.ceil(Math.max(...validas.map(a => minutos(a.fim))) / 60) - 1;
    const entre = largura < 60 ? '' : ' '; // num ecrã estreito (o telemóvel, na demonstração) a barra do bloco já separa as colunas
    const coluna = Math.min(COLUNA_MAXIMA, Math.floor((largura - 4) / dias.length) - entre.length);
    const cores = coresPorSigla(aulas);
    let horas = Array.from({ length: ultima - primeira + 1 }, (_, i) => primeira + i);
    if (horas.length + 1 > altura) horas = horas.filter(hora => validas.some(a => minutos(a.inicio) < (hora + 1) * 60 && minutos(a.fim) > hora * 60));
    const faltam = horas.length + 1 > altura ? horas.length + 2 - altura : 0;
    return [
        L([`    ${dias.map(d => caber(d, coluna)).join(entre)}`, 'secundario']),
        ...horas.slice(0, horas.length - faltam).map(hora => L([`${String(hora).padStart(2, '0')}  `, 'secundario'], ...dias.flatMap(dia => [...celula(validas, dia, hora, coluna, cores, alternam), entre]))),
        ...(faltam ? [L([`    … +${faltam} ${faltam === 1 ? 'hora' : 'horas'}`, 'secundario'])] : [])
    ];
}

/**
 * R568 (D502): a semana com as cadeiras já confirmadas cheias de cor e com um ✓. As partes levam um quinto valor, `true` nos blocos cheios. Duas cadeiras com a mesma
 * cor só se enchem juntas. @param {Set<string>} confirmadas as siglas
 */
export function semanaComConfirmadas(aulas, largura, altura, alternam, confirmadas) {
    const porCor = new Map();
    for (const [sigla, n] of coresPorSigla(aulas)) porCor.set(n, (porCor.get(n) ?? true) && confirmadas.has(sigla));
    return semanaEmBlocos(aulas, largura, altura, alternam).map(l => ({
        partes: l.partes.map(([texto, papel, forte = false, bloco], j) => {
            const cheio = bloco !== undefined && porCor.get(bloco) === true;
            return [cheio && texto === '▌' ? (l.partes[j + 1]?.[2] ? '✓' : ' ') : texto, papel, forte, bloco, cheio]; // o ✓ só na primeira linha do bloco
        })
    }));
}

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

const DE_FORA = /^\d+ UCs? de fora: /;
const POUCAS = 5; // como o POUCAS_VAGAS do núcleo
const poucas = t => t.vagas !== null && t.vagas > 0 && t.vagas <= POUCAS;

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

function tabelaDasTurmas(turmas, largura, cores, fora = []) {
    const maior = (nome, valores, maximo) => Math.min(maximo, Math.max(nome.length, ...valores.map(v => v.length)));
    const sigla = maior('', [...turmas, ...fora].map(t => t.sigla), 8), turma = maior('Turma', turmas.map(t => t.codigo), 8);
    const uc = maior('UC', [...turmas, ...fora].map(t => t.uc), Math.min(Math.max(34, largura - sigla - turma - 45), Math.max(10, largura - sigla - turma - 21)));
    const planos = Math.max(7, largura - sigla - uc - turma - 13);
    const cor = t => (cores.has(t.sigla) ? `uc${cores.get(t.sigla)}` : 'texto');
    return [
        L([`${caber('', sigla)}  ${caber('UC', uc)}  ${caber('Turma', turma)}  Vagas  Plano B`, 'secundario']),
        ...turmas.map(t => L([`${caber(t.sigla, sigla)}  `, cor(t), true], `${caber(t.uc, uc)}  ${caber(t.codigo, turma)}  `, [caber(`${t.vagas ?? '?'}${poucas(t) ? ' ▲' : ''}`, 7), poucas(t) ? 'aviso' : 'texto'], [caber(t.planosB.join(', ') || 'nenhum', planos).trimEnd(), 'secundario'])),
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
    const semHorario = turmas.filter(t => !aulas.some(a => a.rotulo === `${t.sigla} ${t.codigo}`));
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
