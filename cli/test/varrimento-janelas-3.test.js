import { test } from 'node:test';
import { emTodasAsJanelas, estadoDificil } from './ajudas/janelas.js';

test('575: dificil, parte 0: o ecrã principal em qualquer janela, de uma célula ao ecrã inteiro', () => emTodasAsJanelas(estadoDificil(), 'dificil', 0, 2));
