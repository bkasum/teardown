// Finds the distinct buttons on a page, then asks Chrome to show each one hovered,
// pressed and focused. States are forced through DevTools, so nothing gets clicked.

const LOOKS = ['color', 'backgroundColor', 'backgroundImage', 'borderTopWidth', 'borderTopStyle', 'borderTopColor', 'borderRadius', 'boxShadow', 'opacity', 'transform', 'scale', 'textDecorationLine', 'outlineStyle', 'outlineWidth', 'outlineColor', 'outlineOffset'];
const SHAPE = ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'height', 'paddingLeft', 'paddingRight', 'transitionProperty', 'transitionDuration', 'transitionTimingFunction'];

function findButtons() {
	const groups = new Map();
	for (const el of document.querySelectorAll('button, a, [role="button"], input[type="submit"]')) {
		if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
		const css = getComputedStyle(el);
		const box = el.getBoundingClientRect();
		if (box.width < 24 || box.width > 420 || box.height < 24 || box.height > 88) continue;
		const painted = !/^rgba\(.*, 0\)$|^transparent$/.test(css.backgroundColor) || css.backgroundImage !== 'none' || (parseFloat(css.borderTopWidth) && css.borderTopStyle !== 'none') || css.boxShadow !== 'none';
		if (!painted) continue;
		const label = (el.innerText || el.value || '').replace(/\s+/g, ' ').trim().replace(/^(.+) \1$/, '$1');
		if (label.length > 36 || el.querySelector('img, video, h2, h3, p')) continue;
		if (label && parseFloat(css.paddingLeft) < 6) continue;
		const key = [css.backgroundColor, css.backgroundImage, css.color, css.borderTopColor, css.borderTopWidth, css.borderRadius, css.boxShadow, Math.round(box.height), css.fontSize, css.fontWeight, !label].join('|');
		const group = groups.get(key);
		if (group) group.uses++;
		else {
			const id = String(groups.size);
			el.setAttribute('data-teardown', id);
			groups.set(key, { id, label: label.slice(0, 36), uses: 1, width: Math.round(box.width) });
		}
	}
	return [...groups.values()].sort((a, b) => b.uses - a.uses);
}

/** Computed styles for one button, with every color as hex. */
const read = ([id, names]) => {
	const css = getComputedStyle(document.querySelector(`[data-teardown="${id}"]`));
	const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
	const hex = (color) => {
		canvas.clearRect(0, 0, 1, 1);
		canvas.fillStyle = color;
		canvas.fillRect(0, 0, 1, 1);
		const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
		return a ? `#${[r, g, b, ...(a < 254 ? [a] : [])].map((n) => n.toString(16).padStart(2, '0')).join('')}` : 'transparent';
	};
	return Object.fromEntries(names.map((name) => [name, /color$/i.test(name) ? hex(css[name]) : css[name]]));
};

export async function readButtons(page, limit = 10) {
	const found = (await page.evaluate(findButtons)).slice(0, limit);
	const client = await page.context().newCDPSession(page);
	await client.send('DOM.enable');
	await client.send('CSS.enable');
	const { root } = await client.send('DOM.getDocument', { depth: 0 });
	const buttons = [];
	for (const button of found) {
		try {
			const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-teardown="${button.id}"]` });
			const shape = await page.evaluate(read, [button.id, [...LOOKS, ...SHAPE]]);
			const settle = Math.min(700, 60 + Math.max(...shape.transitionDuration.split(',').map((time) => parseFloat(time) * 1000)));
			const states = {};
			for (const [state, forced] of [['hover', ['hover']], ['active', ['hover', 'active']], ['focus', ['focus', 'focus-visible']]]) {
				await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: forced });
				await page.waitForTimeout(settle);
				const now = await page.evaluate(read, [button.id, LOOKS]);
				states[state] = Object.fromEntries(Object.entries(now).filter(([name, value]) => value !== shape[name]));
			}
			await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
			// Some sites run hover from a script. Move the real pointer over those.
			if (!Object.keys(states.hover).length) {
				await page.hover(`[data-teardown="${button.id}"]`, { timeout: 800 }).catch(() => {});
				await page.waitForTimeout(settle);
				const now = await page.evaluate(read, [button.id, LOOKS]);
				states.hover = Object.fromEntries(Object.entries(now).filter(([name, value]) => value !== shape[name]));
				await page.mouse.move(0, 0);
			}
			buttons.push({ ...button, shape, states });
		} catch {
			// The page replaced this element while we were looking. Skip it.
		}
	}
	return buttons;
}
