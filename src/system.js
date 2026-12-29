// Raw measurements in, a small named system out.
import { chroma, gap, over, toHex } from './color.js';
import { buildMotion } from './motion.js';

const LIMIT = { colors: 14, type: 10, radii: 6, spaces: 10, shadows: 4, buttons: 8 };

function buildColors(raw, buttons) {
	const kept = [];
	const add = (value, name, uses) => {
		if (!value) return;
		const twin = kept.find((color) => gap(color.value, value) < 0.02);
		if (twin) twin.uses += uses;
		else if (kept.length < LIMIT.colors) kept.push({ name, value, uses });
	};
	const base = raw.background;
	const far = (color) => gap(over(color, base), base);
	const reads = raw.texts.filter((t) => far(t.value) > 0.25);
	const main = reads.slice(0, 3).sort((a, b) => far(b.value) - far(a.value))[0];
	add(base, 'background', raw.fills.find((f) => f.value === base)?.uses ?? 1);
	if (main) add(main.value, 'foreground', main.uses);
	const muted = reads.find((t) => t !== main && chroma(t.value) < 0.06 && gap(t.value, main.value) > 0.05);
	if (muted) add(muted.value, 'muted', muted.uses);
	if (raw.borders[0]) add(raw.borders[0].value, 'border', raw.borders[0].uses);
	const fill = buttons[0] && toHex(buttons[0].css.backgroundColor);
	if (fill) add(fill, 'primary', buttons[0].uses);
	const vivid = [...raw.fills, ...raw.texts].filter((c) => c.value.length === 7 && chroma(c.value) > 0.1).sort((a, b) => b.uses - a.uses)[0];
	if (vivid) add(vivid.value, 'accent', vivid.uses);
	raw.fills.slice(0, 7).forEach((c) => add(c.value, `surface-${kept.filter((k) => k.name.startsWith('surface')).length + 1}`, c.uses));
	raw.texts.slice(0, 8).forEach((c) => add(c.value, `text-${kept.filter((k) => k.name.startsWith('text')).length + 1}`, c.uses));
	return kept;
}

function buildType(raw) {
	const styles = raw.type.filter((t) => t.chars > 1 && t.size >= 9).sort((a, b) => b.chars - a.chars);
	const mono = (t) => /mono|code|courier/i.test(t.family.split(',')[0]);
	const body = styles.find((t) => t.size >= 14 && t.size <= 19 && !mono(t)) ?? styles[0];
	if (!body) return [];
	// One entry per size and weight: line height wobble is noise, not a style.
	const distinct = [];
	for (const style of [body, ...styles]) if (!distinct.some((d) => d.size === style.size && d.weight === style.weight && d.family === style.family)) distinct.push(style);
	const big = distinct.filter((t) => t.size > body.size * 1.15).sort((a, b) => b.size - a.size || b.weight - a.weight).slice(0, 5);
	const rest = distinct.filter((t) => t !== body && t.size <= body.size * 1.15).slice(0, LIMIT.type - 1 - big.length).sort((a, b) => b.size - a.size || b.weight - a.weight);
	const name = (t) => (mono(t) ? 'code' : t.size < body.size * 0.9 ? 'small' : 'label');
	const used = {};
	const label = (t, fixed) => {
		const root = fixed ?? name(t);
		used[root] = (used[root] ?? 0) + 1;
		return used[root] > 1 ? `${root}-${used[root]}` : root;
	};
	return [...big.map((t, i) => [`heading-${i + 1}`, t]), [label(body, 'body'), body], ...rest.map((t) => [label(t), t])].map(([title, t]) => ({ name: title, family: t.family, size: t.size, weight: t.weight, lineHeight: t.lineHeight, letterSpacing: Math.round(t.letterSpacing * 1000) / 1000, transform: t.transform, sample: t.sample.length < 64 ? t.sample : t.sample.replace(/\s+\S*$/, ''), uses: t.uses }));
}

const SKIP = new Set(['transitionProperty', 'transitionDuration', 'transitionTimingFunction']);
const CLEAR = /^rgba\(0, 0, 0, 0\)( 0px){4}$/;
/** Shadows without the invisible layers that frameworks stack up. */
export const trimShadow = (value) => value.split(/,(?![^()]*\))/).map((layer) => layer.trim()).filter((layer) => !CLEAR.test(layer)).join(', ') || 'none';

