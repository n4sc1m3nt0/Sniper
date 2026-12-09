# Auditoria à CLI e à UX do Sniper (ronda 369)

Data: 2026-12-09. Complementa a auditoria geral (`Auditoria-Sniper-ronda369.md`). Âmbito: `cli/` (Ink 8, React 19, 4829 linhas em 50 módulos) e a experiência de quem a usa.

## 1. Método

- **Código:** li `principal.js`, `entrada.js`, `aspeto.js`, `tema.js`, `raiz-do-projeto.js`, `campo-texto.js`, `fonte-do-rato.js`, `escrever-env.js`, `escrita-duravel.js`, `ao-vivo.js`, `proposta.js` e partes de `app.js` e `dados-reais.js`. Não li por inteiro os ecrãs `ecra-*.js`.
- **Execução real:** corri a CLI num terminal simulado (tmux e pty, 100×30, 80×24, 120×40, 70×20, `xterm-256color`), numa **cópia isolada** do projeto, com credenciais fictícias e uma proposta de turmas inventada. Nada foi lido do teu `.env` nem tocado no site.
- **Medido:** contraste das cores do tema, bytes e CPU em repouso, restauro do terminal com cinco sinais, modos sem terminal.
- **Testes existentes:** 1261 de 1261 da CLI passam.
- **Já corrigido desde as auditorias de 188 e 256** (confirmei por execução): colar texto (limpeza de mudanças de linha e aviso «✓ colado»), `Ctrl+U`, `Ctrl+W` e setas nos campos, `q` que escreve nos campos em vez de sair, `q`/`Esc` coerentes, modo mostrado como pior caso entre registo, `.env` e ambiente, raiz do projeto fixada, `fsync` nas escritas.

**Não foi feito:** nenhuma prova em Terminal.app, macOS, Windows ou iTerm; rato real (só enviei sequências SGR); leitor de ecrã; os fluxos que entram no site real (autopiloto, ensaio, automação); ecrã com dados reais (só `--demo`).

## 2. Resumo

A CLI está bem acima do habitual: terminal sempre restaurado, redesenho sem tremer, textos em português claro, cores nunca como único sinal, contrastes medidos, e um caminho de texto simples sem terminal. Os problemas de UX estão no **arranque** (quem não tem 24 bits de cor não entra), na **coerência do primeiro percurso** (promete quatro passos e acaba no autopiloto) e em **pequenos pontos de confiança** (relógio fixo, trabalho perdido ao sair).

| Severidade | Quantidade |
| --- | --- |
| Alta | 0 |
| Média | 5 |
| Baixa | 8 |

## 3. O que está bem (verificado)

| Área | Evidência |
| --- | --- |
| Restauro do terminal | Com `q`, `Ctrl+C`, `SIGTERM` e `SIGHUP`: saída do ecrã alternativo, rato desligado e cursor reposto; todos saem em menos de 0,1 s (códigos 0, 0, 143, 129). Só `SIGKILL` deixa o rato ligado (inevitável). |
| Repouso | 0 bytes escritos em 10 s com o ecrã parado: não há tremor nem tráfego inútil por SSH. |
| Contraste (fundo `#191A1C`) | Texto 13,97:1; secundário 6,23; marca 4,55; vermelho 5,85; sucesso 9,26; aviso 9,73; dados 7,80; iA 7,43. Tudo acima de 4,5:1. Só a cor `linha` (1,59) é fraca, e é decoração. |
| Sinais sem cor | Estado diz-se com símbolo e palavra (`✓ assegurado`, `▲ incerto`, `✗ falhado`, `○ em mira`), por isso serve a daltónicos. |
| Tamanhos | 80×24 tem versão compacta com a mesma informação; 120×40 aproveita a largura em colunas. |
| Campos de texto | Colar com mudança de linha entra limpo; `Ctrl+U`, `Ctrl+W`, ← →; `q` escreve-se no campo; a palavra-passe mostra «✓ colado» sem revelar nada. |
| `.env` | Criado com modo 600, só as duas linhas mudam, resto byte a byte igual. |
| Sem terminal | `node principal.js \| cat` e `CI=1` escrevem um resumo em texto simples e saem com 0. |
| Menu Turmas | A ordem de preferência vê-se (`◉ 1 TP2`, `◉ 2 TP1`), há painel com o resumo e o ecrã final diz exatamente o que vai ser gravado. |

## 4. Achados

### Média

