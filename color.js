// SPDX-License-Identifier: GPL-3.0-or-later

const HUE_BINS = 36;
const MIN_COLORED_SHARE = 0.05;

function toHsv(r, g, b) {
    const max = Math.max(r, g, b);
    const delta = max - Math.min(r, g, b);
    let hue = 0;
    if (delta > 0) {
        if (max === r) hue = ((g - b) / delta + 6) % 6;
        else if (max === g) hue = (b - r) / delta + 2;
        else hue = (r - g) / delta + 4;
    }
    return [hue * 60, max ? delta / max : 0, max / 255];
}

function toRgb(hue, saturation, value) {
    const channel = n => {
        const k = (n + hue / 60) % 6;
        return Math.round(255 * value * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1))));
    };
    return [channel(5), channel(3), channel(1)];
}

// Most prominent hue of an icon as a bright [r, g, b], or null if the icon is
// practically colorless. `pixels` are 8-bit RGB or RGBA rows.
export function dominantColor(pixels, {width, height, rowstride, channels}) {
    const bins = Array.from({length: HUE_BINS}, () => ({weight: 0, x: 0, y: 0, saturation: 0}));
    let visible = 0;
    let colored = 0;
    for (let row = 0; row < height; row++) {
        for (let col = 0; col < width; col++) {
            const i = row * rowstride + col * channels;
            const alpha = channels === 4 ? pixels[i + 3] / 255 : 1;
            if (alpha < 0.5) continue;
            visible++;
            const [hue, saturation, value] = toHsv(pixels[i], pixels[i + 1], pixels[i + 2]);
            if (saturation < 0.25 || value < 0.2) continue;
            colored++;
            const weight = saturation * value * alpha;
            const bin = bins[Math.floor(hue / 360 * HUE_BINS) % HUE_BINS];
            bin.weight += weight;
            bin.saturation += weight * saturation;
            // Hues are averaged as vectors, because red sits at both 0 and 360.
            bin.x += weight * Math.cos(hue * Math.PI / 180);
            bin.y += weight * Math.sin(hue * Math.PI / 180);
        }
    }
    if (!visible || colored / visible < MIN_COLORED_SHARE) return null;

    // Each bin counts with its neighbors, so a hue split in two is not missed.
    const groups = bins.map((bin, i) => {
        const near = [bins.at(i - 1), bin, bins[(i + 1) % HUE_BINS]];
        const sum = key => near.reduce((total, b) => total + b[key], 0);
        return {weight: sum('weight'), x: sum('x'), y: sum('y'), saturation: sum('saturation')};
    });
    const best = groups.reduce((a, b) => b.weight > a.weight ? b : a);
    const hue = (Math.atan2(best.y, best.x) * 180 / Math.PI + 360) % 360;
    const saturation = Math.min(0.9, Math.max(0.55, best.saturation / best.weight));
    return toRgb(hue, saturation, 1);
}
