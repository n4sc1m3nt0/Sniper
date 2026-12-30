// R509 (D417), R571 (D505): os ecrãs do Início (os seis da demonstração e os da hora H, na abertura), tirados da mesma viagem da demonstração (`src/demonstracao`), que são os da CLI, célula a célula. Um teste
// (`cli/test/r571-site-igual-a-cli.test.js`) volta a desenhá-los e compara-os com os SVG gravados: um ecrã que mude na CLI sem `npm run demo` fica vermelho.
import * as motor from '../src/demonstracao/motor.mjs';
import { primeiraImagem, quadroDe } from '../src/demonstracao/ecras.mjs';
import { readFileSync } from 'node:fs';
import { svg, COLUNAS, LINHAS } from './terminal-svg.mjs';

const letra = [['regular', 400], ['bold', 700]].map(([nome, peso]) => `@font-face{font-family:'JetBrains Mono Terminal';font-weight:${peso};src:url(data:font/ttf;base64,${readFileSync(new URL(`../src/fontes/terminal-${nome}.ttf`, import.meta.url)).toString('base64')})}`).join('');

const teclar = (e, ...teclas) => { for (const t of teclas) { e = motor.tecla(e, t); while (e.fase !== 'estado' && motor.espera(e) !== null) e = motor.passar(e); } return e; };

export function ecrasDoInicio() {
    const ucs = teclar(motor.irPara('ia'), 'sim', 'Enter'), preferencias = teclar(ucs, 'Enter', 'direita', 'direita', 'direita', 'direita', 'espaco'), proposta = teclar(preferencias, 'Enter', 'sim');
    const dia = { ...proposta, fase: 'estado', texto: '', real: true, instante: 0 }, pronto = { ...dia, instante: 1 }; // com a sessão e os horários já conferidos a 60 minutos
    const g = motor.guiao(dia), em = i => ({ ...dia, instante: i }), prontas = n => g.findIndex(f => Object.keys(f.feitas).length === n), esgotada = g.findIndex(f => Object.keys(f.esgotadas).length), planoB = g.findIndex((f, i) => i > esgotada && f.emCurso?.turma && f.emCurso.uc === g[esgotada].emCurso.uc);
    return [
        ['1-boas-vindas', motor.inicio(), 'As boas-vindas do sniper no terminal'],
        ['2-ucs', ucs, 'O iA leu as UCs da tua conta e vem com todas marcadas'],
        ['3-preferencias', preferencias, 'O iA pergunta como queres o horário'],
        ['4-proposta', proposta, 'A proposta do iA, à espera do teu sim'],
        ['5-pronto', pronto, 'O ecrã de estado, pronto para a hora H'],
        ['6-resultado', em(g.length - 1), 'O ecrã de estado com o resultado da hora H'],
        ['h1-sessao-aberta', em(3), 'Dois minutos antes da hora H, com a sessão aberta'],
        ['h2-um-segundo', em(6), 'Um segundo antes da hora H'],
        ['h3-abertura', em(7), 'As inscrições abriram'],
        ['h4-duas', em(prontas(2)), 'Duas UCs confirmadas'],
        ['h5-esgotada', em(esgotada), 'Uma turma esgotou'],
        ['h6-plano-b', em(planoB), 'O plano B entra']
    ].map(([nome, e, rotulo]) => { const quadro = quadroDe(e, { colunas: COLUNAS, linhas: LINHAS }, primeiraImagem(e)); return { nome, quadro, svg: svg(quadro, rotulo, { letra }) }; });
}
