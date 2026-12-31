// SPDX-License-Identifier: GPL-3.0-or-later

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences, gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class DockScrollPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        page.add(this._scrollingGroup(settings));
        page.add(this._haloGroup(settings));
        window.add(page);
    }

    _scrollingGroup(settings) {
        const group = new Adw.PreferencesGroup({title: _('Scrolling')});
        group.add(this._switchRow(settings, 'show-apps-enabled', {
            title: _('Every window on Show Apps'),
            subtitle: _('Scroll over the Show Apps button to go through the windows of all apps'),
        }));
        group.add(this._spinRow(settings, 'step-delay', 10, {
            title: _('Pause between windows'),
            subtitle: _('In milliseconds. Lower is faster'),
        }));
        return group;
    }

    _haloGroup(settings) {
        const group = new Adw.PreferencesGroup({
            title: _('Halo'),
            description: _('Highlights the window that comes to the front'),
        });
        const rows = [
            this._colorSourceRow(settings),
            this._colorRow(settings),
            this._spinRow(settings, 'halo-intensity', 5, {
                title: _('Intensity'),
                subtitle: _('As a percentage'),
            }),
            this._spinRow(settings, 'halo-duration', 50, {
                title: _('Duration'),
                subtitle: _('In milliseconds'),
            }),
        ];
        group.add(this._switchRow(settings, 'halo-enabled', {title: _('Show halo')}));
        for (const row of rows) {
            settings.bind('halo-enabled', row, 'sensitive', Gio.SettingsBindFlags.GET);
            group.add(row);
        }
        return group;
    }

    _switchRow(settings, key, properties) {
        const row = new Adw.SwitchRow(properties);
        settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
        return row;
    }

    _spinRow(settings, key, step, properties) {
        const [min, max] = settings.settings_schema.get_key(key).get_range().recursiveUnpack()[1];
        const row = new Adw.SpinRow({
            ...properties,
            adjustment: new Gtk.Adjustment({
                lower: min, upper: max, step_increment: step, page_increment: step * 5,
            }),
        });
        settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
        return row;
    }

    _colorSourceRow(settings) {
        // In the order of the enum in the schema.
        const row = new Adw.ComboRow({
            title: _('Color'),
            model: Gtk.StringList.new([_('From each app’s icon'), _('Custom')]),
            selected: settings.get_enum('halo-color-source'),
        });
        row.connect('notify::selected', () => settings.set_enum('halo-color-source', row.selected));
        return row;
    }

    _colorRow(settings) {
        const rgba = new Gdk.RGBA();
        rgba.parse(settings.get_string('halo-color'));
        const button = new Gtk.ColorDialogButton({
            dialog: new Gtk.ColorDialog({with_alpha: false}),
            rgba,
            valign: Gtk.Align.CENTER,
        });
        button.connect('notify::rgba', () => settings.set_string('halo-color', button.rgba.to_string()));
        const row = new Adw.ActionRow({
            title: _('Custom color'),
            subtitle: _('Also used for apps with a colorless icon'),
            activatable_widget: button,
        });
        row.add_suffix(button);
        return row;
    }
}
