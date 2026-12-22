import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import enUS from '@/messages/en-US.json';
import { Translated } from '@/tests/i18n';
import { LogoutScreen } from './LogoutScreen';

const renderLogout = (wrapper: (node: ReactNode) => ReactNode = (node) => node) =>
	render(<Translated>{wrapper(<LogoutScreen />)}</Translated>);

const replace = vi.fn();
const refresh = vi.fn();
const success = vi.fn();

vi.mock('next/navigation', () => ({
	useRouter: () => ({ replace, refresh })
}));

vi.mock('sonner', () => ({
	toast: {
		success: (message: string, data?: { id?: string }) => {
			success(message, data);
		}
	}
}));

const fetchMock = vi.fn();

describe('LogoutScreen', () => {
	beforeEach(() => {
		replace.mockClear();
		refresh.mockClear();
		success.mockClear();
		fetchMock.mockReset();
		fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetchMock);
	});

	it('tells the API to revoke the session before leaving', async () => {
		renderLogout();

		await waitFor(() => {
			expect(fetchMock).toHaveBeenCalledTimes(1);
		});

		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

		expect(url).toBe('http://localhost:3001/auth/logout');
		expect(init.method).toBe('POST');
		expect(init.credentials).toBe('include');
	});

	it('sends the user home once the revocation answered', async () => {
		renderLogout();

		await waitFor(() => {
			expect(replace).toHaveBeenCalledWith('/');
		});

		expect(success).toHaveBeenCalled();
	});

	it.each([401, 403, 503])(
		'offers a retry after HTTP %s without confirming logout',
		async (status) => {
			fetchMock.mockResolvedValueOnce(new Response(null, { status }));
			renderLogout();
			expect(await screen.findByRole('alert')).toHaveTextContent(enUS.auth.logoutFailed);
			expect(replace).not.toHaveBeenCalled();
			expect(success).not.toHaveBeenCalled();
			await userEvent.click(screen.getByRole('button', { name: enUS.auth.tryAgain }));
			await waitFor(() => {
				expect(replace).toHaveBeenCalledWith('/');
			});
			expect(refresh).toHaveBeenCalled();
		}
	);

	it('leaves the session unconfirmed when there is a transport error', async () => {
		fetchMock.mockRejectedValue(new Error('connection refused'));
		renderLogout();
		expect(await screen.findByRole('alert')).toHaveTextContent(enUS.auth.logoutFailed);
		expect(replace).not.toHaveBeenCalled();
		expect(success).not.toHaveBeenCalled();
	});

	it('revokes once even when the effect is mounted twice', async () => {
		renderLogout((node) => <StrictMode>{node}</StrictMode>);

		await waitFor(() => {
			expect(replace).toHaveBeenCalledWith('/');
		});

		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('gives the toast a stable id, so a remount updates it instead of stacking a second one', async () => {
		renderLogout((node) => <StrictMode>{node}</StrictMode>);

		await waitFor(() => {
			expect(success).toHaveBeenCalled();
		});

		const ids = success.mock.calls.map((call) => (call[1] as { id?: string } | undefined)?.id);

		expect(new Set(ids).size).toBe(1);
		expect(ids[0]).toBeTypeOf('string');
	});
});
