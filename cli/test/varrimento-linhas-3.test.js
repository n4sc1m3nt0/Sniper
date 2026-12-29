import { test } from 'node:test';
import { PARTES_DAS_LINHAS, linhasInteiras } from './ajudas/varrimentos.js';

test('568: em cada estado, tamanho e painel ampliado, todas as linhas têm a largura do terminal e o rodapé fica na última (parte 3)', () => linhasInteiras(PARTES_DAS_LINHAS[2]));
