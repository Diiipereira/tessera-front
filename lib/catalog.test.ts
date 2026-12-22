import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCommandCatalog, loadModuleCatalog } from './catalog';

vi.mock('next/cache', () => ({ unstable_cache: (loader: unknown) => loader }));

describe('public catalog responses', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('preserves a legitimate empty catalog', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ commands: [] })));
		await expect(loadCommandCatalog()).resolves.toEqual({ status: 'ok', items: [] });
	});

	it.each([
		new Response(null, { status: 503 }),
		new Response('invalid JSON', { status: 200 }),
		Response.json({ commands: null }),
		Response.json({ commands: [{ module: 'welcome' }] })
	])('treats a failed or incompatible catalog as unavailable', async (response) => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
		await expect(loadCommandCatalog()).resolves.toEqual({ status: 'unavailable' });
	});

	it('can read modules after a transport failure', async () => {
		const exampleModule = {
			key: 'welcome',
			category: 'community',
			i18nLabel: 'label',
			i18nDescription: 'description',
			fields: []
		};
		vi.stubGlobal(
			'fetch',
			vi
				.fn()
				.mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'))
				.mockResolvedValueOnce(Response.json({ modules: [exampleModule] }))
		);
		await expect(loadModuleCatalog()).resolves.toEqual({ status: 'unavailable' });
		await expect(loadModuleCatalog()).resolves.toEqual({ status: 'ok', items: [exampleModule] });
	});
});
