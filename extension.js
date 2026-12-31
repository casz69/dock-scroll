// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {ShowAppsIcon} from 'resource:///org/gnome/shell/ui/dash.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {planScroll, planScrollAll} from './plan.js';

// Pausa entre pasos: deja terminar la animación de minimizar (~300 ms) y evita
// que un giro largo recorra todas las ventanas de golpe.
const STEP_MS = 350;

// Halo de luz alrededor de la ventana que se trae al frente.
const HALO_COLOR = '63, 224, 208';
const HALO_IN_MS = 120;
const HALO_OUT_MS = 550;
const HALO_BORDER = 3;
const HALO_GLOW = 36;

// Al restaurar, el halo espera a que termine la animación (lámpara u otra).
const RESTORE_POLL_MS = 16;
const RESTORE_MIN_MS = 60;
const RESTORE_MAX_MS = 1000;

export default class DockScroll extends Extension {
    enable() {
        this._lastStep = 0;
        this._halo = null;
        this._restoreId = 0;
        this._stashed = [];
        // Se escucha en la fase de captura del escenario porque el icono del
        // dock consume el evento, y así no importa que el dock se rehaga.
        this._scrollId = global.stage.connect('captured-event::scroll',
            (_stage, event) => this._onScroll(event));
    }

    disable() {
        global.stage.disconnect(this._scrollId);
        this._scrollId = 0;
        this._clearHalo();
        this._stashed = [];
    }

    _onScroll(event) {
        if (Main.overview.visible) return Clutter.EVENT_PROPAGATE;
        const icon = this._dockIconAt(event);
        const showApps = icon instanceof ShowAppsIcon;
        if (!showApps && !icon?.running) return Clutter.EVENT_PROPAGATE;

        const up = this._isUp(event);
        if (up === null) return Clutter.EVENT_STOP;
        const now = GLib.get_monotonic_time() / 1000;
        if (now - this._lastStep < STEP_MS) return Clutter.EVENT_STOP;
        this._lastStep = now;
        this._clearHalo();
        if (showApps) this._stepAll(up);
        else this._step(icon, up);
        return Clutter.EVENT_STOP;
    }

    // Icono de aplicación (solo los de Ubuntu Dock / Dash to Dock tienen
    // getInterestingWindows) o botón "Mostrar aplicaciones".
    _dockIconAt(event) {
        for (let actor = global.stage.get_event_actor(event); actor; actor = actor.get_parent())
            if (actor instanceof ShowAppsIcon ||
                (actor.app && typeof actor.getInterestingWindows === 'function')) return actor;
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
        if (activate !== null) this._bringToFront(windows[activate]);
        if (minimize !== null && windows[minimize].can_minimize()) windows[minimize].minimize();
    }
    _bringToFront(window) {
        if (window.minimized) this._showHaloWhenRestored(window);
        else this._showHalo(window);
        Main.activateWindow(window);
    }

    _clearHalo() {
        if (this._restoreId) GLib.source_remove(this._restoreId);
        this._restoreId = 0;
        this._halo?.destroy();
    }

