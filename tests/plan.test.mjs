import test from 'node:test';
import assert from 'node:assert/strict';
import {planScroll} from '../plan.js';

const w = (state, recent = 0) => ({focused: state === 'F', minimized: state === 'm', recent});
const plan = (states, up) => planScroll([...states].map((s, i) => w(s, i)), up);

test('arriba pasa a la siguiente, abriéndola si está minimizada, y da la vuelta', () => {
    assert.deepEqual(plan('Fmm', true), {activate: 1, minimize: null});
    assert.deepEqual(plan('ooF', true), {activate: 0, minimize: null});
});
test('abajo minimiza la actual y pasa a la siguiente que siga abierta', () => {
    assert.deepEqual(plan('Foo', false), {activate: 1, minimize: 0});
    assert.deepEqual(plan('Fmo', false), {activate: 2, minimize: 0});
    assert.deepEqual(plan('omF', false), {activate: 0, minimize: 2});
});
test('abajo, al minimizar la última abierta, no abre ninguna', () => {
    assert.deepEqual(plan('mmF', false), {activate: null, minimize: 2});
    assert.deepEqual(plan('Fmm', false), {activate: null, minimize: 0});
    assert.deepEqual(plan('mmm', false), {activate: null, minimize: null});
});
test('con una sola ventana, abajo la minimiza y arriba la abre', () => {
    assert.deepEqual(plan('F', false), {activate: null, minimize: 0});
    assert.deepEqual(plan('m', false), {activate: null, minimize: null});
    assert.deepEqual(plan('m', true), {activate: 0, minimize: null});
    assert.deepEqual(plan('F', true), {activate: null, minimize: null});
});
test('si la app no está al frente, trae su ventana más reciente', () => {
    assert.deepEqual(plan('oom', true), {activate: 2, minimize: null});
    assert.deepEqual(plan('oom', false), {activate: 1, minimize: null});
    assert.deepEqual(planScroll([], true), {activate: null, minimize: null});
});
