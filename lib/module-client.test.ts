import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { patchModule, sendModuleTest } from './module-client';

const GUILD_ID = '931562055025168435';

const json = (status: number, body: unknown): Response =>
	({
		ok: status >= 200 && status < 300,
		status,
		json: () => Promise.resolve(body)
	}) as Response;

describe('patchModule', () => {
	const fetchMock = vi.fn();

	beforeEach(() => {
		vi.stubGlobal('fetch', fetchMock);
		fetchMock.mockReset();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('returns the saved state on success', async () => {
		const state = { key: 'welcome', enabled: true, configured: true, config: {}, version: 5 };
		fetchMock.mockResolvedValue(json(200, state));

		await expect(patchModule(GUILD_ID, 'welcome', { version: 4 })).resolves.toEqual({
			status: 'saved',
			state
		});
	});

	it('re-reads the module on a conflict, so the form can show what is really stored', async () => {
		const theirs = {
			key: 'welcome',
			enabled: true,
			configured: true,
			config: { message: 'Theirs' },
			version: 9
		};
		fetchMock
			.mockResolvedValueOnce(json(409, { error: { code: 'CONFIG_CONFLICT' } }))
			.mockResolvedValueOnce(json(200, theirs));

		await expect(patchModule(GUILD_ID, 'welcome', { version: 4 })).resolves.toEqual({
			status: 'conflict',
			state: theirs
		});
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('treats an invalid success body as a gateway failure', async () => {
		fetchMock.mockResolvedValue(json(200, { version: 5 }));
		await expect(patchModule(GUILD_ID, 'welcome', { version: 4 })).resolves.toMatchObject({
			status: 'error',
			failure: { code: 'BAD_GATEWAY' }
		});
	});

	it('handles a transport failure when re-reading a conflict', async () => {
		fetchMock
			.mockResolvedValueOnce(json(409, { error: { code: 'CONFIG_CONFLICT' } }))
			.mockRejectedValueOnce(new Error('Offline'));
		await expect(patchModule(GUILD_ID, 'welcome', { version: 4 })).resolves.toMatchObject({
			status: 'error',
			failure: { code: 'UNREACHABLE' }
		});
	});

	it('reports a validation refusal as an error the member can read', async () => {
		fetchMock.mockResolvedValue(
			json(400, {
				error: {
					code: 'CONFIG_INVALID',
					message: 'invalid',
					details: { issues: [{ path: 'message', message: 'Too big' }] }
				}
			})
		);

		await expect(patchModule(GUILD_ID, 'welcome', { version: 4 })).resolves.toEqual({
			status: 'error',
			failure: { code: 'CONFIG_INVALID', fallback: 'invalid', fields: ['message'] }
		});
	});

	it('does not pretend a dead API is a conflict', async () => {
		fetchMock.mockRejectedValue(new Error('Failed to fetch'));

		await expect(patchModule(GUILD_ID, 'welcome', { version: 4 })).resolves.toEqual({
			status: 'error',
			failure: { code: 'UNREACHABLE', fallback: 'Failed to fetch' }
		});
	});

	it('sends the session cookie, or the API would answer 401', async () => {
		fetchMock.mockResolvedValue(
			json(200, { key: 'welcome', enabled: true, config: {}, version: 5 })
		);

		await patchModule(GUILD_ID, 'welcome', { version: 4 });

		const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];

		expect(init.credentials).toBe('include');
		expect(init.method).toBe('PATCH');
	});
});

describe('sendModuleTest', () => {
	beforeEach(() => {
		vi.stubGlobal('fetch', vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('posts to the test route of the module, and never to the module itself', async () => {
		vi.mocked(fetch).mockResolvedValue(json(201, { outcome: 'sent' }));

		await sendModuleTest(GUILD_ID, 'welcome');

		const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];

		expect(url).toContain(`/guilds/${GUILD_ID}/modules/welcome/test`);
		expect(init.method).toBe('POST');
	});

	it('carries back what the API decided, so the screen never guesses', async () => {
		vi.mocked(fetch).mockResolvedValue(json(201, { outcome: 'not-ready' }));

		expect(await sendModuleTest(GUILD_ID, 'welcome')).toEqual({
			status: 'ok',
			outcome: 'not-ready'
		});
	});

	it('turns a refusal into a message rather than a silent nothing', async () => {
		vi.mocked(fetch).mockResolvedValue(
			json(400, { error: { code: 'MODULE_HAS_NO_TEST', message: 'no test' } })
		);

		expect(await sendModuleTest(GUILD_ID, 'levels')).toEqual({
			status: 'error',
			failure: { code: 'MODULE_HAS_NO_TEST', fallback: 'no test' }
		});
	});

	it('survives an API that never answered', async () => {
		vi.mocked(fetch).mockRejectedValue(new Error('offline'));

		expect(await sendModuleTest(GUILD_ID, 'welcome')).toEqual({
			status: 'error',
			failure: { code: 'UNREACHABLE', fallback: 'offline' }
		});
	});
});