    // Las animaciones de restaurar son efectos o transiciones que se quitan
    // solos al terminar, sin avisar: se espera a que no quede ninguno nuevo.
    _showHaloWhenRestored(window) {
        const actor = window.get_compositor_private();
        if (!actor) return;
        const before = new Set(actor.get_effects());
        const start = GLib.get_monotonic_time() / 1000;
        this._restoreId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, RESTORE_POLL_MS, () => {
            const elapsed = GLib.get_monotonic_time() / 1000 - start;
            // Si se cerró mientras tanto, ya no tiene actor.
            const alive = window.get_compositor_private() === actor;
            const animating = alive && (Main.wm._unminimizing?.has(actor) ||
                actor.get_effects().some(effect => !before.has(effect)));
            if (alive && elapsed < RESTORE_MAX_MS && (elapsed < RESTORE_MIN_MS || animating))
                return GLib.SOURCE_CONTINUE;
            this._restoreId = 0;
            if (alive && !window.minimized) this._showHalo(window);
            return GLib.SOURCE_REMOVE;
        });
    }

    _showHalo(window) {
        const actor = window.get_compositor_private();
        if (!actor) return;

        const frame = window.get_frame_rect();
        const area = window.get_work_area_current_monitor();
        // Si la ventana llena la pantalla no hay lugar afuera: brilla hacia adentro.
        const inside = frame.width >= area.width && frame.height >= area.height;
        const grow = inside ? 0 : HALO_BORDER;
        const halo = new St.Widget({
            x: frame.x - actor.x - grow,
            y: frame.y - actor.y - grow,
            width: frame.width + 2 * grow,
            height: frame.height + 2 * grow,
            opacity: 0,
            style: `border: ${HALO_BORDER}px solid rgba(${HALO_COLOR}, 0.95);` +
                (inside ? '' : `border-radius: 15px; box-shadow: 0 0 ${HALO_GLOW}px 10px rgba(${HALO_COLOR}, 0.75);`),
        });
        halo.connect('destroy', () => {
            if (this._halo === halo) this._halo = null;
        });
        this._halo = halo;
        // Va dentro de la ventana para acompañarla sin depender del apilado.
        if (inside) {
            this._addInnerGlow(halo);
            actor.add_child(halo);
        } else {
            actor.insert_child_at_index(halo, 0);
        }
        halo.ease({
            opacity: 255,
            duration: HALO_IN_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => halo.ease({
                opacity: 0,
                duration: HALO_OUT_MS,
                mode: Clutter.AnimationMode.EASE_IN_OUT_QUAD,
                onComplete: () => halo.destroy(),
            }),
        });
    }

    // Un degradado por borde: la sombra interior de St tiñe toda la ventana.
    _addInnerGlow(halo) {
        const {width, height} = halo;
        const strip = (x, y, w, h, direction, from, to) => halo.add_child(new St.Widget({
            x, y, width: w, height: h,
            style: `background-gradient-direction: ${direction};` +
                `background-gradient-start: rgba(${HALO_COLOR}, ${from});` +
                `background-gradient-end: rgba(${HALO_COLOR}, ${to});`,
        }));
        strip(0, 0, width, HALO_GLOW, 'vertical', 0.6, 0);
        strip(0, height - HALO_GLOW, width, HALO_GLOW, 'vertical', 0, 0.6);
        strip(0, 0, HALO_GLOW, height, 'horizontal', 0.6, 0);
        strip(width - HALO_GLOW, 0, HALO_GLOW, height, 'horizontal', 0, 0.6);
    }

    _stepAll(up) {
        const types = [Meta.WindowType.NORMAL, Meta.WindowType.DIALOG];
        const workspace = global.workspace_manager.get_active_workspace();
        const windows = global.display.sort_windows_by_stacking(workspace.list_windows()
            .filter(w => !w.skip_taskbar && types.includes(w.get_window_type()) && w.can_minimize()));
        const {activate, minimize} = planScrollAll(windows.map(w => ({
            minimized: w.minimized,
            focused: w.has_focus(),
            recent: w.get_user_time(),
            stashed: this._stashed.indexOf(w),
            order: w.get_stable_sequence(),
        })), up);
        if (activate !== null) {
            this._stashed = this._stashed.filter(w => w !== windows[activate]);
            this._bringToFront(windows[activate]);
        }
        if (minimize !== null) {
            // De paso se olvidan las ventanas que ya se cerraron.
            const existing = new Set(global.get_window_actors().map(a => a.meta_window));
            this._stashed = this._stashed.filter(w => existing.has(w) && w !== windows[minimize]);
            this._stashed.push(windows[minimize]);
            windows[minimize].minimize();
        }
    }
}
