// Ecrã de arranque e credenciais (D106 a D108): diz se o utilizador e a palavra-passe estão
// preenchidos, onde ficam guardados e como os preencher. Só mostra; não escreve nada (D107).
import { createElement as h } from 'react';
import { Text } from 'ink';
import { TEMA, SIMBOLOS } from './tema.js';
import { Ecra } from './ecra.js';
import { Painel } from './componentes.js';

function Linha({ nome, feito, preenchido }) {
    return h(Text, { color: TEMA.texto, wrap: 'truncate-end' },
        h(Text, { color: feito ? TEMA.sucesso : TEMA.aviso }, feito ? SIMBOLOS.feito : SIMBOLOS.incerto),
        ` ${nome}: `, h(Text, { color: feito ? TEMA.sucesso : TEMA.aviso }, feito ? preenchido : 'em falta'));
}

/** @param {{ comFluxo?: boolean, children?: any, colunas: number, linhas: number, modo: string, versao: string, credenciais: { existe: boolean, utilizador: boolean, palavraPasse: boolean } }} props */
export function EcraArranque({ colunas, linhas, modo, versao, credenciais, comFluxo = false, children = null }) {
    const { existe, utilizador, palavraPasse } = credenciais;
    const completas = utilizador && palavraPasse;
    return h(Ecra, { colunas, linhas, modo, nome: 'InforEstudante', versao, contexto: 'Arranque', teclas: children ? 'Esc cancela' : `Enter continua${comFluxo ? ' · c credenciais' : ''} · q sai` },
        children ?? h(Painel, { titulo: 'Credenciais', ativo: true },
            h(Linha, { nome: 'Utilizador', feito: utilizador, preenchido: 'preenchido' }),
            h(Linha, { nome: 'Palavra-passe', feito: palavraPasse, preenchido: 'preenchida' }),
            h(Text, { color: TEMA.atenuado, wrap: 'wrap' }, `Ficam no ficheiro .env desta pasta${existe ? '' : ' (ainda não existe)'}, fora do git e dos zips. A palavra-passe nunca aparece no ecrã.`),
            completas ? null : h(Text, { color: TEMA.info, wrap: 'wrap' }, 'Copia .env.example para .env e preenche INFORESTUDANTE_USER e INFORESTUDANTE_PASS.')));
}
