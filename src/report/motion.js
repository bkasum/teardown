// The motion half of the report: durations, curves, transitions, keyframes.
import { bezier } from '../motion.js';
import { clean } from '../css.js';
import { esc, head, play, times } from './parts.js';

/** Points along a curve, from 0 to 1. Handles cubic-bezier, linear() and steps(). */
function trace({ value, points }) {
	const xs = Array.from({ length: 41 }, (_, i) => i / 40);
	if (points) return xs.map((x) => [x, bezier(points, x)]);
	if (!/^linear\(/.test(value)) return [[0, 0], [1, 0], [1, 1]];
	const stops = value.slice(7, -1).split(',').map((stop) => {
		const [y, x] = stop.trim().split(/\s+/);
		return [x ? parseFloat(x) / 100 : null, parseFloat(y)];
	});
	return stops.map(([x, y], i) => [x ?? i / (stops.length - 1), y]);
}

const durations = ({ durations, others }) => `
	<div class="bar"><h3>Durations</h3>${play('race', 'Play all together')}</div>
	<ul class="lanes" id="race">${durations.map((d) => `
		<li class="lane" data-ms="${d.ms}"><strong>${esc(d.name)}</strong><span>${d.ms} ms</span><i class="track"><b></b></i><small>${d.uses ? `Used ${times(d.uses)}` : 'In its CSS, not seen in use'}</small></li>`).join('')}
	</ul>
	${others.length ? `<p class="note">Also seen, less often: ${others.join(', ')} ms. Most of these could snap to a token above.</p>` : ''}`;

const curves = ({ eases }) => `
	<div class="bar"><h3>Curves</h3><p>Select one to play it, slowed to 900 ms so you can see the shape.</p></div>
	<div class="grid three">${eases.map((e) => {
		const line = trace(e).map(([x, y]) => `${(x * 100).toFixed(1)} ${(70 - y * 60).toFixed(1)}`).join('L');
		return `<button type="button" class="cell curve" data-ease="${esc(clean(e.value))}"><svg viewBox="0 -8 100 80" aria-hidden="true"><path class="axis" d="M0 10H100M0 70H100"/><path d="M${line}"/></svg><strong>${esc(e.name)}</strong><code>${esc(e.value.length > 60 ? `${e.value.slice(0, 57)}...` : e.value)}</code><small>${e.uses ? `Used ${times(e.uses)}` : 'In its CSS, not seen in use'}</small><i class="track"><b></b></i></button>`;
	}).join('')}</div>`;

const recipes = ({ recipes, durations, eases }) => recipes.length ? `
	<div class="bar"><h3>Transitions</h3><p>What changes, and how.</p></div>
	<div class="scroll" tabindex="0" role="region" aria-label="Transitions"><table><thead><tr><th>Changes</th><th>Duration</th><th>Curve</th><th>On</th><th>Used</th></tr></thead><tbody>${recipes.map((r) => {
		const list = r.properties.split(', ');
		const what = list.length > 4 ? `${list.slice(0, 4).join(', ')} and ${list.length - 4} more` : list.join(', ');
		const time = durations.find((d) => d.ms === r.ms)?.name;
		return `<tr><td>${esc(what)}</td><td>${time ? `${esc(time)}, ` : ''}${r.ms} ms</td><td>${esc(eases.find((e) => e.value === r.easing)?.name ?? r.easing)}</td><td>${esc(r.on.join(', '))}</td><td>${times(r.uses)}</td></tr>`;
	}).join('')}</tbody></table></div>` : '';

const keyframes = ({ keyframes }) => keyframes.length ? `
	<div class="bar"><h3>Keyframes</h3><p>The site's own keyframes, played on a plain block.</p></div>
	<div class="grid three">${keyframes.map((k, i) => {
		const note = k.scroll ? 'Tied to scroll. Played here over 1000 ms' : !k.running ? 'In its CSS, not seen playing. Played here over 600 ms' : `${k.ms} ms, ${k.easing}${k.loops ? ', loops' : ''}`;
		return `<div class="cell"><div class="stage"><span class="actor" data-frames="kf-${i}" data-ms="${k.ms ?? (k.scroll ? 1000 : 600)}" data-ease="${esc(clean(k.easing))}" data-runs="${k.loops ? 3 : 1}"></span></div><div class="line"><strong>${esc(k.name)}</strong>${play('', 'Play', `Play ${esc(k.name)}`)}</div><small>${esc(note)}</small></div>`;
	}).join('')}</div>` : '';

export function motionSection({ motion }) {
	const { facts } = motion;
	if (!motion.durations.length && !motion.keyframes.length) return `<section class="wrap" id="motion">${head('No motion found.', 'Nothing in the CSS moves, and no script used the browser’s animation API.')}</section>`;
	const loose = facts.all ? ` ${times(facts.all, 'transition')} use “all”, which also animates changes nobody planned.` : '';
	const summary = facts.total ? `${facts.quick}% of the motion found here finishes within 300 ms.${loose}` : 'Only keyframes were found.';
	return `<section class="wrap" id="motion">${head('Motion.', esc(summary))}
		${motion.durations.length ? durations(motion) : ''}${motion.eases.length ? curves(motion) : ''}${recipes(motion)}${keyframes(motion)}
		<p class="note">Read from the CSS and the browser’s animation API. Motion run by a library bundled into the site’s own code, such as GSAP, can’t be seen from outside.</p>
	</section>`;
}
