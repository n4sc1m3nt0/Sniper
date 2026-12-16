# Critério de «beta estável»

Beta F4 (decisão 25 de `docs/AUDIT-CLI-UX-RONDA-440.md`, secção 6). Diz quando a beta está pronta e se pode passar ao site (C6.3, R5a).

**Verificar:** `node scripts/beta-estavel.js`. Corre o que se pode correr (com `DRY_RUN=true`, só o mock: nunca o site real, nunca grava), diz «cumpre» ou «FALTA» por critério e lista o que é do dono; sai com 1 quando falta algum critério verificável. Demora alguns minutos (corre o check e a suite da `cli/`).

## Os critérios

| # | Critério | Como se verifica |
| --- | --- | --- |
| 1 | As decisões aceites estão feitas. | O cartão C7 do `ROADMAP.md` dá as fases A a F por feitas («(fase X feita)»). |
| 2 | `npm run check` e os testes da `cli/` passam. | `npm run check`, `npm --prefix cli test` e `node scripts/cobertura.js --cli`. |
| 3 | O `ensaio-caos`, o ensaio de mudanças (decisão 8) e o universo sintético (decisão 15) passam. | `npm run ensaio-caos`; o ensaio de mudanças (`test/beta-c1-ensaio-de-mudancas.test.js`) e o universo sintético (`test/beta-d5-ia-contra-o-mock.test.js`, `test/beta-d7-*.test.js`) correm no check. |
| 4 | `medir-abertura` está registado antes e depois. | `docs/MEDIR-ABERTURA.md` tem a linha «Antes» e a linha «Depois» (esta com `npm run medir-abertura`). |
| 5 | `docs/GARANTIAS.md` não tem promessas sem teste. | `test/beta-f3-garantias.test.js`, no check (e `node scripts/garantias.js`). |
| 6 | O percurso de um aluno novo, numa pasta vazia, corre sem editar nenhum ficheiro à mão, e é um teste automático. | `test/beta-f4-aluno-novo.test.js`, no check. |

**O percurso do critério 6**, numa pasta temporária vazia: as credenciais pela mesma função que o ecrã das credenciais da CLI usa (a partir do `.env.example`); o iA contra o mock com os três passos que a CLI lança (a lista, a proposta com o passo das preferências, o «sim» com a hora H), que escreve o `config.json`; o ecrã «Dia D» fora do macOS, que manda correr `npm run inscrever-agora`; e esse comando, em simulação, até todas as UCs ficarem prontas a gravar. O teste confere também que a raiz do projeto fica igual. **Fica de fora:** o `npm ci` (a instalação, coberta pela fase A) e o desenho dos ecrãs (os testes de `cli/test`).

## Do dono (fora do alcance do agente)

- **G-24:** a CLI no Terminal.app, num Mac. **Fechado pelo dono a 2026-12-16 (R498)**, com a v2.1.0-beta.497 instalada pelo `curl`.
- **G-29:** os modos dos ficheiros privados, num Mac.
- **O nome da versão da beta:** decidido pelo dono na R479 (D400): `2.1.0-beta.N`, com N a ronda.

O script lista-os sempre como «do dono» e nunca os dá por cumpridos.

## Estado

| Ronda | Resultado de `node scripts/beta-estavel.js` |
| --- | --- |
| R470 | os seis critérios verificáveis cumprem-se (ver o CHANGELOG da R470); faltam os três do dono. |

Nada disto foi corrido no CI, num Mac, no Windows, num terminal real ou contra o site real.
