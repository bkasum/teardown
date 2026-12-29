// Runs inside the page. Everything it needs has to live inside the function.

/** Installed before the page loads, to catch animations started from JavaScript. */
export function record() {
	const calls = (window.__teardown = []);
	const original = Element.prototype.animate;
	Element.prototype.animate = function (frames, options) {
		try {
			const o = typeof options === 'number' ? { duration: options } : (options ?? {});
			if (calls.length < 500) calls.push({ duration: Number(o.duration) || 0, easing: String(o.easing ?? 'linear'), properties: Array.isArray(frames) ? [...new Set(frames.flatMap(Object.keys))] : Object.keys(frames ?? {}) });
		} catch {}
		return original.apply(this, arguments);
	};
}

export function probe(sheets) {
	const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
	const seen = new Map();
	/** Any CSS color as #rrggbb, or #rrggbbaa when it is see-through. */
	const hex = (color) => {
		if (seen.has(color)) return seen.get(color);
		let rgba = /^rgba?\(/.test(color) ? color.match(/[\d.]+/g).map(Number) : null;
		if (!rgba) {
			canvas.clearRect(0, 0, 1, 1);
			canvas.fillStyle = '#000';
			canvas.fillStyle = color;
			canvas.fillRect(0, 0, 1, 1);
			const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
			rgba = [r, g, b, a / 255];
		}
		const [r, g, b, a = 1] = rgba;
		const pair = (n) => Math.round(n).toString(16).padStart(2, '0');
		const out = a === 0 ? null : `#${pair(r)}${pair(g)}${pair(b)}${a < 0.995 ? pair(a * 255) : ''}`;
		seen.set(color, out);
		return out;
	};
	const tally = () => {
		const map = new Map();
		return { add: (key, n = 1) => key && map.set(key, (map.get(key) ?? 0) + n), list: () => [...map].map(([value, uses]) => ({ value, uses: Math.round(uses) })).sort((a, b) => b.uses - a.uses) };
	};
	/** Split on commas that are not inside brackets. */
	const split = (value) => value.split(/,(?![^()]*\))/).map((part) => part.trim());
	const seconds = (value) => Math.round(parseFloat(value) * (value.endsWith('ms') ? 1 : 1000));

	const fills = tally(), texts = tally(), borders = tally(), radii = tally(), shadows = tally(), spaces = tally();
	const type = new Map(), transitions = new Map(), animations = new Map();
	const visible = [...document.body.querySelectorAll('*')].filter((el) => !el.closest('svg svg, script, style, noscript, template') && el.checkVisibility({ visibilityProperty: true }));

	for (const el of visible.slice(0, 12000)) {
		const css = getComputedStyle(el);
		const box = el.getBoundingClientRect();
		const tag = el.localName;

		// Transitions are read even on faded-out elements: that is where reveals live.
		const times = split(css.transitionDuration).map(seconds);
		if (times.some(Boolean)) {
			const eases = split(css.transitionTimingFunction);
			const groups = new Map();
			split(css.transitionProperty).forEach((property, i) => {
				const ms = times[i % times.length];
				if (!ms || property === 'none') return;
				const key = `${ms}|${eases[i % eases.length]}`;
				groups.set(key, [...(groups.get(key) ?? []), property]);
			});
			for (const [key, properties] of groups) {
				const id = `${[...new Set(properties)].sort().join(', ')}|${key}`;
				const entry = transitions.get(id) ?? { uses: 0, tags: {} };
				entry.uses++;
				entry.tags[tag] = (entry.tags[tag] ?? 0) + 1;
				transitions.set(id, entry);
			}
		}
		for (const pseudo of [null, '::before', '::after']) {
			const style = pseudo ? getComputedStyle(el, pseudo) : css;
			if (style.animationName === 'none' || (pseudo && style.content === 'none')) continue;
			split(style.animationName).forEach((name, i) => {
				const at = (list) => split(list)[i % split(list).length];
				const key = [name, seconds(at(style.animationDuration)), at(style.animationTimingFunction), at(style.animationIterationCount)].join('|');
				animations.set(key, (animations.get(key) ?? 0) + 1);
			});
		}

		if (!box.width || !box.height || tag === 'svg' || el.closest('svg')) continue;
		fills.add(hex(css.backgroundColor), Math.min(box.width * box.height, innerWidth * innerHeight) / 1000);
		if (parseFloat(css.borderTopWidth) && css.borderTopStyle !== 'none') borders.add(hex(css.borderTopColor));
		if (css.boxShadow !== 'none') shadows.add(css.boxShadow);
		if (!css.borderRadius.includes(' ') && !css.borderRadius.includes('%')) radii.add(parseFloat(css.borderRadius) || null);
		for (const side of ['paddingTop', 'paddingLeft', 'rowGap', 'columnGap']) spaces.add(Math.round(parseFloat(css[side])) || null);

		const words = [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.data.trim()).join(' ').trim();
		if (!words) continue;
		texts.add(hex(css.color), words.length);
		const style = { family: css.fontFamily, size: parseFloat(css.fontSize), weight: Number(css.fontWeight), lineHeight: parseFloat(css.lineHeight) || null, letterSpacing: parseFloat(css.letterSpacing) || 0, transform: css.textTransform };
		const key = JSON.stringify(style);
		const entry = type.get(key) ?? { ...style, chars: 0, uses: 0, tags: {}, sample: '' };
		entry.chars += words.length;
		entry.uses++;
		entry.tags[tag] = (entry.tags[tag] ?? 0) + 1;
		if (words.length > entry.sample.length && entry.sample.length < 24) entry.sample = words.replace(/\s+/g, ' ').slice(0, 64);
		type.set(key, entry);
	}

	// The page background is whatever people actually see behind things, not what <body> claims.
	const behind = tally();
	for (let x = 0.03; x < 1; x += 0.047) {
		for (let y = 0.05; y < 1; y += 0.09) {
			const solid = document.elementsFromPoint(x * innerWidth, y * innerHeight).map((el) => hex(getComputedStyle(el).backgroundColor)).find((color) => color?.length === 7);
			behind.add(solid ?? '#ffffff');
		}
	}

	const keyframes = {}, vars = {};
	const walk = (rules) => {
		for (const rule of rules) {
			if (rule instanceof CSSKeyframesRule) keyframes[rule.name] = rule.cssText;
			else if (rule.selectorText && /^(:root|html|:host)\b/.test(rule.selectorText)) for (const name of rule.style) if (name.startsWith('--')) vars[name] = rule.style.getPropertyValue(name).trim();
			if (rule.cssRules && !(rule instanceof CSSKeyframesRule)) walk(rule.cssRules);
		}
	};
	const inline = [...document.querySelectorAll('style')].map((style) => style.textContent);
	for (const text of [...sheets, ...inline]) {
		try {
			const sheet = new CSSStyleSheet();
			sheet.replaceSync(text);
			walk(sheet.cssRules);
		} catch {}
	}

	const gsap = window.gsap?.globalTimeline?.getChildren?.(true, true, false).slice(0, 300).map((tween) => ({ duration: Math.round(tween.duration() * 1000), easing: String(tween.vars.ease ?? 'default') })) ?? null;
	return {
		title: document.title.slice(0, 120),
		background: behind.list()[0].value,
		fills: fills.list(), texts: texts.list(), borders: borders.list(), radii: radii.list(), shadows: shadows.list(), spaces: spaces.list(),
		type: [...type.values()],
		transitions: [...transitions].map(([key, entry]) => { const [properties, ms, easing] = key.split('|'); return { properties, ms: Number(ms), easing, ...entry }; }),
		animations: [...animations].map(([key, uses]) => { const [name, ms, easing, count] = key.split('|'); return { name, ms: Number(ms), easing, count, uses }; }),
		keyframes, vars, script: window.__teardown ?? [], gsap
	};
}
