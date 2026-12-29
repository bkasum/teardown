// Puts the whole design system on one page, in one file, with nothing to load.
import { readFileSync } from 'node:fs';
import { buttonRules, clean, keyframe, textRules, variables } from '../css.js';
import { buttonSection, colorSection, shapeSection, typeSection } from './looks.js';
import { motionSection } from './motion.js';
import { esc, head } from './parts.js';

const file = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const font = () => readFileSync(new URL('../../site/fonts/inter-latin-wght-normal.woff2', import.meta.url)).toString('base64');
const when = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });

export function buildPage(system, files) {
	const host = new URL(system.url).host.replace(/^www\./, '');
	const chrome = file('../../site/base.css').replace(/url\('[^']+'\)/, `url('data:font/woff2;base64,${font()}')`);
	const frames = system.motion.keyframes.map((frame, i) => keyframe(frame, `kf-${i}`)).join('\n');
	const site = [variables(system), textRules(system), buttonRules(system), frames].join('\n');
	const main = [...system.motion.eases].sort((a, b) => b.uses - a.uses)[0]?.value ?? 'ease';
	const tabs = Object.keys(files).map((name) => `<button type="button" role="tab" aria-controls="file" data-file="${name}">${name}</button>`).join('');
	return `<!doctype html>
<html lang="en" style="color-scheme: dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>Design system: ${esc(host)}</title>
<style>${chrome}${file('./report.css')}</style>
<style>${site}</style>
</head>
<body data-ease="${esc(clean(main))}">
<header class="top"><nav class="wrap nav" aria-label="Main"><a href="#top" class="brand">${esc(host)}</a><a href="#type">Type</a><a href="#color">Color</a><a href="#motion">Motion</a><a href="#buttons">Buttons</a><a href="#shape">Shape</a><a href="#export">Export</a><button type="button" id="theme">Light</button></nav></header>
<main>
<div class="wrap hero"><h1>Design system</h1><p class="address"><a href="${esc(system.url)}">${esc(host).replaceAll('.', '<wbr>.')}</a></p><p class="lead">The type, color, motion and buttons of one page, measured in a real browser on ${when(system.date)} in ${system.scheme} mode.</p>
<div class="actions"><button type="button" class="button" data-file-copy="tokens.css">Copy tokens</button><button type="button" class="button quiet" data-file-copy="figma.md">Copy Figma prompt</button></div></div>
${typeSection(system)}
${colorSection(system)}
${motionSection(system)}
${buttonSection(system)}
${shapeSection(system)}
<section class="wrap" id="export">${head('Take it with you.', 'CSS for code, JSON for Figma variables, and a prompt for the Figma MCP server.')}
<div class="export"><div class="export-bar"><div role="tablist" aria-label="Files">${tabs}</div><button type="button" class="button quiet small push" id="save">Download</button><button type="button" class="button quiet small" data-file-copy="">Copy</button></div><pre tabindex="0" id="file" role="tabpanel" aria-label="File contents"></pre></div></section>
</main>
<footer><p class="wrap">Made with Teardown. Use it to learn how a page works, not to copy someone’s brand. Fonts, names and logos belong to their owners.</p></footer>
<div class="toast" id="toast" role="status"><strong></strong><span></span></div>
<script type="application/json" id="files">${JSON.stringify(files).replace(/</g, '\\u003c')}</script>
<script type="module">${file('./client.js')}</script>
</body>
</html>
`;
}
