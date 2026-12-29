export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const head = (title, more) => `<h2>${title} <span>${more}</span></h2>`;
export const times = (n, word = 'time') => `${n} ${word}${n === 1 ? '' : 's'}`;
export const play = (target, label, spoken = label) => `<button type="button" class="button quiet small play"${target ? ` data-play="${target}"` : ''} aria-label="${spoken}">${label}</button>`;
