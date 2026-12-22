import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import next from 'next';

const locales = {
	'en-US': { docsSegment: 'en-us', signIn: 'Continue with Discord', pricing: 'Pricing' },
	'pt-BR': { docsSegment: 'pt-br', signIn: 'Continuar com o Discord', pricing: 'Pre\u00e7os' }
};

test(
	'public pages render in both locales without serializing the module editors',
	{ timeout: 60_000 },
	async (t) => {
		const app = next({ dev: false, hostname: '127.0.0.1' });
		await app.prepare();
		t.after(() => app.close());

		const handler = app.getRequestHandler();
		const server = createServer((request, response) => void handler(request, response));
		const listening = once(server, 'listening');
		server.listen(0, '127.0.0.1');
		await listening;
		t.after(
			() =>
				new Promise((resolve, reject) => {
					server.close((error) => (error ? reject(error) : resolve()));
				})
		);

		const address = server.address();
		assert.equal(typeof address, 'object');
		assert.ok(address);
		const base = 'http://127.0.0.1:' + address.port;

		for (const [locale, { docsSegment, signIn, pricing }] of Object.entries(locales)) {
			for (const [path, label] of [
				['/', signIn],
				['/login', signIn],
				['/pricing', pricing],
				['/docs/' + docsSegment, null]
			]) {
				await t.test(locale + ' ' + path, async () => {
					const response = await fetch(new URL(path, base), {
						headers: { cookie: 'tessera-locale=' + locale },
						signal: AbortSignal.timeout(10_000)
					});
					assert.equal(response.status, 200);
					const html = await response.text();
					assert.ok(html.includes('<html lang="' + locale + '"'));
					assert.equal(/\\?"(?:game-alerts|gameAlerts)\\?":\{/.test(html), false);
					if (label !== null) assert.ok(html.includes(label), 'Missing translated label');
				});
			}
		}
	}
);
