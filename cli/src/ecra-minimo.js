// R575 (D509): o ecrã principal numa janela onde não cabe um painel com a borda. O essencial em linhas simples, todas a começar na mesma coluna: a contagem, a situação, o modo,
// as cadeiras e o horário. Cada linha escreve-se inteira, na versão mais completa que couber, ou não se escreve.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { COR_DO_ESTADO, pintar, raizDoEcra } from './pecas.js';
import { contagemDaHoraH, semanaDoEstado, turmasDe } from './dados-dos-paineis.js';
import { caber, comprimento, linha, t } from './escrita.js';
import { horarioQueCabe } from './grelha.js';

const COR_DO_SELO = { sucesso: T.sucesso, aviso: T.aviso, vermelho: T.vermelho };

/** @param {{ estado: any, colunas: number, linhas: number }} p */
export function EcraMinimo({ estado, colunas, linhas }) {
    const recuo = colunas >= 20 ? 1 : 0, largura = colunas - 2 * recuo, cabe = (...textos) => textos.find(x => x && comprimento(x) <= largura) ?? '';
    const { valor, rotulo, sub } = contagemDaHoraH(estado), real = estado.modo === 'gravacao', corDoSelo = COR_DO_SELO[estado.selo.tom] ?? T.marca;
    const contagem = cabe(`${valor}  ${rotulo}`, valor, rotulo), situacao = cabe(estado.titulo, estado.selo.texto), modo = estado.screensaver ? cabe('SCREENSAVER') : estado.demonstracao ? cabe('DEMONSTRAÇÃO', 'DEMO') : cabe(real ? '◉ GRAVAÇÃO REAL' : '● SIMULAÇÃO', real ? 'REAL' : 'SIMULAÇÃO', real ? '◉' : '●'), quando = cabe(sub[0]), sair = cabe('Ctrl+C  sair', 'Ctrl+C');
    const topo = [contagem ? linha('conta', t(contagem.slice(0, valor.length), T.texto, { bold: true }), t(contagem.slice(valor.length), T.secundario)) : null, modo ? linha('modo', t(modo, estado.demonstracao ? T.aviso : real ? T.vermelho : T.dados, { bold: real || Boolean(estado.demonstracao) })) : null,
        situacao ? linha('sit', t(situacao, corDoSelo, { bold: true })) : null, quando && quando !== contagem ? linha('quando', t(quando, T.secundario)) : null].filter(Boolean);
    const siglas = estado.alvos.map(a => a.cadeira?.sigla ?? ''), daSigla = Math.max(0, ...siglas.map(comprimento)), daTurma = Math.max(0, ...estado.alvos.map(a => comprimento(turmasDe(a.cadeira)))), doEstado = Math.max(0, ...estado.alvos.map(a => comprimento(a.etapa ?? a.estado)));
    const comTurma = daTurma > 0 && 2 + daSigla + 2 + daTurma <= largura, comEstado = 2 + daSigla + 2 + (comTurma ? daTurma + 2 : 0) + doEstado <= largura;
    const cadeiras = daSigla && 2 + daSigla <= largura ? estado.alvos.map((a, k) => linha(`c${k}`, t(`${a.simbolo} `, COR_DO_ESTADO[a.estado]), t(caber(siglas[k], daSigla), T.texto, { bold: true }), comTurma ? t(`  ${caber(turmasDe(a.cadeira), daTurma)}`) : '', comEstado ? t(`  ${a.etapa ?? a.estado}`, COR_DO_ESTADO[a.estado]) : '')) : [];
    const { aulas = [], alternam = [] } = estado.painel?.semana ?? {}, ar = chave => linha(chave, ' ');
    let livre = linhas - Math.min(topo.length, linhas);
    const comSaida = Boolean(sair) && livre >= 2;
    if (comSaida) livre -= 2;
    const comCadeiras = cadeiras.length > 0 && livre >= cadeiras.length + 1;
    if (comCadeiras) livre -= cadeiras.length + 1;
    const semana = aulas.length && largura >= 24 && livre >= aulas.length + 2 ? horarioQueCabe(aulas, largura, livre - 1, alternam, semanaDoEstado(estado).marcas).linhas : [];
    return h(Box, { ...raizDoEcra({ colunas, linhas }), paddingX: recuo, overflow: 'hidden' },
        ...topo.slice(0, linhas), ...(comCadeiras ? [ar('ar1'), ...cadeiras] : []), ...(semana.length ? [ar('ar2'), ...pintar(semana, 's', 0)] : []), ...(comSaida ? [ar('ar3'), linha('sair', t(sair, T.secundario))] : []));
}
