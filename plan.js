// SPDX-License-Identifier: GPL-3.0-or-later

// The list rotated to start at `first`, keeping the relative order.
export function rotateTo(list, first) {
    const i = list.indexOf(first);
    return i <= 0 ? [...list] : [...list.slice(i), ...list.slice(0, i)];
}

// Updates the walking order: keeps the previous one, drops closed windows and
// appends the new ones in the order of `current`.
export function syncOrder(previous, current) {
    const kept = previous.filter(w => current.includes(w));
    return [...kept, ...current.filter(w => !kept.includes(w))];
}

// Decides one wheel step. `windows` is in walking order, which is the same for
// minimizing and restoring: [{minimized, focused, recent}], where `recent` is
// greater the later the window was used. `all` means the windows belong to
// every app. Returns indices or null; `lead` is the window the walk has to
// start at from now on.
export function planScroll(windows, up, all = false) {
    const none = {activate: null, minimize: null, lead: null};
    const indices = [...windows.keys()];
    const open = indices.filter(i => !windows[i].minimized);
    const focused = open.find(i => windows[i].focused) ?? null;
    const firstMinimized = indices.find(i => windows[i].minimized) ?? null;

    if (focused === null && open.length && (!all || (up && firstMinimized === null))) {
        // The app is not in front: bring its most recent open window first.
        const recent = open.reduce((a, b) => windows[b].recent > windows[a].recent ? b : a);
        return {activate: recent, minimize: null, lead: recent};
    }
    if (!up) return {...none, minimize: open[0] ?? null, activate: open[1] ?? null};
    if (firstMinimized !== null) return {...none, activate: firstMinimized};
    if (windows.length < 2) return none;

    // Everything is open already: walk through the windows, wrapping around.
    const next = (focused + 1) % windows.length;
    return {activate: next, minimize: null, lead: next};
}
