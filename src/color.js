// Small color helpers. Everything is #rrggbb or #rrggbbaa by the time it gets here.

/** Channels from 0 to 1, with alpha last. */
export const channels = (hex) => [1, 3, 5, 7].map((i) => (hex.length > i ? parseInt(hex.slice(i, i + 2), 16) / 255 : 1));

/** What a see-through color looks like on top of a solid one. */
export function over(hex, base) {
	const [r, g, b, a] = channels(hex);
	const under = channels(base);
	return `#${[r, g, b].map((c, i) => Math.round((c * a + under[i] * (1 - a)) * 255).toString(16).padStart(2, '0')).join('')}`;
}

export function oklab(hex) {
	const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** How different two colors look. Below 0.02 is hard to see. */
export const gap = (a, b) => Math.hypot(...oklab(a).map((c, i) => c - oklab(b)[i]), channels(a)[3] - channels(b)[3]);
export const chroma = (hex) => Math.hypot(...oklab(hex).slice(1));

/** rgb() and friends from computed styles. Returns null for anything it can't read. */
export function toHex(color) {
	if (/^#/.test(color)) return color;
	const pair = (n) => Math.round(Math.min(1, Math.max(0, n)) * 255).toString(16).padStart(2, '0');
	const numbers = (color.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
	let rgb, a = 1;
	if (/^rgba?\(/.test(color)) [rgb, a = 1] = [numbers.slice(0, 3).map((n) => n / 255), numbers[3]];
	else if (/^color\(srgb /.test(color)) [rgb, a = 1] = [numbers.slice(0, 3), numbers[3]];
	else return null;
	return a === 0 ? null : `#${rgb.map(pair).join('')}${a < 0.995 ? pair(a) : ''}`;
}
