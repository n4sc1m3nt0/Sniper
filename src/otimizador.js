const { conflitos } = require('./horarios');
const { custosDoDia, validarCustosDoDia, temCustosDoDia, custoDeDocentes } = require('./custosDoDia');

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const PESOS_POR_OMISSAO = { diaLivre: 10, foraJanela: 5, ordemOpcoes: 1, buraco: 3, diaCarregado: 5, almoco: 4, edificio: 3, docentePreferido: 2, docenteEvitar: 6 };

/** @typedef {{ inicio: number, fim: number, uc?: string, turma?: string }} EventoHorario */
/** Decisão 27: `custoExtra` (inteiro) soma-se à pontuação da opção e `motivoExtra` diz porquê; a proposta usa-os nas turmas «Sem vagas». */
/** @typedef {{ codigo: string, eventos: EventoHorario[], docentes?: string[], custoExtra?: number, motivoExtra?: string }} OpcaoTurma */
/** @typedef {{ nome: string, opcoes: OpcaoTurma[] }} CursoHorario */
/** @typedef {{ uc: string, codigo: string | null | undefined, indice: number, semEventos: boolean, motivos: string[] }} EscolhaDaUC a turma escolhida (ou a falta dela) para uma UC */
/** @typedef {{ opcoes: EscolhaDaUC[], conflitos: number, preferencia: number, pontuacao: number, motivosDoHorario?: string[] }} Solucao */
/** @typedef {Solucao & { semConflitos: boolean }} Resultado */
/** @typedef {Solucao & { vetor: number[] }} MelhorAchada a melhor solução até ao momento, com o vetor das escolhas (para o desempate) */
/** @typedef {typeof PESOS_POR_OMISSAO} Pesos */
/** @typedef {{ diasLivres?: string[], janelasPreferidas?: Array<{ inicio: string, fim: string }>, buracoMaximo?: number, maxHorasPorDia?: number, mudancaEdificioMax?: number, almocoLivre?: { inicio: string, fim: string, minutos: number }, pesos?: { diaLivre?: number, foraJanela?: number, ordemOpcoes?: number, buraco?: number, diaCarregado?: number, almoco?: number, edificio?: number, docentePreferido?: number, docenteEvitar?: number }, docentes?: { preferidos?: string[], evitar?: string[] } }} PreferenciasHorario */

/**
 * @param {string | null | undefined} hora «HH:MM»
 * @returns {number | null}
 */
function minutosHora(hora) {
    const m = /^(\d{2}):(\d{2})$/.exec(hora || '');
    return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
}

/**
 * @param {PreferenciasHorario} preferencias
 * @returns {Pesos}
 */
function pesosValidos(preferencias) {
    /** @type {Pesos} */
    const pesos = { ...PESOS_POR_OMISSAO, ...(preferencias.pesos || {}) };
    for (const chave of /** @type {Array<keyof Pesos>} */ (Object.keys(PESOS_POR_OMISSAO))) {
        if (!Number.isFinite(pesos[chave]) || pesos[chave] < 0) throw new Error(`Peso inválido em preferenciasHorario.pesos.${chave}.`);
    }
    return pesos;
}

/**
 * @param {EventoHorario[] | undefined} eventos
 * @param {PreferenciasHorario} preferencias
 * @param {Pesos} pesos
 * @param {string[] | undefined} docentesDaTurma
 * @returns {{ pontuacao: number, motivos: string[] }}
 */
