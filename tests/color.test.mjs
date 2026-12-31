import test from 'node:test';
import assert from 'node:assert/strict';
import {dominantColor} from '../color.js';

// One row of RGBA pixels: [[r, g, b, a], count]...
function icon(...runs) {
    const pixels = runs.flatMap(([pixel, count]) => Array(count).fill(pixel).flat());
    const width = pixels.length / 4;
    return dominantColor(Uint8Array.from(pixels), {width, height: 1, rowstride: pixels.length, channels: 4});
}
const hue = ([r, g, b]) => {
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return Math.round(h * 60);
};

test('picks the most prominent color and makes it bright', () => {
    const color = icon([[120, 60, 0, 255], 60], [[0, 0, 200, 255], 10], [[255, 255, 255, 255], 30]);
    assert.equal(hue(color), 30);
    assert.equal(Math.max(...color), 255);
});
test('ignores transparent pixels', () => {
    assert.equal(hue(icon([[0, 0, 255, 20], 90], [[0, 200, 0, 255], 10])), 120);
});
test('averages reds on both sides of 0 degrees', () => {
    const h = hue(icon([[255, 0, 30, 255], 50], [[255, 30, 0, 255], 50]));
    assert.ok(h <= 3 || h >= 357, `hue ${h}`);
});
test('returns null for colorless or empty icons', () => {
    assert.equal(icon([[40, 40, 40, 255], 50], [[230, 230, 230, 255], 50]), null);
    assert.equal(icon([[40, 40, 40, 255], 98], [[255, 0, 0, 255], 2]), null);
    assert.equal(icon([[255, 0, 0, 0], 10]), null);
});
test('honors the row stride and RGB icons', () => {
    const pixels = Uint8Array.from([0, 200, 0, 255, 0, 0, 0, 200, 0, 255, 0, 0]);
    assert.equal(hue(dominantColor(pixels, {width: 1, height: 2, rowstride: 6, channels: 3})), 120);
});
