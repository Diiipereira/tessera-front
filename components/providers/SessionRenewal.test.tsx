import { act, cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionRenewal } from './SessionRenewal';

describe('browser session renewal', () => {
	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('sends one credentialed renewal on entry and throttles subsequent activity', () => {
		let now = 1_000;
		vi.spyOn(Date, 'now').mockImplementation(() => now);
		const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetch);
		render(
			<StrictMode>
				<SessionRenewal />
			</StrictMode>
		);
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(fetch).toHaveBeenCalledWith(
			'http://localhost:3001/auth/renew',
			expect.objectContaining({ method: 'POST', credentials: 'include' })
		);
		now += 4 * 60_000;
		act(() => {
			window.dispatchEvent(new Event('focus'));
		});
		expect(fetch).toHaveBeenCalledTimes(1);
		now += 60_000;
		act(() => {
			window.dispatchEvent(new Event('keydown'));
		});
		expect(fetch).toHaveBeenCalledTimes(2);
	});
});