function penalidadeHorario(eventos, preferencias, pesos, docentesDaTurma) {
    // P2e-2b: o custo dos docentes é da turma (uma vez), não de cada aula
    const docentes = custoDeDocentes(docentesDaTurma, preferencias.docentes, pesos);
    let pontuacao = docentes.pontuacao;
    const motivos = [...docentes.motivos];
    const diasLivres = new Set(preferencias.diasLivres || []);
    const janelas = (preferencias.janelasPreferidas || []).map(j => ({ inicio: minutosHora(j.inicio), fim: minutosHora(j.fim) }));
    for (const evento of eventos || []) {
        if (Number.isFinite(evento.inicio)) {
            const dia = DIAS[new Date(evento.inicio * 60000).getUTCDay()];
            if (diasLivres.has(dia)) {
                pontuacao += pesos.diaLivre;
                motivos.push(`aula num dia livre (${dia})`);
            }
        }
        if (janelas.length && Number.isFinite(evento.inicio) && Number.isFinite(evento.fim)) {
            const inicio = new Date(evento.inicio * 60000).getUTCHours() * 60 + new Date(evento.inicio * 60000).getUTCMinutes();
            const fim = new Date(evento.fim * 60000).getUTCHours() * 60 + new Date(evento.fim * 60000).getUTCMinutes();
            if (!janelas.some(j => j.inicio !== null && j.fim !== null && j.inicio <= inicio && fim <= j.fim)) {
                pontuacao += pesos.foraJanela;
                motivos.push('fora das janelas preferidas');
            } else motivos.push('dentro de janela preferida');
        }
    }
    return { pontuacao, motivos };
}

/**
 * Valida as preferências (lança o mesmo erro de sempre) e devolve os pesos.
 * @param {PreferenciasHorario} preferenciasHorario
 * @returns {Pesos}
 */
function validarPreferencias(preferenciasHorario) {
    const pesos = pesosValidos(preferenciasHorario);
    const diasValidos = new Set(DIAS);
    for (const dia of preferenciasHorario.diasLivres || []) {
        if (!diasValidos.has(dia)) throw new Error(`Dia livre inválido: ${dia}.`);
    }
    for (const janela of preferenciasHorario.janelasPreferidas || []) {
        const inicioJanela = minutosHora(janela.inicio);
        const fimJanela = minutosHora(janela.fim);
        if (inicioJanela === null || fimJanela === null || inicioJanela >= fimJanela) {
            throw new Error('Cada janela preferida precisa de início e fim válidos, com início anterior ao fim.');
        }
    }
    const errosDoConjunto = validarCustosDoDia(preferenciasHorario); // P2d-1: buracos, máximo por dia e almoço
    if (errosDoConjunto.length) throw new Error(errosDoConjunto[0]);
    return pesos;
}

/**
 * Pesquisa exaustiva (sem poda): a que existia até à R282. Fica como oráculo dos testes da P2b; `otimizarOpcoes` tem de dar a mesma saída.
 * @param {CursoHorario[]} cursos
 * @param {EventoHorario[]} [inscritas]
 * @param {PreferenciasHorario} [preferenciasHorario]
 * @returns {Resultado}
 */
