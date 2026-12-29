// R509 (D417), R571 (D505): grava em `public/demo/` os seis ecrãs do Início (`ecras-do-inicio.mjs`). Corre-se à mão (`npm run demo`) quando um ecrã da CLI muda.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.env.FORCE_COLOR = '3';
const { ecrasDoInicio } = await import('./ecras-do-inicio.mjs');
const pasta = fileURLToPath(new URL('../public/demo/', import.meta.url));
mkdirSync(pasta, { recursive: true });
const ecras = ecrasDoInicio();
for (const e of ecras) writeFileSync(`${pasta}${e.nome}.svg`, e.svg);
if (process.env.DEMO_TEXTO) for (const e of ecras) console.log(`\n=== ${e.nome}\n${e.quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '')}`);
console.log(`escritos ${ecras.length} ecrãs em ${pasta}`);