**U1. A CLI recusa arrancar sem 24 bits de cor, e `NO_COLOR` também a impede.**
Com `TERM=xterm-256color` sem `COLORTERM`, e com `NO_COLOR=1`, a CLI escreve «O Sniper desenha o ecrã em 24 bits…» e sai com código 1 (visto). Isto apanha: `tmux` e SSH sem `COLORTERM`, a consola do Linux, terminais mais antigos, e quem usa `NO_COLOR` por acessibilidade ou preferência (convenção em no-color.org: deve reduzir cor, não desligar a aplicação). A única saída indicada é `--cores 24`, que força cores que o terminal pode não mostrar.
Correção: degradar (256 ou 16 cores, ou monocromático com os símbolos que já existem) e acrescentar `--texto` para pedir o resumo simples dentro de um terminal.

**U2. O primeiro percurso promete uma coisa e entrega outra.**
O ecrã de boas-vindas mostra «PASSO 1 DE 4: Conta, Turmas, Ensaio, Pronto». Depois de guardar as credenciais, «Enter continua» leva ao ecrã **AUTOPILOTO · SITE REAL** (visto), com o cabeçalho «ESTADO › AUTOPILOTO» (o utilizador não veio do Estado) e sem o indicador de passos. Esse ecrã tem sete linhas de texto técnico («escreve o auth.json», «cada escrita pede um sim próprio», «recusa se o agendador estiver ativo») e pede para escrever «sim». Quem seguiu os quatro passos prometidos nunca os vê.
Correção: ou o autopiloto passa a ser o passo 2 do indicador (e o texto diz «um passo, três perguntas»), ou o fluxo manual (Turmas, Ensaio) continua como o indicador diz. Cortar o ecrã para três linhas e deixar o resto em «mais detalhes».

**U3. O relógio do cabeçalho mostra 14:32 fixo durante o arranque.**
Nos ecrãs «ARRANQUE» e «CREDENCIAIS» o canto direito dizia 14:32 enquanto a hora real era 23:20 (visto; nos outros ecrãs a hora estava certa). `dados-demo.js` tem `hora: '14:32'` em quatro estados de demonstração e `app.js:333` cai nesse estado quando não há dados (`dados?.alvos ? dados : SEM_DADOS`); é a explicação mais provável, pelo código, mas não isolei qual dos ecrãs usa qual ramo. Numa ferramenta cujo valor é o tempo, um relógio errado, ainda que só no arranque, tira confiança.
Correção: o cabeçalho deve ler sempre `agora()`, e a demonstração só usa a hora fixa com `--demo`. Um teste que compare o cabeçalho com o relógio injetado em cada ecrã.

**U4. `Esc` deita fora, sem avisar, marcas de turmas ainda não confirmadas; e o percurso acaba em «copia à mão».**
No ecrã Turmas, marcar `TP2` e carregar `Esc` volta às Configurações sem nenhum aviso (visto). A explicação «só se grava a tua ordem quando carregas g» está noutro ecrã (as Configurações). O fim do percurso diz «O config.json não foi tocado: copia a ordem para lá à mão»: numa CLI chamada guiada, o último passo é editar JSON à mão (a menos que o autopiloto o faça, o que o ecrã das Turmas não diz).
Correção: pedir confirmação quando há marcas por gravar («Sair e perder 2 escolhas? s/n») e acabar com um botão «aplicar ao config.json» (com «sim» próprio, como o resto).

**U5. As boas-vindas voltam a cada arranque enquanto houver turmas por escolher; «saltar» não se lembra.**
Com credenciais já guardadas e uma proposta por escolher, a CLI voltou a mostrar as quatro páginas de boas-vindas no arranque seguinte (visto, duas vezes), apesar de eu ter saltado (`s`). O comentário do código diz «só no primeiro arranque» (D121), mas `precisaDeBoasVindas` depende também de `turmasPorEscolher`.
Correção: guardar «já vi» (um ficheiro pequeno em modo 600) e só voltar a mostrar com `--arranque`.

### Baixa

**U6. Ecrã mínimo de 80×24 sem saída explicada.** Com 70×20 aparece só «Precisa de 80×24…» (visto); não diz que `q` sai nem oferece o resumo em texto. É frequente em painéis divididos de tmux e do VS Code. Correção: uma linha com «q sai · Ctrl+C sai» e, abaixo de 40 colunas, passar ao texto simples.

