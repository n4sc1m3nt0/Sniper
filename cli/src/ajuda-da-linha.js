// C5.5e (AC-U7, R379): o texto de `--help`. As teclas vêm da mesma lista da ajuda do ecrã (`TECLAS`, `ecra-ajuda.js`), por isso não há duas.
// Texto simples, sem cor: sai no stdout, em qualquer terminal, com o código 0.
import { TECLAS } from './ecra-ajuda.js';
import { comandoParaAbrir } from './como-abrir.js';

const OPCOES = [
    ['--estado <ficheiro>', 'o estado.json a ler (por omissão o da pasta)'],
    ['--registo <ficheiro>', 'o registo do agendador a ler (por omissão agendador.log)'],
    ['--modo simulacao|gravacao', 'só com --demo: o modo dos estados de exemplo'],
    ['--cores 24|256|16|0', 'afirma a profundidade de cor do terminal (o ecrã desenha-se em qualquer uma; 24 é o aspeto principal)'],
    ['--arranque', 'mostra o ecrã de arranque e as boas-vindas'],
    ['--demo', 'estados de exemplo em vez dos dados reais (← → mudam de estado)'],
    ['--screensaver', 'abre com as cores e as luzes do sniper no ecrã inteiro; qualquer tecla leva ao sniper'],
    ['--texto', 'escreve o resumo em texto simples e sai, sem desenhar o ecrã'],
    ['--no-motion', 'sem spinner nem brilho (também com SNIPER_NO_MOTION=1 ou, no macOS, com «Reduzir movimento» ligado nas Definições)'],
    ['-h, --help', 'mostra esta ajuda'],
    ['-v, --version', 'mostra a versão']
];

const coluna = (linhas, largura) => linhas.map(([a, b]) => `  ${a.padEnd(largura)}  ${b}`);

/** O texto completo de `--help`, sem escapes de cor. @param {string} [plataforma] */
export function textoDeAjudaDaLinha(plataforma) {
    const abrir = comandoParaAbrir(plataforma);
    const teclas = Object.entries(TECLAS);
    return [
        'sniper: a CLI que acompanha as inscrições em turmas à hora H.',
        '',
        `Uso: ${abrir === 'sniper' ? 'sniper' : `${abrir} --`} [opções]`,
        `     ${abrir === 'sniper' ? 'sniper atualizar' : 'npm run atualizar'}   instala a versão mais recente ao lado desta e passa-lhe a tua configuração`,
        `     ${abrir === 'sniper' ? 'sniper ensaio' : 'npm run ensaio-caos -- --meu'}   ensaia o dia D com as tuas UCs no mock, com falhas de rede, sem tocar no site real`,
        `     ${abrir === 'sniper' ? 'sniper entrar' : 'npm run entrar'}   (beta testers) liga este computador à tua conta, com um código que confirmas no site`,
        `     ${abrir === 'sniper' ? 'sniper enviar-diagnostico' : 'npm run enviar-diagnostico'}   (beta testers) mostra os teus registos sem dados pessoais e, se disseres sim, envia-os ao dono`,
        '',
        'Ao abrir, o sniper atualiza-se sozinho quando há uma versão nova (nunca perto da hora H). SNIPER_SEM_ATUALIZAR_SOZINHO=1 deixa só o aviso; SNIPER_SEM_VERIFICAR_VERSAO=1 nem pergunta ao site.',
        '',
        'Opções:',
        ...coluna(OPCOES, Math.max(...OPCOES.map(([a]) => a.length))),
        '',
        'Teclas no ecrã:',
        ...coluna(teclas, Math.max(...teclas.map(([t]) => t.length))),
        '',
        'Em 256 cores, 16 cores ou sem cor (NO_COLOR) o ecrã desenha-se na mesma; só num terminal dumb, fora de um terminal ou com --texto, escreve o resumo em texto simples e sai com 0.'
    ].join('\n');
}
