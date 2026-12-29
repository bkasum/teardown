const $ = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];

// Theme, kept in step with the example inside the frame
const root = document.documentElement;
const frame = document.querySelector('iframe');
const setTheme = (theme) => {
	root.style.colorScheme = theme;
	$('theme').textContent = theme === 'dark' ? 'Light' : 'Dark';
	const inner = frame.contentDocument;
	if (inner?.getElementById('theme') && inner.documentElement.style.colorScheme !== theme) inner.getElementById('theme').click();
};
let saved = 'dark';
try {
	saved = localStorage.getItem('teardown-theme') === 'light' ? 'light' : 'dark';
} catch {}
setTheme(saved);
frame.addEventListener('load', () => setTheme(root.style.colorScheme));
$('theme').onclick = () => {
	setTheme(root.style.colorScheme === 'dark' ? 'light' : 'dark');
	try {
		localStorage.setItem('teardown-theme', root.style.colorScheme);
	} catch {}
};

// Copy
const COPIES = {
	prompt: [() => 'Read skills/teardown/SKILL.md in https://github.com/bkasum/teardown and follow it. Take apart this page and show me the design system: ', 'Prompt copied', 'Paste it into your coding agent and add the URL at the end.'],
	command: [() => $('typed').textContent, 'Command copied', 'Swap in any address you like.']
};
let timer;
function toast(title, next) {
	$('toast').firstElementChild.textContent = title;
	$('toast').lastElementChild.textContent = next;
	$('toast').classList.add('on');
	clearTimeout(timer);
	timer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}
for (const button of all('[data-copy]')) {
	button.onclick = async () => {
		const [text, title, next] = COPIES[button.dataset.copy];
		try {
			await navigator.clipboard.writeText(text());
			toast(title, next);
		} catch {
			toast("Couldn't copy", 'Your browser blocked the clipboard. The README on GitHub has the same text.');
		}
	};
}
