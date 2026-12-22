import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveModuleResource } from './module-client';

describe('combined module save', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('puts the collection and its module version in one write', async () => {
		const state = { key: 'logging', enabled: true, configured: true, config: {}, version: 3 };
		const send = vi.fn(() => Promise.resolve(Response.json({ events: [], state })));
		vi.stubGlobal('fetch', send);

		await expect(
			saveModuleResource(
				'guild',
				'logging',
				'logging',
				{ version: 2, enabled: true },
				{ events: [] }
			)
		).resolves.toMatchObject({ status: 'saved', state });
		expect(send).toHaveBeenCalledTimes(1);
		expect(send).toHaveBeenCalledWith(
			expect.stringMatching(/\/guilds\/guild\/logging$/),
			expect.objectContaining({
				method: 'PUT',
				body: JSON.stringify({ events: [], module: { version: 2, enabled: true } })
			})
		);
	});
});
