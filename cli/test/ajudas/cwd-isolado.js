// C5.2b (R258): cada ficheiro de teste da CLI corre numa pasta vazia e temporária (`--import` no `npm test`). Os leitores da CLI
// abrem `.env`, `agendador.log` e `config.proposto.json` pela pasta atual; sem isto, um teste que não injete o seu leitor leria
// os ficheiros verdadeiros do dono (o `.env` com a palavra-passe e o `DRY_RUN`) e passaria ou falharia conforme a máquina.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pasta = mkdtempSync(join(tmpdir(), 'sniper-cli-teste-'));
process.chdir(pasta);
process.on('exit', () => { try { process.chdir(tmpdir()); rmSync(pasta, { recursive: true, force: true }); } catch { /* a pasta temporária já não existe */ } });
