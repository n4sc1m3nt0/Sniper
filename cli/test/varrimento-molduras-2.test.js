import { test } from 'node:test';
import { PARTES_DAS_MOLDURAS, moldurasEmTodasAsLarguras } from './ajudas/varrimentos.js';

test('573: em qualquer largura de 80 a 240 as molduras fecham, com e sem consola (parte 2)', () => moldurasEmTodasAsLarguras(PARTES_DAS_MOLDURAS[1]));
