// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {ShowAppsIcon} from 'resource:///org/gnome/shell/ui/dash.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {dominantColor} from './color.js';
import {planScroll, rotateTo, syncOrder} from './plan.js';

const HALO_FADE_IN_SHARE = 0.18;
const HALO_BORDER = 3;
const HALO_GLOW = 36;
const ICON_SIZE = 48;

// When restoring, the halo waits for the animation of the system or of other
// extensions to end.
const RESTORE_POLL_MS = 16;
const RESTORE_MIN_MS = 60;
const RESTORE_MAX_MS = 1000;

export default class DockScroll extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._lastStep = 0;
        this._halo = null;
        this._restoreId = 0;
        // Walking order of each app, and that of all the windows.
        this._orders = new Map();
        this._lastActivated = null;

        this._iconTheme = new St.IconTheme();
        this._appColors = new Map();
        this._textureCache = St.TextureCache.get_default();
        this._iconThemeChangedId = this._textureCache.connect('icon-theme-changed', () => {
            this._iconTheme = new St.IconTheme();
            this._appColors.clear();
        });

        // The capture phase of the stage is used because dock icons consume the
        // event, and because it keeps working when the dock is rebuilt.
        this._scrollId = global.stage.connect('captured-event::scroll',
            (_stage, event) => this._onScroll(event));
    }

    disable() {
        global.stage.disconnect(this._scrollId);
        this._scrollId = 0;
        this._textureCache.disconnect(this._iconThemeChangedId);
        this._iconThemeChangedId = 0;
        this._textureCache = null;
        this._iconTheme = null;
        this._clearHalo();
        this._appColors.clear();
        this._orders.clear();
        this._lastActivated = null;
        this._settings = null;
    }

    _onScroll(event) {
        if (Main.overview.visible) return Clutter.EVENT_PROPAGATE;
        const icon = this._dockIconAt(event);
        const showApps = icon instanceof ShowAppsIcon;
        if (showApps ? !this._settings.get_boolean('show-apps-enabled') : !icon?.running)
            return Clutter.EVENT_PROPAGATE;

        const up = this._isUp(event);
        if (up === null) return Clutter.EVENT_STOP;
        const now = GLib.get_monotonic_time() / 1000;
        if (now - this._lastStep < this._settings.get_int('step-delay')) return Clutter.EVENT_STOP;
        this._lastStep = now;
        this._clearHalo();
        if (showApps) this._step('*', this._allWindows(), up, true);
        else this._step(icon.app.get_id(), this._appWindows(icon), up, false);
        return Clutter.EVENT_STOP;
    }

    // An app icon (only those of Ubuntu Dock and Dash to Dock have
    // getInterestingWindows) or the Show Apps button.
    _dockIconAt(event) {
        for (let actor = global.stage.get_event_actor(event); actor; actor = actor.get_parent()) {
            if (actor instanceof ShowAppsIcon ||
                (actor.app && typeof actor.getInterestingWindows === 'function')) return actor;
        }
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

    // In creation order.
    _appWindows(icon) {
        return icon.getInterestingWindows()
            .sort((a, b) => a.get_stable_sequence() - b.get_stable_sequence());
    }

    // Those of the current workspace, from front to back.
    _allWindows() {
        const types = [Meta.WindowType.NORMAL, Meta.WindowType.DIALOG];
        const workspace = global.workspace_manager.get_active_workspace();
        return global.display.sort_windows_by_stacking(workspace.list_windows()
            .filter(w => !w.skip_taskbar && types.includes(w.get_window_type()) && w.can_minimize()))
            .reverse();
    }

    _step(key, current, up, all) {
        let windows = syncOrder(this._orders.get(key) ?? [], current);
        // If the user moved to another window by other means, start with it.
        const focused = windows.find(w => w.has_focus());
        if (focused && focused !== this._lastActivated) windows = rotateTo(windows, focused);

        const plan = planScroll(windows.map(w => ({
            minimized: w.minimized,
            focused: w.has_focus(),
            recent: w.get_user_time(),
        })), up, all);
        const [activate, minimize, lead] =
            [plan.activate, plan.minimize, plan.lead].map(i => i === null ? null : windows[i]);
        this._orders.set(key, lead ? rotateTo(windows, lead) : windows);

        // Activate first: otherwise the focus would jump to another app for a moment.
        if (activate) this._bringToFront(activate);
        if (minimize?.can_minimize()) minimize.minimize();
        if (activate || minimize) this._lastActivated = activate;
    }

    _bringToFront(window) {
        if (this._settings.get_boolean('halo-enabled')) {
            if (window.minimized) this._showHaloWhenRestored(window);
            else this._showHalo(window);
        }
        Main.activateWindow(window);
    }

    _clearHalo() {
        if (this._restoreId) GLib.source_remove(this._restoreId);
        this._restoreId = 0;
        this._halo?.destroy();
    }

    // Restore animations are effects or transitions that go away on their own
    // without notice, so wait until no new one is left.
    _showHaloWhenRestored(window) {
        const actor = window.get_compositor_private();
        if (!actor) return;
        const before = new Set(actor.get_effects());
        const start = GLib.get_monotonic_time() / 1000;
        this._restoreId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, RESTORE_POLL_MS, () => {
            const elapsed = GLib.get_monotonic_time() / 1000 - start;
            // A window closed in the meantime no longer has its actor.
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

    // Returns 'r, g, b'.
    _haloColor(window) {
        if (this._settings.get_string('halo-color-source') === 'app') {
            const app = Shell.WindowTracker.get_default().get_window_app(window);
            const color = app && this._appColor(app);
            if (color) return color.join(', ');
        }
        const [, color] = Cogl.Color.from_string(this._settings.get_string('halo-color'));
        return `${color.red}, ${color.green}, ${color.blue}`;
    }

    _appColor(app) {
        const id = app.get_id();
        if (!this._appColors.has(id)) this._appColors.set(id, this._readIconColor(app.get_icon()));
        return this._appColors.get(id);
    }

    _readIconColor(gicon) {
        if (!gicon) return null;
        try {
            const pixbuf = this._iconTheme
                .lookup_by_gicon(gicon, ICON_SIZE, St.IconLookupFlags.FORCE_SIZE)?.load_icon();
            return pixbuf ? dominantColor(pixbuf.get_pixels(), {
                width: pixbuf.get_width(),
                height: pixbuf.get_height(),
                rowstride: pixbuf.get_rowstride(),
                channels: pixbuf.get_n_channels(),
            }) : null;
        } catch (error) {
            // Missing or damaged icon file.
            console.warn(`Dock Scroll: could not read an app icon: ${error.message}`);
            return null;
        }
    }

    _showHalo(window) {
        const actor = window.get_compositor_private();
        if (!actor) return;

        const color = this._haloColor(window);
        const peak = Math.round(255 * this._settings.get_int('halo-intensity') / 100);
        const duration = this._settings.get_int('halo-duration');
        const frame = window.get_frame_rect();
        const area = window.get_work_area_current_monitor();
        // A window that fills the screen leaves no room outside: glow inwards.
        const inside = frame.width >= area.width && frame.height >= area.height;
        const grow = inside ? 0 : HALO_BORDER;
        const halo = new St.Widget({
            x: frame.x - actor.x - grow,
            y: frame.y - actor.y - grow,
            width: frame.width + 2 * grow,
            height: frame.height + 2 * grow,
            opacity: 0,
            style: `border: ${HALO_BORDER}px solid rgba(${color}, 0.95);${
                inside ? '' : `border-radius: 15px; box-shadow: 0 0 ${HALO_GLOW}px 10px rgba(${color}, 0.75);`}`,
        });
        halo.connect('destroy', () => {
            if (this._halo === halo) this._halo = null;
        });
        this._halo = halo;
        // It lives inside the window to follow it regardless of the stacking.
        if (inside) {
            this._addInnerGlow(halo, color);
            actor.add_child(halo);
        } else {
            actor.insert_child_at_index(halo, 0);
        }
        halo.ease({
            opacity: peak,
            duration: duration * HALO_FADE_IN_SHARE,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => halo.ease({
                opacity: 0,
                duration: duration * (1 - HALO_FADE_IN_SHARE),
                mode: Clutter.AnimationMode.EASE_IN_OUT_QUAD,
                onComplete: () => halo.destroy(),
            }),
        });
    }

    // One gradient per edge, because inset shadows in St tint the whole window.
    _addInnerGlow(halo, color) {
        const {width, height} = halo;
        const strip = (x, y, w, h, direction, from, to) => halo.add_child(new St.Widget({
            x, y, width: w, height: h,
            style: `background-gradient-direction: ${direction};` +
                `background-gradient-start: rgba(${color}, ${from});` +
                `background-gradient-end: rgba(${color}, ${to});`,
        }));
        strip(0, 0, width, HALO_GLOW, 'vertical', 0.6, 0);
        strip(0, height - HALO_GLOW, width, HALO_GLOW, 'vertical', 0, 0.6);
        strip(0, 0, HALO_GLOW, height, 'horizontal', 0.6, 0);
        strip(width - HALO_GLOW, 0, HALO_GLOW, height, 'horizontal', 0, 0.6);
    }
}
