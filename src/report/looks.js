// The still half of the report: type, color, buttons, shape.
import { clean } from '../css.js';
import { gap, over } from '../color.js';
import { esc, head, times } from './parts.js';

export const typeSection = ({ type }) => `<section class="wrap" id="type">${head('Type.', 'Every size the page really uses, biggest first.')}
	<ul class="rows">${type.map((t) => `<li><div class="meta"><strong>${esc(t.name)}</strong><small>${t.size}${t.lineHeight ? ` / ${t.lineHeight}` : ''} px, weight ${t.weight}${t.letterSpacing ? `, ${t.letterSpacing} px spacing` : ''}</small><small>${esc(t.family.split(',')[0].replace(/["']/g, ''))}</small></div><p class="text-${t.name} sample">${esc(t.sample || t.name)}</p></li>`).join('')}</ul>
	<p class="note">If you don’t have a font installed, its samples show in a fallback.</p></section>`;

export const colorSection = ({ colors }) => `<section class="wrap" id="color">${head('Color.', 'Near matches are merged. Select one to copy it.')}
	<div class="grid four">${colors.map((c) => `<button type="button" class="cell swatch" data-copy="${c.value}"><i style="background:linear-gradient(${c.value},${c.value}),${colors[0].value}"></i><strong>${esc(c.name)}</strong><code>${c.value}</code></button>`).join('')}</div></section>`;

const STATES = [['Rest', null], ['Hover', 'hover'], ['Pressed', 'active'], ['Focus', 'focus']];
const inline = (css) => esc(Object.entries(css).map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${clean(value)}`).join(';'));

export function buttonSection({ buttons, colors }) {
	if (!buttons.length) return `<section class="wrap" id="buttons">${head('No buttons found.', 'Nothing on the page has a button’s shape and paint.')}</section>`;
	const base = colors[0].value;
	// Some buttons sit on a darker or lighter part of the site. Show those where they can be read.
	const readable = (css, under) => {
		if (!/^#/.test(css.color) || css.backgroundImage !== 'none') return 1;
		const fill = /^#/.test(css.backgroundColor) ? over(css.backgroundColor, under) : under;
		return gap(over(css.color, fill), fill);
	};
	const ground = ({ css, states }) => {
		const worst = (under) => Math.min(...[{}, ...Object.values(states)].map((state) => readable({ ...css, ...state }, under)));
		if (worst(base) >= 0.25) return base;
		return [base, '#111111', '#ffffff'].sort((a, b) => worst(b) - worst(a))[0];
	};
	const icon = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="5"/></svg>';
	return `<section class="wrap" id="buttons">${head('Buttons.', 'The first one in each row is live. Hover it, press it, tab to it.')}
		<ul class="rows">${buttons.map((b) => {
			const face = b.label ? esc(b.label) : icon;
			const same = STATES.slice(1).filter(([, key]) => !Object.keys(b.states[key] ?? {}).length).map(([label]) => label.toLowerCase());
			return `<li><div class="meta"><strong>${esc(b.name)}</strong><small>Used ${times(b.uses)}</small>${same.length ? `<small>No change found on ${same.join(', ')}</small>` : ''}</div>
				<div class="states" style="background:${ground(b)}" tabindex="0" role="region" aria-label="${esc(b.name)} states">${STATES.map(([label, key]) => `<figure><div>${key ? `<span class="button-${b.name}" style="${inline(b.states[key] ?? {})}" aria-hidden="true">${face}</span>` : `<button type="button" class="button-${b.name}"${b.label ? '' : ' aria-label="Icon button"'}>${face}</button>`}</div><figcaption>${key ? label : 'Live'}</figcaption></figure>`).join('')}</div></li>`;
		}).join('')}</ul></section>`;
}

export function shapeSection({ radii, spaces, shadows, colors }) {
	const widest = Math.max(1, ...spaces.map((s) => s.value));
	return `<section class="wrap" id="shape">${head('Shape.', 'Corners, gaps and shadows.')}
		${radii.length ? `<div class="bar"><h3>Corners</h3></div><div class="grid four">${radii.map((r) => `<div class="cell"><i class="corner" style="border-top-left-radius:${Math.min(r.value, 64)}px"></i><strong>${r.name}</strong><small>${r.name === 'full' ? 'Fully round' : `${r.value} px`}</small></div>`).join('')}</div>` : ''}
		${spaces.length ? `<div class="bar"><h3>Spacing</h3></div><ul class="spaces">${spaces.map((s) => `<li><span>${s.value} px</span><i style="width:${(s.value / widest) * 100}%"></i></li>`).join('')}</ul>` : ''}
		${shadows.length ? `<div class="bar"><h3>Shadows</h3></div><div class="grid four">${shadows.map((s) => `<div class="cell"><div class="ground" style="background:${colors[0].value}"><i style="background:${colors[0].value};box-shadow:${esc(clean(s.value))}"></i></div><strong>shadow-${s.name}</strong><small>Used ${times(s.uses)}</small></div>`).join('')}</div>` : ''}
	</section>`;
}
