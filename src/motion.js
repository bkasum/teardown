// Turns raw transitions and animations into duration tokens, curve tokens and recipes.

const NAMED = { ease: [0.25, 0.1, 0.25, 1], linear: [0, 0, 1, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1] };
const LADDER = [['base'], ['fast', 'base'], ['fast', 'base', 'slow'], ['instant', 'fast', 'base', 'slow'], ['instant', 'fast', 'base', 'slow', 'slowest']];

export const points = (easing) => NAMED[easing] ?? (/^cubic-bezier/.test(easing) ? easing.match(/-?[\d.]+/g).map(Number) : null);

export function bezier([x1, y1, x2, y2], time) {
	const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
	let low = 0, high = 1;
	for (let i = 0; i < 24; i++) {
		const mid = (low + high) / 2;
		if (at(x1, x2, mid) < time) low = mid;
		else high = mid;
	}
	return at(y1, y2, low);
}

/** Name a curve by what it does, not by what it is called. */
export function shape(easing) {
	if (/^linear\(/.test(easing)) return 'spring';
	if (/^steps?/.test(easing)) return 'steps';
	const p = points(easing);
	if (!p) return null;
	if (p[1] > 1 || p[3] > 1 || p[1] < 0 || p[3] < 0) return 'spring';
	const [early, half, late] = [0.2, 0.5, 0.8].map((t) => bezier(p, t));
	if (Math.abs(early - 0.2) < 0.02 && Math.abs(half - 0.5) < 0.02) return 'linear';
	if (easing === 'ease') return 'standard';
	if (half < 0.42) return 'in';
	if (early < 0.16 && late > 0.8) return 'in-out';
	return 'out';
}

const count = (entries) => {
	const map = new Map();
	for (const [key, uses] of entries) if (key) map.set(key, (map.get(key) ?? 0) + uses);
	return [...map].map(([value, uses]) => ({ value, uses })).sort((a, b) => b.uses - a.uses);
};

const slug = (name) => name.replace(/^--/, '').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const same = (a, b) => a && b && a.every((n, i) => Math.abs(n - b[i]) < 0.006);

/** Times and curves the site already named in its own CSS variables. */
function declared(vars = {}) {
	const times = [], curves = [];
	for (const [name, value] of Object.entries(vars)) {
		const short = slug(name).replace(/^(ds-)?(motion|duration|curve|ease|easing|speed|transition)-(?=.)/, '').replace(/^timing-(?=.)/, '').replace(/(?<=.)-(transition|duration|timing-function|easing)$/g, '').replace(/(?<=.)-(transition|duration)$/, '');
		if (/^[\d.]+m?s$/.test(value) && !/delay/i.test(name)) times.push({ name: short, ms: Math.round(parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)) });
		else if (/^(cubic-bezier|linear)\(/.test(value)) curves.push({ name: short, value: value.replace(/([(\s,])\.(\d)/g, '$10.$2').replace(/,\s*/g, ', '), points: points(value) });
	}
	return { times: times.filter((t) => t.ms >= 20), curves };
}

/** Same name twice gets a number, so no token overwrites another. */
function unique(entries) {
	const used = new Set();
	return entries.map((entry) => {
		let name = entry.name, n = 2;
		while (used.has(name)) name = `${entry.name}-${n++}`;
		used.add(name);
		return { ...entry, name };
	});
}

export function buildMotion(raw) {
	const own = declared(raw.vars);
	const animations = raw.animations.filter((a) => a.name !== 'none');
	const timed = animations.filter((a) => a.ms > 0);
	const loops = timed.filter((a) => a.count === 'infinite');
	const once = timed.filter((a) => a.count !== 'infinite');
	const script = (raw.script ?? []).filter((call) => call.duration >= 20 && call.duration < 20000);
	const gsap = (raw.gsap ?? []).filter((tween) => tween.duration >= 20 && tween.duration < 20000);

	// Loops and scroll-linked animations say nothing about how fast the interface answers.
	const all = [...raw.transitions, ...once, ...script.map((c) => ({ ms: Math.round(c.duration), easing: c.easing, uses: 1 })), ...gsap.map((t) => ({ ms: t.duration, easing: null, uses: 1 }))].filter((entry) => entry.ms >= 20);
	const times = count(all.map((entry) => [entry.ms, entry.uses]));
	const kept = times.slice(0, 5).sort((a, b) => a.value - b.value);
	const named = kept.map((time, i) => ({ name: own.times.find((t) => t.ms === time.value)?.name ?? LADDER[kept.length - 1][i], ms: time.value, uses: time.uses }));
	const spare = own.times.filter((t, i, list) => !kept.some((k) => k.value === t.ms) && list.findIndex((o) => o.ms === t.ms) === i).slice(0, 5);
	const durations = unique([...named, ...spare.map((t) => ({ ...t, uses: 0 }))]).sort((a, b) => a.ms - b.ms);

	const found = count(all.map((entry) => [entry.easing, entry.uses])).flatMap(({ value, uses }) => {
		const kind = shape(value);
		if (!kind) return [];
		return [{ name: own.curves.find((c) => same(c.points, points(value)))?.name ?? kind, kind, value, points: points(value), uses }];
	}).slice(0, 6);
	const extra = own.curves.filter((c) => !found.some((f) => same(f.points, c.points))).slice(0, Math.max(0, 6 - found.length));
	const eases = unique([...found, ...extra.map((c) => ({ ...c, kind: shape(c.value), uses: 0 }))]);

	const recipes = [...raw.transitions].sort((a, b) => b.uses - a.uses).slice(0, 8).map((t) => ({ properties: t.properties, ms: t.ms, easing: t.easing, uses: t.uses, on: Object.entries(t.tags).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([tag]) => tag) }));
	const short = (name) => slug(name.replace(/^_?(?=[a-z]*[A-Z0-9])[\w-]{4,6}_(G_)?(?=.)/, '')) || 'animation';
	const running = new Map(animations.filter((a) => raw.keyframes[a.name]).map((a) => [a.name, { ms: a.ms || null, easing: a.easing, loops: a.count === 'infinite', scroll: !a.ms, running: true }]));
	// Fill the gaps with keyframes the stylesheet defines but nothing played while we looked.
	for (const [name, css] of Object.entries(raw.keyframes)) if (running.size < 6 && !running.has(name) && !/var\(/.test(css)) running.set(name, { ms: null, easing: 'ease', loops: false, scroll: false, running: false });
	const keyframes = unique([...running].slice(0, 9).map(([name, entry]) => ({ name: short(name), ...entry, css: raw.keyframes[name] })));

	const total = all.reduce((sum, entry) => sum + entry.uses, 0);
	const share = (test) => (total ? Math.round((all.filter(test).reduce((sum, entry) => sum + entry.uses, 0) / total) * 100) : 0);
	return {
		durations, eases, recipes, keyframes,
		others: times.slice(5).map((time) => time.value).sort((a, b) => a - b).slice(0, 12),
		facts: { total, quick: share((e) => e.ms <= 300), all: raw.transitions.filter((t) => /\ball\b/.test(t.properties)).reduce((sum, t) => sum + t.uses, 0), loops: loops.length, scroll: animations.filter((a) => !a.ms).length, script: script.length, gsap: gsap.length, defined: Object.keys(raw.keyframes).length }
	};
}
