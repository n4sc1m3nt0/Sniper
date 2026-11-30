// Ecrã de demonstração dos fundos (`--fundos`, R135 2.ª parte, D142): serve só para o dono ver, no Mac e no JetBrains,
// as faixas de veredicto e a linha selecionada pintadas. Não lê nada e nada daqui é estado real (princípio 4).
import { createElement as h, useState, useEffect } from 'react';
import { Text, useApp, useInput, useStdout } from 'ink';
import { TEMA } from './tema.js';
import { Ecra } from './ecra.js';
import { FaixaVeredicto, LinhaSelecionada } from './componentes.js';

export function EcraFundos({ colunas, linhas, modo, versao }) {
    const largura = colunas - 2;
    return h(Ecra, { colunas, linhas, modo, nome: 'UC-Sniper', versao, contexto: 'Fundos', teclas: 'q sai' },
        h(Text, { color: TEMA.texto, wrap: 'truncate-end' }, 'Ecrã de demonstração: nada daqui é estado real.'),
        h(Text, { color: TEMA.secundario, wrap: 'truncate-end' }, 'Os fundos pintados são os do mockup (D142).'),
        h(Text, null, ' '),
        h(FaixaVeredicto, { tom: 'sucesso', titulo: 'Faixa de sucesso', contagem: 'exemplo', largura }),
        h(FaixaVeredicto, { tom: 'aviso', titulo: 'Faixa de aviso', contagem: 'exemplo', largura }),
        h(FaixaVeredicto, { tom: 'erro', titulo: 'Faixa de erro', contagem: 'exemplo', largura }),
        h(FaixaVeredicto, { tom: 'info', titulo: 'Faixa de informação', contagem: 'exemplo', largura }),
        h(Text, null, ' '),
        h(LinhaSelecionada, { nome: 'Linha selecionada (exemplo)', detalhe: 'TP1', selecionada: true, largura }),
        h(LinhaSelecionada, { nome: 'Outra linha', detalhe: 'TP2', largura }),
        h(LinhaSelecionada, { nome: 'Mais uma linha', detalhe: 'TP3', largura }));
}

/** A app do `--fundos`: mede o terminal, redesenha ao redimensionar e sai com q ou Esc. */
export function AppFundos({ modo, versao }) {
    const { exit } = useApp();
    const { stdout } = useStdout();
    const medir = () => ({ colunas: stdout.columns || 80, linhas: stdout.rows || 24 });
    const [tamanho, definirTamanho] = useState(medir);
    useEffect(() => {
        const aoRedimensionar = () => definirTamanho(medir());
        stdout.on('resize', aoRedimensionar);
        return () => { stdout.off('resize', aoRedimensionar); };
    }, [stdout]);
    useInput((tecla, chave) => { if (tecla === 'q' || chave.escape) exit(); });
    return h(EcraFundos, { ...tamanho, modo, versao });
}
