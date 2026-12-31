// SPDX-License-Identifier: GPL-3.0-or-later

// The list with `item` moved to the front.
export function moveToFront(list, item) {
    return [item, ...list.filter(x => x !== item)];
}

// Updates the walking order: keeps the previous one, drops closed windows and
// appends the new ones in the order of `current`.
export function syncOrder(previous, current) {
    const kept = previous.filter(w => current.includes(w));
    return [...kept, ...current.filter(w => !kept.includes(w))];
}

// Decides one wheel step. `windows` is a queue that starts at the window in use:
// [{minimized, focused, recent}], where `recent` is greater the later the window
// was used. Down sends the first open one to the back; up brings the last one
// to the front, so each step up undoes a step down. `all` means the windows
// belong to every app. Returns the indices to activate and minimize, or null,
// and the queue that results, as indices.
export function planScroll(windows, up, all = false) {
    const queue = [...windows.keys()];
    const open = queue.filter(i => !windows[i].minimized);
    const minimized = queue.filter(i => windows[i].minimized);
    const bring = i => ({activate: i, minimize: null, order: moveToFront(queue, i)});

    if (open.length && !open.some(i => windows[i].focused) && (!all || (up && !minimized.length))) {
        // The app is not in front: bring its most recent open window first.
        return bring(open.reduce((a, b) => windows[b].recent > windows[a].recent ? b : a));
    }
    if (up) {
        if (minimized.length) return bring(minimized.at(-1));
        // Everything is open already: walk through the windows.
        if (queue.length > 1) return bring(queue.at(-1));
    } else if (open.length) {
        const [first, next = null] = open;
        return {activate: next, minimize: first, order: [...queue.filter(i => i !== first), first]};
    }
    return {activate: null, minimize: null, order: queue};
}
