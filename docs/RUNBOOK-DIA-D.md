# Runbook do dia D (de D-7 a D+1)

Para quem vai correr o bot no dia em que abrem as inscrições (a data aparece na lista, coluna «Data Início Inscrições»). Cada passo usa um comando que existe; o resto do contexto está no [README](../README.md). Se um passo de preparação falhar, **percebe porquê e resolve-o**: ainda há tempo. No dia, o bot não pára por um aviso: continua a tentar até ao fim da janela, e na dúvida confere a lista antes de voltar a gravar.

Regras que valem sempre: o bot **simula por omissão** (só o valor `false` escrito em `DRY_RUN` grava a sério, e só no dia D); o `.env`, o `auth.json`, o `config.json` e a pasta `capturas/` nunca vão num zip nem numa conversa; uma só sessão, uma só aba, e nenhum outro dispositivo com login no InforEstudante durante a janela.

## D-7: preparar

1. Muda a palavra-passe do InforEstudante (gate G-3) se o `.env` ou o `auth.json` alguma vez saíram da tua máquina.
2. Liga o alarme de silêncio: check no Healthchecks.io com ntfy e as variáveis no `.env` ([`HEARTBEAT.md`](HEARTBEAT.md), gate G-6). É opcional: sem ele a inscrição corre na mesma, mas ninguém te avisa se o Mac morrer.
3. Gera a proposta de configuração: `npm run configurar`. Substitui cada «PREENCHER» pelas turmas por ordem de preferência e copia o resultado para o `config.json` à mão (o comando nunca o toca). Define `diaExecucao` e `horaExecucao`.
4. `npm run preflight -- --login` (lê login, UCs e turmas reais; não grava).
5. `npm run verificar` (sobreposições de horário na 1.ª opção de cada UC) e `npm run otimizar` (só sugere; não aplica nada).
6. Prepara o Mac: corrente, tampa aberta, sem atualizações automáticas, Ethernet de preferência, `pmset` e o LaunchAgent em [`AUTOMACAO-MACOS.md`](AUTOMACAO-MACOS.md). Ensaia o LaunchAgent uma vez.
7. Corre os ensaios locais: `npm run check`, `npm run ensaio` e `npm run ensaio-caos`.
8. `npm run ensaio-geral`: uma só leitura da conta e a resposta, pronto ou o que falta. Repete-o até dizer **PRONTO**.
9. A partir de hoje, todos os dias: `npm run deriva` (compara as páginas reais com as fixtures; se o site mudou, sabes cedo).

## D-1: véspera

1. Corre `npm run ensaio-geral` (tem de dizer **PRONTO**) e repete `npm run preflight -- --login`, `npm run verificar`, `npm run deriva` e `npm run check`. Tudo tem de estar verde.
2. Testa o telemóvel: `npm run preflight -- --ntfy` (envia um push de teste; confirma que o recebeste). Se usas o email, testa também `npm run preflight -- --email` e confirma que chegou. Com o email ativo e sem a chave no `.env`, o `preflight` falha e o aviso de T-60 vem amarelo. Se usas um perfil, corre tudo com `INFORESTUDANTE_PERFIL=<nome>` no `.env`.
3. Confirma `warmupMinutos` e `keepAliveSegundos` no `config.json`, o Mac ligado à corrente e a suspensão desligada.
4. `npm run limpar` mostra só uma pré-visualização do que apagaria; as evidências de gravação ficam em paz sem `--incluir-evidencias`.
5. Decide o go/no-go (gate G-5): só vais para o dia D com tudo verde.

## Dia D

1. Manhã: `npm run verificar` outra vez, e `npm run preflight -- --login`.
2. Escreve `DRY_RUN` com o valor `false` no `.env` (sem isso o bot só simula).
3. Bem antes da hora: `caffeinate -i npm run agendar`. Confirma no registo do arranque e no 1.º push (T-60) a palavra **GRAVAÇÃO REAL**; se disser **SIMULAÇÃO**, o `.env` não está como pensas: pára e corrige.
4. Em T-60, T-10 e T-2 chega um push. **VERDE**: está tudo bem. **AMARELO**: algo falhou (o push diz o quê: rede, corrente, sessão, páginas); o bot repete a verificação, avisa-te quando voltar a estar bem e à hora H tenta na mesma. Resolve o que puderes e fica por perto. **VERMELHO**: o site recusou a tua palavra-passe; corrige-a nas Configurações, e o bot volta a tentar sozinho.
5. Se o Mac esteve desligado à hora H, liga-o e arranca o agendador na mesma: ele tenta logo, pelo menos durante 5 minutos.
6. Não uses o InforEstudante noutro dispositivo: um login noutro sítio invalida a sessão do bot.
7. Se tiveres de parar, um só Ctrl-C e espera: o bot acaba de escrever o `estado.json`. Não matas o processo à força.
8. Se o bot parou ou algo ficou incerto: `npm run estado`. Uma UC **incerta** (gravou e não confirmou) nunca se regrava às cegas: abre a lista no site, vê a coluna «Turmas» e só depois decide; o bot reconcilia sozinho com a lista na ronda seguinte. Não apagues registos de `estado.json` sem teres verificado à mão.

## D+1: depois

1. `npm run estado` e confirma no site, na lista, que as turmas são as que o bot diz.
2. Ficou uma UC sem turma? Na CLI, `r` mostra o resultado e `v` abre a caça às vagas (`npm run caca`): avisa quando abrir uma, ou inscreve-te com o teu «sim».
3. `npm run relatorio` para a linha do tempo e as métricas da execução; `npm run relatorio -- --posmortem` acrescenta o que correu mal e o que fazer, por ordem de urgência (uma UC «incerta» vem primeiro: verifica à mão, não regravar).
4. Revê a primeira evidência de uma gravação real em `debug/evidencias-gravacao/` (gate G-4).
5. Volta a simular: põe `DRY_RUN=true` (ou apaga a linha) no `.env`.
6. Se precisares de ajuda de alguém, `npm run diagnostico` cria um zip com texto mascarado e sem screenshots; **revê o conteúdo antes de o enviares**. Nunca envies o `.env`, o `auth.json`, o `config.json` ou `capturas/`.
7. `npm run limpar` (pré-visualização) e, se estiver certo, `-- --confirmar`. As evidências de gravação só saem com `-- --incluir-evidencias`; guarda-as enquanto houver hipótese de disputa com os serviços.
8. O check do Healthchecks.io pausa-se sozinho depois de uma execução concluída; confirma que não ficou a gerar alarmes.

## Ainda não coberto

O pós-mortem automático (`--posmortem`) e a rotação do `agendador.log` já existem; do resto da C4.1 falta só o README para outro aluno.
