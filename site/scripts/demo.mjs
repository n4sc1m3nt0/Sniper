// R509 (D417): os seis ecrãs da demonstração do Início, gravados dos componentes reais da CLI, não desenhados à mão. O iA corre com um
// lançador falso que escreve as linhas que o núcleo escreveria (como nos testes da CLI): nada entra no site da universidade. Os ecrãs
// do estado vêm dos estados fixos do modelo (`dados-demo.js`). Corre-se à mão (`npm run demo`) quando um ecrã muda; os SVG ficam no
// repositório, em `public/demo/`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { svg, COLUNAS, LINHAS, requerer, daCli } from './terminal-svg.mjs';

process.env.FORCE_COLOR = '3';
const { createElement: h } = requerer('react');
const { render } = await import(requerer.resolve('ink-testing-library'));
const { App } = await import(daCli('src/app.js'));
const { EcraBoasVindas } = await import(daCli('src/ecra-arranque.js'));
const { FluxoAutopiloto } = await import(daCli('src/ecra-autopiloto.js'));

process.stdout.columns = COLUNAS;
process.stdout.rows = LINHAS;
const esperar = (ms = 80) => new Promise(r => setTimeout(r, ms));
const ENTER = '\r', DIREITA = '\u001B[C';
const tamanho = { colunas: COLUNAS, linhas: LINHAS };

const UCS = ['Álgebra Linear', 'Programação II', 'Bases de Dados', 'Redes de Computadores', 'Sistemas Operativos'];
const LISTA = [...UCS.map((nome, i) => `UC 0100${1101 + i} ${nome}`), `UCs: ${UCS.length}`];
const PROPOSTA = [
    'PROPOSTA',
    'Álgebra Linear TP: TP2  (ter 9h; vagas 12)  sem aulas à sexta',
    'Programação II T: T1  (qua 11h; vagas 40)  almoço livre',
    'Bases de Dados PL: PL3  (seg 10h; vagas 15)  sem buracos',
    'Redes de Computadores TP: TP1  (qui 9h; vagas 6)  sem aulas à sexta',
    'Sistemas Operativos T: T2  (ter 11h; vagas 35)  menos aulas seguidas',
    'Hora H: 2027-02-03 16:46',
    'Proposta escrita em config.proposto.json. O config.json não foi alterado.',
    ...UCS.map(nome => `DIFF + ${nome}`)
];

const ecras = [];
const guardar = (nome, quadro, rotulo) => ecras.push({ nome, quadro, rotulo });

// 1. As boas-vindas, na primeira página.
{
    const r = render(h(EcraBoasVindas, { modo: 'simulacao', hora: '09:41', pagina: 0, ...tamanho }));
    await esperar();
    guardar('1-boas-vindas', r.lastFrame(), 'As boas-vindas do sniper no terminal');
    r.unmount();
}

// 2 a 4. O iA: lê as UCs da conta, pergunta como queres o horário e propõe as turmas, à espera do «sim». As turmas são as do
// resultado (ecrã 6), dos estados fixos do modelo.
{
    let pedido = null;
    const lancar = p => { pedido = p; return { cancelar() {}, pid: 1 }; };
    const r = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '09:41', ...tamanho, lancar, aoTerminar() {}, aoEscolher() {}, semMovimento: true }));
    const premir = async t => { r.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    await esperar();
    await escrever('sim'); await premir(ENTER);
    for (const l of LISTA) pedido.aoLinha(l);
    pedido.aoFim({ codigo: 0, sinal: null });
    await esperar();
    guardar('2-ucs', r.lastFrame(), 'O iA leu as UCs da tua conta e vem com todas marcadas');
    await premir(ENTER); // as UCs vêm todas marcadas
    for (let i = 0; i < 4; i++) await premir(DIREITA);
    await premir(' '); // sem aulas à sexta
    guardar('3-preferencias', r.lastFrame(), 'O iA pergunta como queres o horário');
    await premir(ENTER); // propõe
    for (const l of PROPOSTA) pedido.aoLinha(l);
    pedido.aoFim({ codigo: 0, sinal: null });
    await esperar();
    await escrever('sim');
    guardar('4-proposta', r.lastFrame(), 'A proposta do iA, à espera do teu sim');
    r.unmount();
}

// 5 e 6. O ecrã de estado em gravação real: pronto para a hora H e, depois, o resultado (estados fixos do modelo).
// R512: com o lançador do iA, como na instalação de quem usa (o rodapé mostra «i iA»; nunca se carrega no i, por isso nada corre),
// e sem a versão no rodapé, para os ecrãs não envelhecerem a cada release.
{
    const r = render(h(App, { semMovimento: true, lancarAutopiloto: () => {} }));
    await esperar(800);
    for (let i = 0; i < 4; i++) { r.stdin.write(DIREITA); await esperar(); }
    guardar('5-pronto', r.lastFrame(), 'O ecrã de estado, pronto para a hora H');
    r.stdin.write(DIREITA); await esperar();
    guardar('6-resultado', r.lastFrame(), 'O ecrã de estado com o resultado da hora H');
    r.unmount();
}

const pasta = fileURLToPath(new URL('../public/demo/', import.meta.url));
mkdirSync(pasta, { recursive: true });
for (const e of ecras) writeFileSync(`${pasta}${e.nome}.svg`, svg(e.quadro, e.rotulo));
if (process.env.DEMO_TEXTO) for (const e of ecras) console.log(`\n=== ${e.nome}\n${e.quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '')}`);
console.log(`escritos ${ecras.length} ecrãs em ${pasta}`);
process.exit(0);
