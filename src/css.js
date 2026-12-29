// The system as a stylesheet: variables, text classes, button classes, keyframes.

/** Page data never gets to close a rule, open a tag or load a file. */
export const clean = (value) => String(value).replace(/url\([^)]*\)/gi, 'none').replace(/\/\*|\*\/|[;{}<>\\]/g, '');
/** A font stack that never falls back to Times when the site's font is missing. */
const stack = (family) => (/(serif|monospace|system-ui)\s*$/.test(clean(family)) ? clean(family) : `${clean(family)}, ${/mono/i.test(family) ? 'monospace' : 'sans-serif'}`);
const kebab = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const block = (selector, lines) => `${selector} {\n${lines.map((line) => `\t${line};`).join('\n')}\n}`;

export function variables(system) {
	const { motion, colors, radii, spaces, shadows } = system;
	return block(':root', [
		...motion.durations.map((d) => `--duration-${d.name}: ${d.ms}ms`),
		...motion.eases.map((e) => `--ease-${e.name}: ${clean(e.value)}`),
		...colors.map((c) => `--color-${c.name}: ${c.value}`),
		...radii.map((r) => `--radius-${r.name}: ${r.value}px`),
		...spaces.map((s) => `--space-${s.name}: ${s.value}px`),
		...shadows.map((s) => `--shadow-${s.name}: ${clean(s.value)}`)
	]);
}

export const textRules = ({ type }) => type.map((t) => block(`.text-${t.name}`, [
	`font: ${t.weight} ${t.size}px/${t.lineHeight ? `${t.lineHeight}px` : 'normal'} ${stack(t.family)}`,
	`letter-spacing: ${t.letterSpacing ? `${Math.round((t.letterSpacing / t.size) * 1000) / 1000}em` : 'normal'}`,
	...(t.transform === 'none' ? [] : [`text-transform: ${clean(t.transform)}`])
])).join('\n');

const EMPTY = { backgroundImage: 'none', boxShadow: 'none', opacity: '1', transform: 'none', scale: 'none', textDecorationLine: 'none', outline: 'none', outlineOffset: '0px', letterSpacing: 'normal' };
const split = (list) => list.split(/,(?![^()]*\))/).map((part) => part.trim());

function transition({ motion }, { properties, durations, easings }) {
	const times = split(durations), curves = split(easings);
	const parts = split(properties).map((property, i) => {
		const ms = Math.round(parseFloat(times[i % times.length]) * 1000);
		const curve = curves[i % curves.length];
		const time = motion.durations.find((d) => d.ms === ms);
		const ease = motion.eases.find((e) => e.value === curve);
		return ms && property !== 'none' ? `${clean(property)} ${time ? `var(--duration-${time.name})` : `${ms}ms`} ${ease ? `var(--ease-${ease.name})` : clean(curve)}` : null;
	});
	return parts.filter(Boolean).join(', ');
}

const lines = (css, all) => Object.entries(css).filter(([key, value]) => all || EMPTY[key] !== value).map(([key, value]) => `${kebab(key)}: ${key === 'fontFamily' ? stack(value) : clean(value)}`);

export const buttonRules = (system) => system.buttons.map((button) => {
	const name = `.button-${button.name}`;
	const moves = transition(system, button.transition);
	const square = button.label ? [] : [`width: ${button.width}px`];
	const rules = [block(name, ['display: inline-flex', 'align-items: center', 'justify-content: center', 'box-sizing: border-box', ...square, ...lines(button.css), 'cursor: pointer', ...(moves ? [`transition: ${moves}`] : [])])];
	for (const [state, selector] of [['hover', ':hover'], ['active', ':active'], ['focus', ':focus-visible']]) {
		const css = lines(button.states[state] ?? {}, true);
		if (css.length) rules.push(block(name + selector, css));
	}
	return rules.join('\n');
}).join('\n\n');

/** Keyframes come from the browser's own parser, so the braces balance. Only the name changes. */
export const keyframe = (frame, name) => `@keyframes ${name} ${frame.css.slice(frame.css.indexOf('{')).replace(/url\([^)]*\)/gi, 'none').replace(/[<\\]/g, '').replace(/\n\s*/g, '\n\t').replace(/\s*\}$/, '\n}')}`;

export function buildCss(system) {
	const reduced = '@media (prefers-reduced-motion: reduce) {\n\t[class^="button-"] {\n\t\ttransition-duration: 1ms;\n\t}\n}';
	return [
		`/* Measured from ${clean(system.url)} on ${system.date} with Teardown. Names are guesses: rename them by meaning. */`,
		variables(system),
		textRules(system),
		buttonRules(system),
		system.motion.keyframes.map((frame) => keyframe(frame, frame.name)).join('\n'),
		reduced
	].filter(Boolean).join('\n\n') + '\n';
}
