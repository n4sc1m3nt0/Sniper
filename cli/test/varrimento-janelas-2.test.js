import { test } from 'node:test';
import { emTodasAsJanelas, estadoDe } from './ajudas/janelas.js';

test('575: facil, parte 1: o ecrã principal em qualquer janela, de uma célula ao ecrã inteiro', () => emTodasAsJanelas(estadoDe('espera'), 'facil', 1, 2));
