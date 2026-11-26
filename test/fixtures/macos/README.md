# Fixtures de macOS (reais, do Mac do dono)

`pmset-assertions-caffeinate.txt`: as três linhas que o dono viu a 2026-11-26, no Terminal, com

    caffeinate -i /opt/homebrew/bin/node -e '…pmset -g assertions…'

depois de filtrar a saída do `pmset -g assertions` por «caffeinate» (por isso **não é a saída completa**: faltam os cabeçalhos e as asserções de outros programas, e o leitor tem de aguentar linhas à volta). Os números 74960 (o `node`) e 74961 (o `caffeinate`) são os que o dono viu. Não tem nomes nem dados pessoais: só um pid e o caminho do `node` do Homebrew.

O que mostra (ronda 71, achado A1): o `caffeinate -i comando` **não** fica como pai do comando. O `ps` do pai do `node` deu `724 /bin/zsh`; o `caffeinate` é um processo irmão, com a asserção `PreventUserIdleSystemSleep` «em nome de» o `node`.

Versão do macOS do dono: não registada. O formato do `pmset` pode mudar entre versões; o `hostGuard` falha fechado (sem a linha, não há asserção).
