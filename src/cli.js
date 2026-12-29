#!/usr/bin/env node
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from './build.js';
import { capture } from './capture.js';

const HELP = `teardown <url> [--out folder] [--dark] [--width 1440]

Measures one page in a real browser and writes:
  index.html      the design system page
  tokens.css      variables, text styles, buttons, keyframes
  figma.json      variables Figma can import
  figma.md        a prompt for the Figma MCP server
  teardown.json   everything it measured`;

const fail = (message) => {
	console.error(message);
	process.exit(1);
};

let args;
try {
	args = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, dark: { type: 'boolean' }, width: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
} catch (error) {
	fail(`${error.message}\n\n${HELP}`);
}
const { values, positionals } = args;
if (values.help || !positionals[0]) {
	console.log(HELP);
	process.exit(values.help ? 0 : 1);
}

const text = /^https?:\/\//.test(positionals[0]) ? positionals[0] : `https://${positionals[0]}`;
if (!URL.canParse(text)) fail(`"${positionals[0]}" isn't a web address.`);
const width = Number(values.width ?? 1440);
if (!(width >= 320 && width <= 3840)) fail('--width needs a number from 320 to 3840.');
const out = resolve(values.out ?? `teardown-${new URL(text).host.replace(/^www\./, '').replace(/[^\w.-]/g, '-')}`);

try {
	console.log(`Measuring ${text}. This takes about 20 seconds.`);
	const { motion, type, colors, buttons } = build(await capture(text, { width, dark: values.dark }), out);
	console.log(`Found ${motion.durations.length} durations, ${motion.eases.length} curves, ${motion.keyframes.length} keyframes, ${type.length} text styles, ${colors.length} colors, ${buttons.length} buttons.`);
	console.log(`Open ${out}/index.html`);
} catch (error) {
	fail(error.message.split('\n')[0]);
}