**U7. Sem `--help` nem `--version`.** `principal.js --help` responde «Argumento desconhecido: --help» e sai com 2 (visto). A lista de opções só existe nessa mensagem de erro. Correção: `--help` com as opções e as teclas, `--version` com `APP_VERSION`.

**U8. Linhas quebradas sem recuo.** Visto em três sítios: a lista de passos das boas-vindas (a segunda linha de «Conta» começa na coluna 1, debaixo do rótulo e não da descrição), o parágrafo do autopiloto («  o campo vazio.» com um espaço a mais) e a ajuda («Rato clica…» desalinhado). Correção: `flexDirection: 'row'` com a descrição numa caixa de largura fixa.

**U9. Texto técnico e nomes internos à vista.** `iA` (minúsculo e maiúsculo, difícil de distinguir de «IA»), «autopiloto», «agendador», «hora H», «T-60/T-10/T-2», «alvos», «em mira», «assegurado», `auth.json`, `DRY_RUN` e «config.json (que esta CLI não lê)» aparecem a quem, segundo as próprias boas-vindas, vai precisar «só do utilizador e da palavra-passe». Correção: uma passagem de redação com um glossário curto na Ajuda (já tem o início) e `DRY_RUN` só em «detalhes técnicos».

**U10. A tecla principal do ecrã vazio abre uma ação no site real.** Em «SEM DADOS», `Enter` abre o AUTOPILOTO · SITE REAL (visto). Está protegido por ter de escrever «sim», por isso não é perigoso, mas o `Enter` num ecrã sem dados leva o principiante ao sítio mais denso da aplicação. Correção: neste caso, `Enter` abre a lista de passos por fazer.

**U11. Caminhos incoerentes nos detalhes.** `estado.json` e `agendador.log` aparecem relativos e o ficheiro do agendador aparece absoluto e cortado («…/scratchpad/ux/proj/age…»), o que também expõe o nome da pasta pessoal numa captura de ecrã. Correção: mostrar todos relativos à raiz do projeto.

**U12. Acessibilidade: sem alternativa a animação e a repintura.** Existe `--no-motion`, mas não há variável de ambiente nem leitura de preferência do sistema; o ecrã alternativo mais o refresco a 1 Hz torna a CLI pouco utilizável com leitor de ecrã. O resumo em texto simples é a alternativa certa, mas só se obtém fora de um terminal (ver U1, `--texto`).

**U13. Duas dependências frágeis do Ink.** `fonte-do-rato.js` substitui `stdin.read` para filtrar as sequências do rato porque o Ink 8 as descarta (`isCompleteControlSequence`); funciona hoje, com `ink` fixado em 8.0.0, mas uma atualização do Ink pode quebrá-lo em silêncio. Há testes; convém um que corra contra a versão instalada em CI e falhe quando o Ink mudar.

## 5. Medidas de custo

| Ecrã | CPU em repouso (um núcleo) |
| --- | --- |
| Estado (sem dados) | 7,5 % |
| Configurações | 1,8 % |

O ecrã de estado lê ficheiros a 1 s e a CONSOLA a 250 ms. É aceitável, mas num portátil a correr o bot, o browser e o agendador no dia D, passar a CONSOLA a 1 s quando nada muda (comparar `mtime` antes de ler) baixaria isto sem perder nada visível.

## 6. Ordem sugerida

1. U3 e U4 (confiança: relógio certo e não perder trabalho). Duas rondas pequenas.
2. U1 (acessibilidade e alcance: degradar a 256 cores e `--texto`).
3. U2 e U5 (percurso do primeiro uso coerente).
4. U6, U7, U8, U11 (acabamentos).
5. U9, U10, U12, U13 (redação, acessibilidade e manutenção).

## 7. Decisões em aberto para o dono

1. Passar a suportar 256 cores e monocromático, deixando os 24 bits como o aspeto principal? Sugestão: sim, porque hoje quem tem `NO_COLOR` ou `tmux` sem `COLORTERM` fica sem CLI.
2. O autopiloto passa a ser o passo 2 do percurso de arranque? Sugestão: sim, e retirar da barra os passos «Turmas» e «Ensaio» manuais para o modo avançado.
3. Guardar «já vi as boas-vindas»? Sugestão: sim, em ficheiro 600 na raiz (entra na `chicla.policy.json`).
4. Pedir confirmação ao sair do ecrã Turmas com marcas por gravar? Sugestão: sim, só nesse caso.
