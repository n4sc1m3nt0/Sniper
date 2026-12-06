# Auditoria da navegação e dos controlos da CLI (R306, U11, D267)

Só leitura: nada de código nem de testes mudou. Compara o que cada ecrã faz com as teclas (`cli/src/app.js` `acaoDaTecla`, os `useInput` de `cli/src/ecra-*.js`, o quadro `cli/src/mapa-ecras.js`) com um modelo coerente. **Não corri a CLI num terminal**: tudo o que vem a seguir é leitura do código; o que depende de como se sente no Terminal.app fica para os casos do dono (último ponto).

## 1. O modelo coerente (proposta)

1. **Esc volta um nível**, sempre; na raiz (o Estado) sai. Quando há trabalho por gravar ou um processo a correr, pergunta ou pára-o, e diz que o faz.
2. **`q` sai** em todo o ecrã que não tem campo de texto; onde há campo escreve-se `q` e sai-se com `Ctrl+C` (já é a regra da D184).
3. **↑↓ movem** em qualquer lista (sem dar a volta nas pontas); **Enter confirma ou abre**; **Espaço marca**. Uma tecla com o mesmo gesto em todos os ecrãs.
4. **O rodapé diz sempre o que a tecla faz agora**, com as mesmas palavras para a mesma ação, e nunca promete uma tecla que não faz nada.
5. Uma tecla que não faz nada **diz porquê** (nota de uma linha) em vez de ficar muda.

## 2. O que já cumpre o modelo

- ↑↓ nunca dão a volta (`Math.max`/`Math.min`) nas listas das turmas, do assistente, das configurações, da paleta e do estado: igual em todas.
- Os ecrãs com campo do «sim» (ensaio, assistente, configurar, automação, credenciais) tratam `q` como texto e o rodapé diz `Ctrl+C sair` (`ecra-ensaio.js:94`, `ecra-configurar.js:83`, `ecra-automacao.js:139`).
- Nas turmas, `q` e Esc perguntam antes de perder respostas por gravar (U4b); o Esc nunca interrompe a escrita do `config.json` (`ecra-assistente.js:212`) nem a meio da automação (`ecra-automacao.js:122`).
- Cada ecrã novo tem de estar em `mapa-ecras.js`, e o teste compara-o com o código e com `docs/DESIGN-CLI.md`.

## 3. Achados (por gravidade; cada um com a linha onde se vê)

| # | Achado | Onde | Modelo |
|---|--------|------|--------|
| A1 | **`s` quer dizer duas coisas no mesmo ecrã das turmas:** «salta» o grupo (rodapé, `reduzirTurmas`) e, depois de `q` ou Esc com respostas por gravar, «sai sem gravar». Quem carrega em Esc e depois em `s` por hábito de «salta» sai e perde as respostas. | `ecra-escolher-turmas.js:149`, `:243-247` | 4 |
| A2 | **O assistente, sem campo de texto, não sai com `q`** (fases `escolher`, `proposta`, `fim`): o rodapé só diz `Esc volta · Ctrl+C sair`, enquanto nas turmas e nas configurações `q` sai. O mesmo vale para o ensaio e o configurar depois de acabarem. A regra «onde não há campo, `q` sai» só se cumpre nuns ecrãs. | `ecra-assistente.js:135-140`, `app.js:211-212` | 2 |
| A3 | **Esc na raiz fecha a app sem perguntar**, e nas boas-vindas também; no arranque volta às boas-vindas. Três comportamentos do mesmo Esc em ecrãs vizinhos (a raiz é o único sítio onde «voltar» não existe, por isso é o mais defensável). | `mapa-ecras.js` (Estado, Boas-vindas, Arranque), `app.js:217,222` | 1 |
| A4 | **Enter numa linha das Configurações que só mostra** (modo, hora H) **não faz nada nem diz nada**; o rodapé diz `Enter abre` para todas as linhas. | `ecra-configuracoes.js:68,82` | 4, 5 |
| A5 | **A mesma ação com palavras diferentes:** Esc «volta» (ensaio, assistente, configurar, automação, configurações), «cancela» (credenciais, a pedir o utilizador ou a palavra-passe), «mantém» (credenciais, a confirmar), «fecha» (ajuda, paleta). Quem lê o rodapé não sabe se «cancela» guarda ou não. | `ecra-credenciais.js:32-34`, `ecra-ajuda.js:43`, `ecra-paleta.js:62` | 1, 4 |
| A6 | **`a` é «todas» no assistente e «automação» no estado; `c` é «configurações» no estado e «credenciais» no arranque.** Não colidem (ecrãs diferentes), mas quem lê as teclas do estado e depois abre o assistente tem de reaprender. Sem mudança obrigatória; só convém não juntar mais sentidos. | `ecra-assistente.js:229`, `app.js:230,233` | 3 |
| A7 | **Nenhuma lista tem PageUp, PageDown, Home ou End** (não há uma só referência no código). Com muitas UCs (assistente) ou turmas (oferta de um grupo) só se anda de uma em uma. | `ecra-assistente.js:226-227`, `ecra-escolher-turmas.js:208-209` | 3 |
| A8 | **`←→` mudam de sítio em três sentidos:** entre grupos nas turmas; entre estados de demonstração no estado (sem efeito com dados reais, `app.js:240`); cursor de texto nos campos e na paleta. | `app.js:240-241`, `ecra-escolher-turmas.js:200-203` | 3 |

## 4. Fatias propostas (uma por ronda, testes primeiro, cada uma com o seu gate no Terminal.app)

- **U11a (A1, A5):** os rodapés e as perguntas passam a dizer a ação certa; na pergunta das turmas a tecla de sair deixa de ser `s` (sugestão: `Enter` sai, qualquer outra tecla fica) e o rodapé diz-o. Um teste que compara as palavras de Esc/`q` de todos os rodapés com o modelo.
- **U11b (A2, A4):** `q` sai onde não há campo de texto (assistente e ensaio depois de acabarem), com o rodapé a dizê-lo; Enter numa linha só de leitura mostra «só para ver». **Feito: U11b-1 (A2) na R308, U11b-2 (A4) na R309; A5 (vocabulário do Esc) na R310, D304.**
- **U11c (A7):** PageUp, PageDown, Home e End nas listas longas, se o dono as quiser (só com muitas UCs ou turmas).
- **A3, A6 e A8: sem mudança**, a menos que o dono dê um caso; ficam registados.

## 5. O que falta (do dono)

A D267 pedia **casos do dono** («carrego X em Y e esperava Z»). Nenhum foi dado até hoje, por isso esta auditoria parte só da leitura do código. Antes da U11a, quaisquer casos que tenhas mudam a ordem acima (um caso real pesa mais do que um achado lido). **Gate (do dono):** passar os rodapés e as teclas acima no Terminal.app e dizer quais dos achados incomodam na prática.
