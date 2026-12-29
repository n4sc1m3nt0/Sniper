import { test } from 'node:test';
import { horaHIgual } from './ajudas/site-igual.js';

test('571: a hora H do site é a que o sniper desenha com os ficheiros desse momento (gravação real)', () => horaHIgual(true));
