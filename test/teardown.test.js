import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { build } from '../src/build.js';
import { buildCss, clean } from '../src/css.js';
import { buildFigma } from '../src/figma.js';
import { shape } from '../src/motion.js';
import { buildSystem } from '../src/system.js';

const shapeOf = (more) => ({ color: '#ffffff', backgroundColor: '#5533ff', backgroundImage: 'none', borderTopWidth: '0px', borderTopStyle: 'none', borderTopColor: '#000000', borderRadius: '8px', boxShadow: 'rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px 0px', opacity: '1', transform: 'none', scale: 'none', textDecorationLine: 'none', outlineStyle: 'none', outlineWidth: '3px', outlineColor: '#000000', outlineOffset: '0px', fontFamily: 'Inter', fontSize: '14px', fontWeight: '500', letterSpacing: 'normal', height: '40px', paddingLeft: '16px', paddingRight: '16px', transitionProperty: 'color, transform', transitionDuration: '0.15s', transitionTimingFunction: 'ease-out', ...more });
const text = (size, weight, chars, sample) => ({ family: 'Inter, sans-serif', size, weight, lineHeight: size * 1.5, letterSpacing: 0, transform: 'none', chars, uses: 1, tags: {}, sample });
const raw = (more) => ({
	url: 'https://example.com/', title: 'Example', date: '2026-01-02', scheme: 'light', background: '#ffffff',
	fills: [{ value: '#ffffff', uses: 900 }, { value: '#5533ff', uses: 20 }], texts: [{ value: '#111111', uses: 900 }, { value: '#121212', uses: 50 }, { value: '#777777', uses: 200 }],
	borders: [{ value: '#dddddd', uses: 9 }], radii: [{ value: 8, uses: 9 }, { value: 33554400, uses: 4 }, { value: 9999, uses: 2 }], spaces: [{ value: 16, uses: 9 }], shadows: [{ value: 'rgba(0, 0, 0, 0) 0px 0px 0px 0px', uses: 3 }],
	type: [text(48, 600, 20, 'Big'), text(16, 400, 900, 'Body'), text(12, 400, 90, 'Small')],
	transitions: [{ properties: 'color', ms: 150, easing: 'ease-out', uses: 30, tags: { a: 30 } }, { properties: 'all', ms: 400, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', uses: 5, tags: { div: 5 } }],
	animations: [{ name: 'spin', ms: 1000, easing: 'linear', count: 'infinite', uses: 1 }, { name: 'reveal', ms: null, easing: 'linear', count: '1', uses: 1 }, { name: 'none', ms: 700, easing: 'ease', count: '1', uses: 9 }],
	keyframes: { spin: '@keyframes spin { \n  100% { transform: rotate(360deg); }\n}', reveal: '@keyframes reveal { \n  0% { opacity: 0; }\n}' },
	vars: { '--motion-quick': '.15s', '--reveal-delay': '9s', '--curve-soft': 'cubic-bezier(.2, 0, 0, 1)' }, script: [], gsap: null,
	buttons: [{ id: '0', label: 'Buy', uses: 3, width: 80, shape: shapeOf(), states: { hover: { backgroundColor: '#4422ee' }, active: { transform: 'matrix(0.97, 0, 0, 0.97, 0, 0)' }, focus: { outlineWidth: '1px' } } }],
	...more
});

test('durations use the site’s own names, and loops and scroll don’t count', () => {
	const { durations, facts } = buildSystem(raw()).motion;
	assert.deepEqual(durations.map(({ name, ms }) => [name, ms]), [['quick', 150], ['base', 400]]);
	assert.equal(facts.quick, 86);
	assert.equal(facts.all, 5);
});

test('curves are named by shape', () => {
	assert.equal(shape('ease-out'), 'out');
	assert.equal(shape('ease-in'), 'in');
	assert.equal(shape('ease-in-out'), 'in-out');
	assert.equal(shape('linear'), 'linear');
	assert.equal(shape('cubic-bezier(0.34, 1.56, 0.64, 1)'), 'spring');
	assert.equal(shape('var(--nope)'), null);
});

test('near-identical colors merge and roles are filled', () => {
	const { colors } = buildSystem(raw());
	const names = Object.fromEntries(colors.map((c) => [c.name, c.value]));
	assert.deepEqual([names.background, names.foreground, names.muted, names.primary], ['#ffffff', '#111111', '#777777', '#5533ff']);
	assert.ok(!colors.some((c) => c.value === '#121212'));
});

test('huge radii become one full token, and invisible shadows are dropped', () => {
	const { radii, shadows } = buildSystem(raw());
	assert.deepEqual(radii.at(-1), { name: 'full', value: 9999, uses: 6 });
	assert.equal(shadows.length, 0);
});

test('button states keep only what can be seen', () => {
	const [button] = buildSystem(raw()).buttons;
	assert.deepEqual(button.states, { hover: { backgroundColor: '#4422ee' }, active: { transform: 'scale(0.97)' }, focus: {} });
	assert.equal(button.css.boxShadow, 'rgba(0, 0, 0, 0.1) 0px 1px 2px 0px');
});

test('Figma tokens follow the import format', () => {
	const figma = buildFigma(buildSystem(raw()));
	assert.deepEqual(figma.duration.quick, { $type: 'duration', $value: { value: 0.15, unit: 's' } });
	assert.deepEqual(figma.color.background.$value, { colorSpace: 'srgb', components: [1, 1, 1], alpha: 1, hex: '#ffffff' });
	assert.equal(figma.ease.out.$type, 'string');
});

test('a hostile page can’t break out of the report', () => {
	assert.equal(clean('red;} body{x:url(https://bad.test/a)} </style>'), 'red body' + 'x:none /style');
	const out = mkdtempSync(join(tmpdir(), 'teardown-'));
	try {
		const bad = '</style></script><img src=x onerror=alert(1)>';
		const page = raw();
		page.title = bad;
		page.type[0] = { ...page.type[0], sample: bad, family: `Inter</style>${bad}` };
		page.buttons[0].label = bad;
		page.keyframes.spin = `@keyframes spin { 100% { background: url(https://bad.test/a); content: "${bad}"; } }`;
		build(page, out);
		const html = readFileSync(join(out, 'index.html'), 'utf8');
		assert.ok(!html.includes('<img'));
		assert.ok(!html.includes('url(https://bad.test'));
		assert.equal(html.match(/<\/style>/g).length, 2);
		assert.equal(html.match(/<\/script>/g).length, 2);
	} finally {
		rmSync(out, { recursive: true });
	}
});

test('a page with no motion and no buttons still builds', () => {
	const system = buildSystem(raw({ transitions: [], animations: [], keyframes: {}, vars: {}, buttons: [], borders: [], texts: [] }));
	assert.equal(system.motion.durations.length, 0);
	assert.match(buildCss(system), /:root/);
});
