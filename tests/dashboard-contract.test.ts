import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	isGuildAccess,
	isGuildChannelList,
	isGuildModule,
	isScheduledMessages,
	isSessionIdentity
} from '@/lib/contracts/dashboard-v1';
import { saveModuleResource } from '@/lib/module-client';
import { loadScheduled } from '@/lib/scheduled-client';
import fixtures from './fixtures/dashboard-v1.fixtures.json';

describe('dashboard HTTP contract', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('accepts nullable identity fields, current roles and future module keys', () => {
		expect(isSessionIdentity(fixtures.identity)).toBe(true);
		expect(isGuildAccess(fixtures.access)).toBe(true);
		expect(isGuildModule(fixtures.module)).toBe(true);
		expect(
			isGuildChannelList({ channels: [{ id: 'new', name: 'new', type: 99, parentId: null }] })
		).toBe(true);
	});

	it('rejects invalid dates and guild roles', () => {
		expect(isGuildAccess({ ...fixtures.access, role: 'new-role' })).toBe(false);
		expect(
			isScheduledMessages({
				...fixtures.scheduled,
				messages: [{ ...fixtures.scheduled.messages[0], runAt: '12:00' }]
			})
		).toBe(false);
	});

	it('returns a controlled error when a schedule read is malformed', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('not JSON')));
		await expect(loadScheduled('guild')).resolves.toMatchObject({
			status: 'error',
			failure: { code: 'BAD_GATEWAY' }
		});
	});

	it('checks the schedule and its module state after a combined write', async () => {
		const state = { ...fixtures.module, key: 'scheduled' };
		vi.stubGlobal(
			'fetch',
			vi
				.fn()
				.mockResolvedValueOnce(Response.json({ ...fixtures.scheduled, state }))
				.mockResolvedValueOnce(Response.json({ state, messages: [] }))
		);

		const save = () =>
			saveModuleResource(
				'guild',
				'scheduled',
				'scheduled',
				{ version: 1 },
				{ messages: [] },
				isScheduledMessages
			);
		await expect(save()).resolves.toMatchObject({ status: 'saved', data: fixtures.scheduled });
		await expect(save()).resolves.toMatchObject({
			status: 'error',
			failure: { code: 'BAD_GATEWAY' }
		});
	});
});
