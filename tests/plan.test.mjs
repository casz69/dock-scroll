import test from 'node:test';
import assert from 'node:assert/strict';
import {planScroll, rotateTo, syncOrder} from '../plan.js';

// Simulated desktop: applies the steps and logs what happens to each window.
class Desk {
    constructor(names, focus) {
        this.order = [...names];
        this.minimized = new Set();
        this.used = new Map(this.order.map((n, i) => [n, i]));
        this.clock = 100;
        this.focus(focus);
        this.last = focus;
    }
    focus(n) { this.focused = n; if (n) this.used.set(n, this.clock++); }
    scroll(dir, all = false) {
        let list = this.order;
        if (list.includes(this.focused) && this.focused !== this.last) list = rotateTo(list, this.focused);
        const {activate, minimize, lead} = planScroll(list.map(n => ({
            minimized: this.minimized.has(n), focused: this.focused === n, recent: this.used.get(n),
        })), dir === '+', all);
        const [a, m, l] = [activate, minimize, lead].map(i => i === null ? null : list[i]);
        this.order = l ? rotateTo(list, l) : list;
        const log = [];
        if (a) { log.push(this.minimized.delete(a) ? `+${a}` : `>${a}`); this.focus(a); }
        if (m) { this.minimized.add(m); log.unshift(`-${m}`); if (this.focused === m) this.focused = null; }
        if (a || m) this.last = a;
        return log.join('');
    }
    run(dirs, all) { return [...dirs].map(d => this.scroll(d, all)).join(' ').trim(); }
}

for (const all of [false, true]) {
    test(`keeps the order down, up and down again (all=${all})`, () => {
        const d = new Desk('ABC', 'A');
        assert.equal(d.run('---', all), '-A>B -B>C -C');
        assert.equal(d.run('+++', all), '+A +B +C');
        assert.equal(d.run('---', all), '-A>B -B>C -C');
        assert.equal(d.run('+++', all), '+A +B +C');
    });
    test(`starts with the window in use (all=${all})`, () => {
        const d = new Desk('ABC', 'B');
        d.last = null;
        assert.equal(d.run('---+++', all), '-B>C -C>A -A +B +C +A');
        d.focus('C');
        assert.equal(d.run('---+++', all), '-C>A -A>B -B +C +A +B');
    });
    test(`walks when all are open, and down starts with the front one (all=${all})`, () => {
        const d = new Desk('ABC', 'A');
        assert.equal(d.run('++++', all), '>B >C >A >B');
        assert.equal(d.run('---+++', all), '-B>C -C>A -A +B +C +A');
    });
    test(`does nothing at the ends (all=${all})`, () => {
        const d = new Desk('A', 'A');
        assert.equal(d.run('+', all), '');
        assert.equal(d.run('--', all), '-A');
        assert.equal(d.run('++', all), '+A');
        assert.deepEqual(planScroll([], true, all), {activate: null, minimize: null, lead: null});
        assert.deepEqual(planScroll([], false, all), {activate: null, minimize: null, lead: null});
    });
}
test('brings the most recent open window first when the app is not in front', () => {
    const d = new Desk('ABC', 'B');
    d.focused = null;
    assert.equal(d.run('+'), '>B');
    d.focused = null;
    assert.equal(d.run('--'), '>B -B>C');
});
test('acts right away on Show Apps when nothing is focused', () => {
    const d = new Desk('ABC', 'A');
    d.focused = null;
    assert.equal(d.run('-', true), '-A>B');
});
test('syncOrder keeps the order, drops closed windows and appends new ones', () => {
    assert.deepEqual(syncOrder(['C', 'A', 'B'], ['A', 'B', 'D']), ['A', 'B', 'D']);
    assert.deepEqual(syncOrder(['C', 'A'], ['A', 'B', 'C']), ['C', 'A', 'B']);
});
