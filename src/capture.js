// Opens the page in the Chrome you already have, scrolls it once, and measures it.
import { chromium } from 'playwright-core';
import { readButtons } from './buttons.js';
import { probe, record } from './probe.js';

async function launch() {
	for (const channel of ['chrome', 'msedge', 'chromium']) {
		try {
			return await chromium.launch({ channel });
		} catch {}
	}
	throw new Error('Teardown needs Google Chrome or Microsoft Edge. Install one, then run it again.');
}

export async function capture(url, { width = 1440, dark = false } = {}) {
	const browser = await launch();
	try {
		const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'no-preference' });
		const page = await context.newPage();
		const sheets = [];
		page.on('response', async (response) => {
			if (response.request().resourceType() !== 'stylesheet') return;
			const text = await response.text().catch(() => '');
			if (text) sheets.push(text);
		});
		await page.addInitScript(record);
		const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
		if (response && !response.ok()) throw new Error(`${url} answered ${response.status()}. Check the address, or whether the site blocks automated browsers.`);
		await page.waitForLoadState('load', { timeout: 10000 }).catch(() => {});
		await page.waitForTimeout(1200);

		// Scroll like a person would, so reveals run and lazy content loads.
		for (let step = 0; step < 24; step++) {
			await page.mouse.wheel(0, 800);
			await page.waitForTimeout(140);
			if (await page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 4)) break;
		}
		await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
		await page.waitForTimeout(500);

		const raw = await page.evaluate(probe, sheets);
		raw.buttons = await readButtons(page);
		return { url: page.url(), date: new Date().toISOString().slice(0, 10), scheme: dark ? 'dark' : 'light', ...raw };
	} finally {
		await browser.close();
	}
}