function otimizarOpcoesExaustivo(cursos, inscritas = [], preferenciasHorario = {}) {
    const pesos = validarPreferencias(preferenciasHorario);
    /** @type {Solucao | null} */
    let melhor = null;
    /** @type {EscolhaDaUC[]} */
    const escolha = [];

    const comCustosDoDia = temCustosDoDia(preferenciasHorario);
    /**
     * @param {number} indice
     * @param {OpcaoTurma[]} selecionadas
     * @param {number} totalConflitos
     * @param {number} preferencia
     * @param {number} pontuacao
     * @returns {void}
     */
    function percorrer(indice, selecionadas, totalConflitos, preferencia, pontuacao) {
        if (indice === cursos.length) {
            /** @type {Solucao} */
            const candidato = { opcoes: [...escolha], conflitos: totalConflitos, preferencia, pontuacao };
            if (comCustosDoDia) {
                // P2d-1: os custos do conjunto, com o horário inteiro (as aulas inscritas e as escolhidas)
                const conjunto = custosDoDia([...inscritas, ...selecionadas.flatMap(opcao => opcao.eventos)], preferenciasHorario, pesos);
                candidato.pontuacao = pontuacao + conjunto.pontuacao;
                if (conjunto.motivos.length) candidato.motivosDoHorario = conjunto.motivos;
            }
            if (!melhor || candidato.conflitos < melhor.conflitos ||
                (candidato.conflitos === melhor.conflitos && candidato.pontuacao < melhor.pontuacao)) melhor = candidato;
            return;
        }

        const curso = cursos[indice];
        const opcoesValidas = curso.opcoes.filter(opcao => Array.isArray(opcao.eventos) && opcao.eventos.length > 0);
        if (!opcoesValidas.length) {
            escolha.push({ uc: curso.nome, codigo: null, indice: -1, semEventos: true, motivos: ['sem eventos no feed'] });
            percorrer(indice + 1, selecionadas, totalConflitos + 1000, preferencia + 1000, pontuacao + 1000);
            escolha.pop();
            return;
        }

        for (const opcao of opcoesValidas) {
            const conflitosExistentes = conflitos(opcao.eventos, inscritas).length;
            let conflitosSelecionadas = 0;
            for (const anterior of selecionadas) conflitosSelecionadas += conflitos(opcao.eventos, anterior.eventos).length;
            const indiceOriginal = curso.opcoes.indexOf(opcao);
            const horario = penalidadeHorario(opcao.eventos, preferenciasHorario, pesos, opcao.docentes);
            const custoOrdem = indiceOriginal * pesos.ordemOpcoes;
            // Beta D1: com o peso da ordem a 0 (a proposta do iA), a posição não é um motivo.
            const motivos = [...(pesos.ordemOpcoes ? [`${indiceOriginal + 1}.ª opção`] : []), ...horario.motivos, ...(opcao.motivoExtra ? [opcao.motivoExtra] : [])];
            escolha.push({ uc: curso.nome, codigo: opcao.codigo, indice: indiceOriginal, semEventos: false, motivos });
            percorrer(indice + 1, [...selecionadas, opcao], totalConflitos + conflitosExistentes + conflitosSelecionadas,
                preferencia + indiceOriginal, pontuacao + custoOrdem + horario.pontuacao + (opcao.custoExtra ?? 0));
            escolha.pop();
        }
    }

    percorrer(0, [], 0, 0, 0);
    // `melhor` só é atribuído dentro de `percorrer`; o TypeScript não vê essa escrita e estreita-o para `null`.
    const encontrado = /** @type {Solucao | null} */ (melhor);
    if (!encontrado) return { opcoes: [], conflitos: 0, preferencia: 0, pontuacao: 0, semConflitos: true };
    return { ...encontrado, semConflitos: encontrado.conflitos === 0 };
}

/**
 * P2b e P2b2 (D278, D279): procura com poda e ordem dinâmica, com a MESMA saída que a exaustiva, desempate incluído.
 * - Os custos são uma soma de termos por grupo e por par de grupos (o custo de um par depende da ordem ORIGINAL dos grupos, não da da procura), por isso a
 *   procura pode escolher os grupos pela ordem que quiser: primeiro o mais apertado (mais conflitos mínimos, menos turmas nesse mínimo), com as melhores turmas primeiro.
 * - Corta um ramo quando o custo já somado mais o mínimo de cada grupo que falta (conflitos com as aulas inscritas e com as escolhas já feitas) passa o melhor.
 * - O desempate da exaustiva é «a primeira achada»: a menor, em ordem lexicográfica, das escolhas pela ordem original. Aqui compara-se isso nas folhas e, com o
 *   custo igual ao melhor, só se corta quando o prefixo já decidido é lexicograficamente maior; nunca por empate.
 * - A pontuação final recalcula-se pela ordem e pela aritmética da exaustiva (os pesos podem ser fracionários); com pesos fracionários os cortes têm folga e
 *   o corte pelo prefixo desliga-se (duas somas iguais podem diferir no último bit, e a exaustiva desempata por isso).
 * @param {CursoHorario[]} cursos
 * @param {EventoHorario[]} [inscritas]
 * @param {PreferenciasHorario} [preferenciasHorario]
 * - P2b3 (D280): com `orcamento` (um número de nós), a procura pára quando o passa, mas só depois de ter achado uma primeira solução inteira, e devolve a melhor
 *   achada até aí com `completa: false`. Sem orçamento (o por omissão) nunca pára e a saída é a exata.
 * @param {number} [orcamento]
 * @returns {{ resultado: Resultado, nos: number, completa: boolean, minimoProvado: boolean }} `nos`: quantas vezes entrou num nível (só para medir a poda); `completa`: a procura não foi interrompida
 */
