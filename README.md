# sniper

**As melhores turmas esgotam em segundos. O sniper chega lá primeiro.**

Inscrição em turmas no [InforEstudante](https://inforestudante.uc.pt) (Universidade de Coimbra), em piloto automático. Tu dizes que horário queres. Ele acorda à hora exata, já com a sessão aberta, grava a melhor turma com vagas em cada UC e manda-te o resultado para o telemóvel.

Enquanto os outros atualizam a página sem parar, com o coração aos saltos, tu já tens o horário feito.

**Ainda não há uma versão stable**, por isso ainda não há instalação pública: por agora, o sniper é só para os beta testers. Inscreve-te em https://rodrigonascimento.dev/testers; quando o acesso for aprovado (o dono aprova no painel `/dev` do site, também a si próprio), instalas com o comando abaixo. O instalador mostra um código: confirma-o na tua conta, em https://rodrigonascimento.dev/ligar, e o computador fica ligado. Não há chaves para copiar.

```bash
curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash
```

Quando sair a primeira versão stable, instala-se com um comando, no macOS e no Linux (no Linux, no dia das inscrições és tu que o arrancas, minutos antes da abertura):

```bash
curl -fsSL https://rodrigonascimento.dev/instalar.sh | bash
```

Depois, num terminal novo, escreve `sniper`.

---

## ⚡ Chega antes de toda a gente

- **Hora do servidor, não a tua.** O sniper acerta o relógio pelo servidor da universidade. Na hora H não há «o meu relógio estava adiantado».
- **Já está lá dentro.** Entra na conta minutos antes e mantém a sessão viva. Quando as inscrições abrem, não perde tempo com o login.
- **Não larga o alvo.** À volta da abertura não tira os olhos de nenhuma das tuas UCs, e quando encontra uma aberta não pára para respirar.
- **Três UCs em menos de um segundo.** Em ensaio contra o simulador, ficam as três prontas a gravar 0,6 s depois de as inscrições abrirem.

## 🧠 O horário perfeito, em dois minutos

- **Zero configuração à mão.** O iA lê da tua conta as UCs e as turmas que te oferecem.
- **O horário que tu querias.** Dias sem aulas? Manhã ou tarde? Almoço livre? Sem buracos? Respondes a quatro perguntas e o iA junta as turmas que melhor encaixam, com o porquê de cada escolha. E mostra-te outras versões, lado a lado.
- **Escolhes os professores.** Marcas os docentes que queres e os que preferes evitar, e o horário refaz-se à volta deles.
- **Respeita a tua vida.** O emprego, a tua agenda (um `.ics`), as mudanças de edifício, os dias carregados demais: nada disto lhe escapa.
- **Planos B que se adaptam na hora.** Se a tua turma esgota, passa à seguinte que ainda cabe ao lado das que já conseguiste, sem perguntar nada ao site. E a proposta diz-te quanto aguenta o plano se as turmas forem esgotando. UCs com teóricas e práticas? Uma de cada tipo, gravadas de uma vez.
- **Primeiro o que é mais disputado.** Lê as vagas de cada turma e ataca primeiro as UCs com mais risco de esgotar.

## 🛡️ Feito para não falhar quando conta

- **Simula até tu mandares.** Por omissão nada se grava. A gravação real só se arma com um «sim» teu.
- **Nunca grava às cegas.** Se não consegue confirmar uma gravação, vai à lista ver o que aconteceu antes de tocar outra vez em «Gravar».
- **Nunca te inscreve duas vezes.** O que está confirmado fica confirmado, mesmo depois de um reinício. E se o bot cair, levanta-se sozinho.
- **Contagem decrescente com verificações.** A 60, 10 e 2 minutos da hora H confirma a corrente, a rede, o disco e o relógio. Se alguma coisa não está segura, não arrisca e diz-te o quê.
- **Avisa-te dias antes.** Duas semanas antes, lê uma vez por dia as páginas das tuas UCs. Se a universidade mudar o site, sabes com dias de folga, não à hora H.
- **Promessas com prova.** [19 garantias por escrito](docs/GARANTIAS.md), todas verificadas antes de cada versão.

## 📱 Dormes descansado

- **O resultado vem ter contigo.** No telemóvel (ntfy) ou por email: o que ficou gravado, em que turma, e o motivo quando alguma coisa falha.
- **Caça às vagas.** Ficou uma UC por apanhar? O sniper fica dias a ver se alguém desiste e avisa-te, ou inscreve-te, se lhe disseres que sim. Nunca troca uma turma que já tens.
- **O resultado num ecrã.** Cada UC, a turma, que escolha era, e o calendário pronto a juntar ao teu.
- **O Mac acorda sozinho.** No macOS, o sniper agenda o despertar do computador e arranca o bot à hora certa.

## 🔒 O que é teu fica contigo

- **Corre no teu computador.** As tuas UCs, o teu horário e a tua conta da universidade nunca passam por um servidor nosso. A conta do site serve só para a beta: o teu email e os computadores que ligas. A tua palavra-passe da universidade só vai para o login da universidade.
- **O iA não manda os teus dados para lado nenhum.** Não é inteligência artificial na nuvem: são regras e pesquisa feitas na tua máquina.
- **Instalação assinada.** Cada versão é assinada, e o instalador confere a assinatura antes de extrair. Se não bater certo, não instala nada.

## 🔄 Sempre na versão mais recente

- **Atualiza-se sozinho.** Ao abrir, o sniper pergunta ao site qual é a última versão, sem enviar nada teu. Se houver uma mais nova, instala-a e abre já nela.
- **Nada se perde.** Descarrega a versão nova, confere a assinatura, passa-lhe a tua conta, a configuração e o estado, e põe o comando `sniper` e a automação do Mac a apontar para ela.
- **Sem arriscar a hora H.** Perto de uma abertura recusa-se a mexer, e a versão anterior fica guardada para voltares atrás.
- **Preferes decidir tu?** Com `SNIPER_SEM_ATUALIZAR_SOZINHO=1` só te avisa, e instalas com `sniper atualizar`. `SNIPER_SEM_VERIFICAR_VERSAO=1` desliga também a pergunta.

---

## Em três passos

1. **Instala.** Cola o comando lá de cima. Precisas do [Node.js](https://nodejs.org) 22 ou superior; se não o tiveres, o instalador traz um, sem pedir a palavra-passe de administrador.
2. **Abre.** Num terminal novo, escreve `sniper` e carrega em Enter. O iA pede-te a conta, lê as tuas UCs e propõe-te o horário.
3. **Diz «sim».** No dia, o sniper trata do resto.

Quando sair uma versão nova, o sniper instala-a sozinho da próxima vez que o abrires.

No Windows, a instalação é à mão: está na [referência técnica](docs/REFERENCIA.md). Vais usá-lo na tua conta a partir da cópia de um colega? Começa pelo [guia para outro aluno](docs/OUTRO-ALUNO.md).

## O iA, o teu piloto automático

O **iA** (*Intelligent Autopilot*) é o caminho principal: prepara, agenda e vigia, e tu ficas com a última palavra.

- **Como se abre:** `sniper` (ou `npm run cli`) e, no ecrã de estado, Enter. No primeiro arranque, as boas-vindas levam-te lá.
- **Cada passo pede o teu «sim».** Nada se escreve sem ele, e o modo por omissão é a simulação: nada fica gravado na tua conta.
- **O iA pode armar a gravação real**, só com um «sim» próprio, depois de te mostrar o modo, a hora H e a conta.
- **O iA nunca grava uma inscrição.** Quem grava, na hora, é o bot.
- **Controlo manual sempre à mão:** Turmas, Configurações e Automação abrem-se a partir do iA e fazem o mesmo de sempre. Esc volta ao estado.

## Uso responsável

O sniper é para te inscreveres **a ti próprio**, na tua conta. Confirma que o regulamento da tua faculdade permite automatizar o processo: usa-o por tua conta e risco. Não é um projeto oficial nem tem qualquer ligação à Universidade de Coimbra.

E sem ilusões: nenhum bot cria vagas, e quem decide é o servidor da universidade. O sniper faz com que, quando há uma vaga, sejas tu a ficar com ela primeiro.

## Saber mais

- [Referência técnica](docs/REFERENCIA.md): como funciona por dentro, a configuração campo a campo, todos os comandos.
- [O dia D, passo a passo](docs/RUNBOOK-DIA-D.md), da semana antes ao dia seguinte.
- [As garantias](docs/GARANTIAS.md) e os testes que as provam.
- [Instalar noutro computador](docs/INSTALAR-NOUTRO-COMPUTADOR.md) e [automação do macOS](docs/AUTOMACAO-MACOS.md).
