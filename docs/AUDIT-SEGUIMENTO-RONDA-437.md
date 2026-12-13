# Auditoria de seguimento ao Sniper (C5.6, ronda 437, versão 2.0.437)

Data: 2026-12-13. Âmbito: o que a auditoria da ronda 369 (`docs/AUDIT-NUCLEO-RONDA-369.md`, secção 2) deixou por ler ou por correr. São `ciclos`, `cicloDeInscricao`, `otimizador`, `leitorIcs` e `anonimizar` lidos linha a linha, os 11 ecrãs Ink da CLI (`cli/src/ecra-*.js`, 1827 linhas) e o `ensaio-caos`. Também passei de novo pelos caminhos que escrevem dados pessoais (o achado M2 da ronda 369). Não se tocou no site real nem na conta: tudo correu contra o mock, com `DRY_RUN=true`.

## 1. Resumo

Não encontrei nenhum defeito que faça gravar a mais ou a menos na conta, nem nenhum que deixe gravar sem o «sim» escrito. Os cinco módulos do núcleo estão corretos no que li. A fase de armar da CLI só chega a `DRY_RUN=false` pelo caminho previsto.

Há um achado médio, o S1: o `capturar` escreve as páginas inteiras (nome, número de aluno, horário) com a máscara do sistema. É o mesmo problema do M2 da ronda 369; a correção dessa ronda passou ao lado deste ficheiro. Há ainda um achado baixo de documentação.

| Severidade | Quantidade |
| --- | --- |
| Alta | 0 |
| Média | 1 |
| Baixa | 1 |
| Só nota | 2 |

## 2. O que foi feito e medido

| Verificação | Resultado |
| --- | --- |
| `npm run ensaio-caos` (mock, `DRY_RUN=true`, 30 % de 503, seed 20261123) | passa: 15 falhas 503 injetadas, 4 de 4 UCs recuperadas, tudo simulado |
| Testes da CLI (`npm --prefix cli test`) | 1396 de 1396 passam (secção 7) |
| `npm run check` na ronda 436 | raiz 1238 de 1238, mock 36 de 36 |
| Leitura linha a linha de `ciclos`, `cicloDeInscricao`, `otimizador`, `leitorIcs`, `anonimizar` | sem defeitos (secção 3) |
| Leitura dos 11 ecrãs da CLI, com foco no que escreve, arma ou corre processos | sem defeitos (secção 3) |
| Procura de `writeFileSync`, `mkdirSync` e `screenshot({ path })` em `src/` | um caminho sem modo privado (S1) |

Não foi feito: nenhum ensaio contra o site real; nada em macOS nem em Windows; nada com o Terminal.app nem com leitores de ecrã (são do dono). Os ecrãs da CLI li-os à procura de riscos (escrita, armar, processos), não revi o aspeto nem a acessibilidade.

## 3. Pontos fortes (verificados no código)

1. `cicloDeInscricao`: a fase «gravada» vai para o disco antes do clique. Uma exceção depois do clique deixa-a como «gravada». No arranque seguinte, `reconciliarIncerta` (`inscrever.js`) passa-a a «incerta» e confirma na lista antes de voltar a gravar (regra 4).
2. `otimizador`: a poda, o desempate e o orçamento de combinações estão corretos. As horas usam a convenção da `horarios.minutos()`, que guarda a hora de parede como UTC, e os `getUTC*` leem essa mesma hora; é coerente de ponta a ponta.
3. `leitorIcs`: recusa o que não sabe expandir (regras de repetição que não conhece, `COUNT` acima do limite) em vez de adivinhar. A mudança de hora resolve-se com o `Intl` para Lisboa, e o ciclo diário tem teto.
4. `anonimizar` falha fechado. Um campo do feed preenchido que nunca se viu preenchido, ou um resíduo do nome, do número, de um email ou de um número de 10 dígitos, faz recusar antes de escrever o que quer que seja. Também recusa se o `--nome` ou o `--numero` não baterem com o cabeçalho das páginas. Nenhum dos valores se imprime.
5. CLI: a fase de armar (`armarPorPedir`) só abre no ecrã «feito», com o config escrito, a simulação escrita no `.env`, a automação resolvida e a hora H e a conta à vista. Só o texto exato `sim` chama `armarGravacao`; qualquer outra resposta fecha o pedido em simulação, e o campo vazio não conta. `armarGravacao` não recebe nenhum valor: o `sim: true` está fixo em `entrada.js`. A paleta de comandos só lista e mostra, nunca executa.
6. `ensaio-caos`: o mock ouve em `127.0.0.1`. O ensaio corre numa pasta temporária que apaga no fim, força `DRY_RUN=true` no processo do bot e falha se a seed não injetar nenhuma falha.

## 4. Achados

### Média

**S1. `capturar` escreve dados pessoais com a máscara do sistema (normalmente 644 e pastas 755).**

Ficheiros em causa (`src/capturar.js`):

| Linhas | O que escreve | Como |
| --- | --- | --- |
| 90–91 | a pasta `capturas/<carimbo>` e o `LEIA-ME.txt` | `mkdirSync` sem modo |
| 113–114 | a página da lista (HTML e PNG) | `writeFileSync` e `page.screenshot({ path })` |
| 135–140 | a página de cada UC, o PNG e o feed | os mesmos |
| 155 | o `MANIFESTO.json` | `writeFileSync` |

Cada uma destas páginas traz o nome e o número de aluno no cabeçalho (é daí que o `anonimizar` os lê).

O M2 da ronda 369 pediu um só ajudante de escrita privada, que existe (`escritaPrivada.js`) e é usado por `nucleo`, `evidencia`, registos e sessão, mas o `capturar` ficou de fora. Numa máquina com mais de um utilizador, outro utilizador lê as capturas.

Correção: `garantirPastaPrivada` na pasta base e na da captura, e `escreverPrivado` em todos os ficheiros, incluindo os PNG (`page.screenshot()` sem `path` devolve os bytes). O teste e2e do `capturar` contra o mock deve passar a verificar os modos: pastas a 0700 e ficheiros a 0600.

### Baixa

**S2. O README pede «Node.js 18 ou superior», mas o `package.json` exige `>=22`.**

`README.md:18` contra `engines.node` em `package.json`. A CLI também diz Node 22 (`README.md:99`). Quem seguir o README com o Node 18 ou o 20 falha no `npm ci` ou mais tarde.

Correção: «Node.js 22 ou superior».

### Só nota (sem ação)

**N1.** `evidencia.js` grava o PNG com `page.screenshot({ path })` e só depois faz `chmod 0600`, por isso o ficheiro existe uns milissegundos a 644. A pasta já é 0700, e ninguém além do dono a atravessa; não há exposição.

**N2.** `anonimizar` escreve em `test/fixtures/real/` com a máscara do sistema. É de propósito: o que lá fica já está anonimizado e entra no git.

## 5. Ordem de correção sugerida

1. S1, numa ronda própria (R438): teste primeiro (modos no e2e do `capturar`), depois a correção, e um mutante que volte a pôr o `writeFileSync` simples.
2. S2, numa ronda própria (R439), só documentação.

## 6. Decisões em aberto para o dono

Nenhuma. S1 e S2 corrigem incoerências com regras que já existem (o M2 da ronda 369 e o `engines`); não mudam regras.

## 7. Testes da CLI

`npm --prefix cli test` (com `npm ci --ignore-scripts` antes, em `cli/`): 1396 de 1396 passam (104 s), 0 falhas, 0 saltados. Na ronda 369 eram 1261.