function otimizarComEstatistica(cursos, inscritas = [], preferenciasHorario = {}, orcamento = Infinity) {
    const pesos = validarPreferencias(preferenciasHorario);
    const n = cursos.length;

    // Por grupo: as opções com eventos, com o custo que não depende das outras escolhas calculado uma vez.
    const grupos = cursos.map(curso => {
        const validas = curso.opcoes.filter(opcao => Array.isArray(opcao.eventos) && opcao.eventos.length > 0).map(opcao => {
            const indiceOriginal = curso.opcoes.indexOf(opcao);
            const horario = penalidadeHorario(opcao.eventos, preferenciasHorario, pesos, opcao.docentes);
            return {
                opcao, indiceOriginal,
                conflitosExistentes: conflitos(opcao.eventos, inscritas).length,
                custoOrdem: indiceOriginal * pesos.ordemOpcoes,
                pontuacaoHorario: horario.pontuacao + (opcao.custoExtra ?? 0), // decisão 27
                motivos: [...(pesos.ordemOpcoes ? [`${indiceOriginal + 1}.ª opção`] : []), ...horario.motivos, ...(opcao.motivoExtra ? [opcao.motivoExtra] : [])]
            };
        });
        return { nome: curso.nome, validas };
    });
    const vazios = grupos.filter(g => !g.validas.length).length;
    const livres = grupos.map((g, i) => i).filter(i => grupos[i].validas.length);
    // mínimo de pontuação que cada grupo ainda soma (só para o limite; a pontuação final recalcula-se à parte)
    const minimoPontuacao = grupos.map(g => g.validas.length ? Math.min(...g.validas.map(o => o.custoOrdem + o.pontuacaoHorario)) : 0);
    // Com pesos inteiros a aritmética é exata e um empate é um empate; com pesos fracionários duas somas iguais podem diferir no último bit, e a exaustiva
    // desempata por esse ruído: então só se corta com folga e nunca pelo prefixo lexicográfico.
    const aritmeticaExata = Object.values(pesos).every(Number.isInteger);
    const comCustosDoDia = temCustosDoDia(preferenciasHorario);
    const folga = (/** @type {number} */ x) => aritmeticaExata ? 0 : 1e-9 * (1 + Math.abs(x));

    // Conflitos entre duas turmas de grupos diferentes: `conflitos(turma do grupo mais tarde, turma do grupo mais cedo)` na ordem ORIGINAL (não é simétrico).
    /** @type {Map<string, number>} */
    const cache = new Map();
    /**
     * @param {number} grupoA
     * @param {number} jA
     * @param {number} grupoB
     * @param {number} jB
     * @returns {number}
     */
    function entre(grupoA, jA, grupoB, jB) {
        const [tarde, jTarde, cedo, jCedo] = grupoA > grupoB ? [grupoA, jA, grupoB, jB] : [grupoB, jB, grupoA, jA];
        const chave = `${tarde}.${jTarde}|${cedo}.${jCedo}`;
        let c = cache.get(chave);
        if (c === undefined) { c = conflitos(grupos[tarde].validas[jTarde].opcao.eventos, grupos[cedo].validas[jCedo].opcao.eventos).length; cache.set(chave, c); }
        return c;
    }

    // `acumulado[k][j]`: conflitos da turma j do grupo k com as turmas já escolhidas, em qualquer grupo (só cresce ao descer).
    const acumulado = grupos.map(g => new Array(g.validas.length).fill(0));
    /** @type {number[]} */
    const escolhido = new Array(n).fill(-1);
    /**
     * @param {number} grupo
     * @param {number} j
     * @param {number} sinal
     * @returns {void}
     */
    function propagar(grupo, j, sinal) {
        for (const k of livres) {
            if (k === grupo || escolhido[k] !== -1) continue;
            const v = grupos[k].validas;
            for (let m = 0; m < v.length; m++) acumulado[k][m] += sinal * entre(k, m, grupo, j);
        }
    }

    /** @type {MelhorAchada | null} */
    let melhor = null;
    let nos = 0;
    let interrompida = false;

    /** O prefixo já decidido (grupos antes do primeiro por escolher) é maior, em ordem lexicográfica, que o do melhor? Então nenhuma conclusão o supera no desempate. */
    function prefixoMaiorQueOMelhor() {
        if (!melhor) return false;
        for (let g = 0; g < n; g++) {
            if (!grupos[g].validas.length) continue;
            if (escolhido[g] === -1) return false;
            if (escolhido[g] !== melhor.vetor[g]) return escolhido[g] > melhor.vetor[g];
        }
        return false;
    }

    /**
     * @param {number} totalConflitos
     * @param {number} totalPreferencia
     * @returns {void}
     */
    function folha(totalConflitos, totalPreferencia) {
        // a pontuação pela ordem e pela aritmética da exaustiva
        let pontuacao = 0;
        /** @type {EscolhaDaUC[]} */
        const opcoes = [];
        for (let i = 0; i < n; i++) {
            const g = grupos[i];
            if (!g.validas.length) {
                opcoes.push({ uc: g.nome, codigo: null, indice: -1, semEventos: true, motivos: ['sem eventos no feed'] });
                pontuacao = pontuacao + 1000;
            } else {
                const o = g.validas[escolhido[i]];
                opcoes.push({ uc: g.nome, codigo: o.opcao.codigo, indice: o.indiceOriginal, semEventos: false, motivos: o.motivos });
                pontuacao = pontuacao + o.custoOrdem + o.pontuacaoHorario;
            }
        }
        const conflitosTotais = totalConflitos + 1000 * vazios;
        /** @type {string[] | undefined} */
        let motivosDoHorario;
        if (comCustosDoDia) {
            // P2d-1: os custos do conjunto só se sabem com o horário inteiro, e nunca são negativos: uma combinação que já não ganha sem eles não ganha com eles.
            if (melhor && (conflitosTotais > melhor.conflitos || (conflitosTotais === melhor.conflitos && pontuacao > melhor.pontuacao))) return;
            const escolhidas = livres.map(i => grupos[i].validas[escolhido[i]].opcao.eventos);
            const conjunto = custosDoDia([...inscritas, ...escolhidas.flat()], preferenciasHorario, pesos);
            pontuacao = pontuacao + conjunto.pontuacao;
            if (conjunto.motivos.length) motivosDoHorario = conjunto.motivos;
        }
        const vetor = escolhido.slice();
        const melhorQue = !melhor || conflitosTotais < melhor.conflitos ||
            (conflitosTotais === melhor.conflitos && (pontuacao < melhor.pontuacao ||
                (pontuacao === melhor.pontuacao && vetorMenor(vetor, melhor.vetor))));
        if (melhorQue) melhor = { conflitos: conflitosTotais, preferencia: totalPreferencia + 1000 * vazios, pontuacao, vetor, opcoes, motivosDoHorario };
    }
    /**
     * @param {number[]} a
     * @param {number[]} b
     * @returns {boolean}
     */
    function vetorMenor(a, b) {
        for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] < b[i];
        return false;
    }

    /**
     * @param {number} totalConflitos
     * @param {number} totalPreferencia
     * @param {number} totalPontuacao
     * @returns {void}
     */
    function percorrer(totalConflitos, totalPreferencia, totalPontuacao) {
        if (interrompida) return;
        nos++;
        if (melhor && nos > orcamento) { interrompida = true; return; }
        // limite inferior e escolha do grupo mais apertado entre os que faltam
        let minimoC = 0, minimoP = 0, grupoEscolhido = -1, chaveMinC = -1, chaveContagem = Infinity;
        for (const k of livres) {
            if (escolhido[k] !== -1) continue;
            const v = grupos[k].validas;
            let menor = Infinity, quantos = 0;
            for (let m = 0; m < v.length; m++) {
                const c = v[m].conflitosExistentes + acumulado[k][m];
                if (c < menor) { menor = c; quantos = 1; } else if (c === menor) quantos++;
            }
            minimoC += menor; minimoP += minimoPontuacao[k];
            if (menor > chaveMinC || (menor === chaveMinC && quantos < chaveContagem)) { grupoEscolhido = k; chaveMinC = menor; chaveContagem = quantos; }
        }
        if (melhor) {
            const c = totalConflitos + minimoC, p = totalPontuacao + minimoP;
            if (c > melhor.conflitos) return;
            if (c === melhor.conflitos) {
                if (p > melhor.pontuacao + folga(melhor.pontuacao)) return;
                if (aritmeticaExata && p >= melhor.pontuacao && prefixoMaiorQueOMelhor()) return;
            }
        }
        if (grupoEscolhido === -1) { folha(totalConflitos, totalPreferencia); return; }

        const v = grupos[grupoEscolhido].validas;
        const ordem = v.map((o, m) => ({ m, c: o.conflitosExistentes + acumulado[grupoEscolhido][m], p: o.custoOrdem + o.pontuacaoHorario }))
            .sort((x, y) => x.c - y.c || x.p - y.p || x.m - y.m);
        for (const { m, c } of ordem) {
            escolhido[grupoEscolhido] = m;
            propagar(grupoEscolhido, m, 1);
            percorrer(totalConflitos + c, totalPreferencia + v[m].indiceOriginal, totalPontuacao + v[m].custoOrdem + v[m].pontuacaoHorario);
            propagar(grupoEscolhido, m, -1);
            escolhido[grupoEscolhido] = -1;
            if (interrompida) return;
        }
    }

    percorrer(0, 0, 0);

    /**
     * R565 (D496): há alguma combinação com menos de `teto` conflitos? Só conta conflitos, por isso corta muito mais cedo do que a procura das preferências.
     * `null`: não se chegou a saber dentro do orçamento.
     * @param {number} teto @returns {boolean | null}
     */
    function haComMenosDe(teto) {
        let passos = 0, achou = false;
        acumulado.forEach(a => a.fill(0));
        escolhido.fill(-1);
        const descer = (/** @type {number} */ total) => {
            if (achou || ++passos > orcamento) return;
            let minimo = 0, grupo = -1, maior = -1, contagem = Infinity;
            for (const k of livres) {
                if (escolhido[k] !== -1) continue;
                const custos = grupos[k].validas.map((o, m) => o.conflitosExistentes + acumulado[k][m]);
                const menor = Math.min(...custos), quantos = custos.filter(c => c === menor).length;
                minimo += menor;
                if (menor > maior || (menor === maior && quantos < contagem)) { grupo = k; maior = menor; contagem = quantos; }
            }
            if (total + minimo >= teto) return;
            if (grupo === -1) { achou = true; return; }
            const ordem = grupos[grupo].validas.map((o, m) => ({ m, c: o.conflitosExistentes + acumulado[grupo][m] })).sort((x, y) => x.c - y.c);
            for (const { m, c } of ordem) {
                escolhido[grupo] = m;
                propagar(grupo, m, 1);
                descer(total + c);
                propagar(grupo, m, -1);
                escolhido[grupo] = -1;
                if (achou || passos > orcamento) return;
            }
        };
        descer(1000 * vazios);
        return achou ? true : passos > orcamento ? null : false;
    }
    // `melhor` só é atribuído dentro de `folha`; o TypeScript não vê essa escrita e estreita-o para `null`.
    const encontrado = /** @type {MelhorAchada | null} */ (melhor);
    /** @type {Resultado} */
    const resultado = encontrado
        ? { opcoes: encontrado.opcoes, conflitos: encontrado.conflitos, preferencia: encontrado.preferencia, pontuacao: encontrado.pontuacao, ...(encontrado.motivosDoHorario ? { motivosDoHorario: encontrado.motivosDoHorario } : {}), semConflitos: encontrado.conflitos === 0 }
        : { opcoes: [], conflitos: 0, preferencia: 0, pontuacao: 0, semConflitos: true };
    // Com a procura a meio, os conflitos que ficaram só são os mínimos se nenhuma combinação tiver menos.
    const minimoProvado = !interrompida || resultado.conflitos === 0 || haComMenosDe(resultado.conflitos) === false;
    return { resultado, nos, completa: !interrompida, minimoProvado };
}

/**
 * Procura a combinação com menos conflitos; só depois compara a pontuação de preferências (com poda; mesma saída que `otimizarOpcoesExaustivo`).
 * @param {CursoHorario[]} cursos
 * @param {EventoHorario[]} [inscritas]
 * @param {PreferenciasHorario} [preferenciasHorario]
 * @returns {Resultado}
 */
function otimizarOpcoes(cursos, inscritas = [], preferenciasHorario = {}) {
    return otimizarComEstatistica(cursos, inscritas, preferenciasHorario).resultado;
}

module.exports = { otimizarOpcoes, otimizarOpcoesExaustivo, otimizarComEstatistica };
