// Runs inside the finished report.
const $ = (id) => document.getElementById(id);
const all = (selector, from = document) => [...from.querySelectorAll(selector)];
const still = matchMedia('(prefers-reduced-motion: reduce)');

// Shown inside another page: skip the big opening gap.
if (self !== top) document.documentElement.classList.add('framed');

const isDark = () => document.documentElement.style.colorScheme !== 'light';
$('theme').onclick = () => {
	document.documentElement.style.colorScheme = isDark() ? 'light' : 'dark';
	$('theme').textContent = isDark() ? 'Light' : 'Dark';
};

let timer;
function toast(title, next) {
	$('toast').firstElementChild.textContent = title;
	$('toast').lastElementChild.textContent = next;
	$('toast').classList.add('on');
	clearTimeout(timer);
	timer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}
async function copy(text, title, next) {
	try {
		await navigator.clipboard.writeText(text);
		toast(title, next);
	} catch {
		toast("Couldn't copy", 'Your browser blocked the clipboard. Select the text and copy it by hand.');
	}
}

// Dots run from one end to the other, then wait there until the next play.
function slide(track, duration, easing) {
	const dot = track.firstElementChild;
	const far = track.classList.toggle('far');
	if (still.matches) return;
	const ends = [{ transform: 'none' }, { transform: 'translateX(100%)' }];
	dot.animate(far ? ends : ends.reverse(), { duration, easing });
}
const ease = document.body.dataset.ease;
for (const button of all('.play')) {
	button.onclick = () => {
		if (button.dataset.play === 'race') return all('.lane').forEach((lane) => slide(lane.querySelector('.track'), Number(lane.dataset.ms), ease));
		const { frames, ms, ease: curve, runs } = button.closest('.cell').querySelector('.actor').dataset;
		const actor = button.closest('.cell').querySelector('.actor');
		actor.style.animation = 'none';
		actor.getBoundingClientRect();
		actor.style.animation = `${frames} ${ms}ms ${curve} ${runs}`;
	};
}
for (const curve of all('.curve')) curve.onclick = () => slide(curve.querySelector('.track'), 900, curve.dataset.ease);
for (const swatch of all('.swatch')) swatch.onclick = () => copy(swatch.dataset.copy, `${swatch.dataset.copy} copied`, 'Paste it anywhere.');

// Export
const files = JSON.parse($('files').textContent);
let open = 'tokens.css';
const NEXT = { 'tokens.css': 'Import it once in your project.', 'figma.json': 'In Figma, open Variables and drag the file in.', 'figma.md': 'Paste it into an agent with the Figma MCP server connected.' };
function show(name) {
	open = name;
	$('file').textContent = files[name];
	for (const tab of all('[role="tab"]')) {
		tab.setAttribute('aria-selected', tab.dataset.file === name);
		tab.tabIndex = tab.dataset.file === name ? 0 : -1;
	}
}
const tabs = all('[role="tab"]');
tabs.forEach((tab, i) => {
	tab.onclick = () => show(tab.dataset.file);
	tab.onkeydown = ({ key }) => {
		const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
		if (!step) return;
		const next = tabs[(i + step + tabs.length) % tabs.length];
		next.focus();
		show(next.dataset.file);
	};
});
for (const button of all('[data-file-copy]')) button.onclick = () => copy(files[button.dataset.fileCopy || open], `${button.dataset.fileCopy || open} copied`, NEXT[button.dataset.fileCopy || open]);
$('save').onclick = () => {
	const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([files[open]])), download: open });
	link.click();
	URL.revokeObjectURL(link.href);
};
show(open);