/** Computed styles minus anything that can't be seen. */
function tidy(css) {
	const { outlineStyle, outlineWidth, outlineColor, outlineOffset, borderTopWidth, borderTopStyle, borderTopColor, ...rest } = css;
	const outlined = outlineStyle !== 'none' && parseFloat(outlineWidth) > 0;
	const edged = borderTopStyle !== 'none' && parseFloat(borderTopWidth) > 0;
	return {
		...rest,
		transform: css.transform.replace(/^matrix\(([\d.]+), 0, 0, \1, 0, 0\)$/, 'scale($1)'),
		boxShadow: trimShadow(css.boxShadow),
		border: edged ? `${borderTopWidth} ${borderTopStyle} ${borderTopColor}` : 'none',
		outline: outlined ? `${outlineWidth} ${outlineStyle} ${outlineColor}` : 'none',
		outlineOffset: outlined ? outlineOffset : '0px'
	};
}
const changed = (shape, state) => {
	const rest = tidy(shape), now = tidy({ ...shape, ...state });
	return Object.fromEntries(Object.entries(now).filter(([key, value]) => !SKIP.has(key) && value !== rest[key]));
};
function buildButtons(raw) {
	const base = raw.background;
	const buttons = raw.buttons.map((button) => {
		const fill = toHex(button.shape.backgroundColor);
		return { ...button, loud: fill ? gap(over(fill, base), base) : 0, edge: parseFloat(button.shape.borderTopWidth) > 0 && button.shape.borderTopStyle !== 'none' };
	});
	const words = buttons.filter((b) => b.label);
	const icons = buttons.filter((b) => !b.label);
	words.sort((a, b) => b.loud * (1 + Math.log(b.uses)) - a.loud * (1 + Math.log(a.uses)));
	const used = {};
	const named = words.map((button, i) => {
		const root = i === 0 && button.loud > 0.2 ? 'primary' : button.loud > 0.2 ? 'solid' : button.edge ? 'outline' : button.loud > 0.01 ? 'soft' : 'ghost';
		used[root] = (used[root] ?? 0) + 1;
		return [used[root] > 1 ? `${root}-${used[root]}` : root, button];
	});
	named.push(...icons.map((button, i) => [i ? `icon-${i + 1}` : 'icon', button]));
	return named.slice(0, LIMIT.buttons).map(([name, { label, uses, width, shape, states }]) => ({
		name, label, uses, width,
		css: Object.fromEntries(Object.entries(tidy(shape)).filter(([key]) => !SKIP.has(key))),
		transition: { properties: shape.transitionProperty, durations: shape.transitionDuration, easings: shape.transitionTimingFunction },
		states: Object.fromEntries(Object.entries(states).map(([name, state]) => [name, changed(shape, state)]))
	}));
}

const RADII = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'];
export function buildSystem(raw) {
	const buttons = buildButtons(raw);
	const round = raw.radii.map((r) => ({ ...r, value: Math.round(r.value * 10) / 10 })).filter((r) => r.value < 100);
	const radii = round.slice(0, LIMIT.radii).sort((a, b) => a.value - b.value);
	const start = Math.max(0, Math.min(2, RADII.length - radii.length));
	const pill = raw.radii.filter((r) => r.value >= 100).reduce((sum, r) => sum + r.uses, 0);
	return {
		url: raw.url, title: raw.title, date: raw.date, scheme: raw.scheme,
		motion: buildMotion(raw),
		colors: buildColors(raw, buttons),
		type: buildType(raw),
		buttons,
		radii: [...radii.map((r, i) => ({ name: RADII[i + start], value: r.value, uses: r.uses })), ...(pill ? [{ name: 'full', value: 9999, uses: pill }] : [])],
		spaces: raw.spaces.filter((s) => s.uses > 1).slice(0, LIMIT.spaces).sort((a, b) => a.value - b.value).map((s) => ({ name: String(s.value), value: s.value, uses: s.uses })),
		shadows: raw.shadows.map((s) => ({ ...s, value: trimShadow(s.value) })).filter((s, i, list) => s.value !== 'none' && list.findIndex((o) => o.value === s.value) === i).slice(0, LIMIT.shadows).map((s, i) => ({ name: String(i + 1), value: s.value, uses: s.uses }))
	};
}
