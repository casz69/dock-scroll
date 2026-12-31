// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {planScroll} from './plan.js';

// Pausa entre pasos: deja terminar la animación de minimizar (~300 ms) y evita
// que un giro largo recorra todas las ventanas de golpe.
const STEP_MS = 350;

export default class DockScroll extends Extension {
    enable() {
        this._lastStep = 0;
        // Se escucha en la fase de captura del escenario porque el icono del
        // dock consume el evento, y así no importa que el dock se rehaga.
        this._scrollId = global.stage.connect('captured-event::scroll',
            (_stage, event) => this._onScroll(event));
    }

    disable() {
        global.stage.disconnect(this._scrollId);
        this._scrollId = 0;
    }

    _onScroll(event) {
        if (Main.overview.visible) return Clutter.EVENT_PROPAGATE;
        const icon = this._dockIconAt(event);
        if (!icon?.running) return Clutter.EVENT_PROPAGATE;

        const up = this._isUp(event);
        if (up === null) return Clutter.EVENT_STOP;
        const now = GLib.get_monotonic_time() / 1000;
        if (now - this._lastStep < STEP_MS) return Clutter.EVENT_STOP;
        this._lastStep = now;
        this._step(icon, up);
        return Clutter.EVENT_STOP;
    }

    // Solo los iconos de Ubuntu Dock / Dash to Dock tienen getInterestingWindows.
    _dockIconAt(event) {
        for (let actor = global.stage.get_event_actor(event); actor; actor = actor.get_parent())
            if (actor.app && typeof actor.getInterestingWindows === 'function') return actor;
        return null;
    }

    _isUp(event) {
        switch (event.get_scroll_direction()) {
        case Clutter.ScrollDirection.UP:
            return true;
        case Clutter.ScrollDirection.DOWN:
            return false;
        case Clutter.ScrollDirection.SMOOTH: {
            const [, dy] = event.get_scroll_delta();
            return dy === 0 ? null : dy < 0;
        }
        default:
            return null;
        }
    }

    _step(icon, up) {
        // Orden de creación: no cambia al activar o minimizar ventanas.
        const windows = icon.getInterestingWindows()
            .sort((a, b) => a.get_stable_sequence() - b.get_stable_sequence());
        const {activate, minimize} = planScroll(windows.map(w => ({
            minimized: w.minimized,
            focused: w.has_focus(),
            recent: w.get_user_time(),
        })), up);
        // Primero se activa: al revés, el foco saltaría un instante a otra app.
        if (activate !== null) Main.activateWindow(windows[activate]);
        if (minimize !== null && windows[minimize].can_minimize()) windows[minimize].minimize();
    }
}
