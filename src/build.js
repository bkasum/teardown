import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCss } from './css.js';
import { buildFigma, buildPrompt } from './figma.js';
import { buildPage } from './report/page.js';
import { buildSystem } from './system.js';

/** Writes every file for one captured page and returns the system. */
export function build(raw, out) {
	const system = buildSystem(raw);
	const files = { 'tokens.css': buildCss(system), 'figma.json': `${JSON.stringify(buildFigma(system), null, '\t')}\n`, 'figma.md': buildPrompt(system) };
	mkdirSync(out, { recursive: true });
	const all = { ...files, 'index.html': buildPage(system, files), 'teardown.json': `${JSON.stringify({ ...system, siteVariables: raw.vars }, null, '\t')}\n` };
	for (const [name, text] of Object.entries(all)) writeFileSync(join(out, name), text);
	return system;
}
