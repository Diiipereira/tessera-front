'use client';

import { useEffect, useRef } from 'react';
import { apiBaseUrl } from '@/lib/api-url';

const RENEW_INTERVAL_MS = 5 * 60_000;
const RETRY_INTERVAL_MS = 30_000;

export function SessionRenewal(): null {
	const nextAttempt = useRef(0);
	useEffect(() => {
		function renew(): void {
			const now = Date.now();
			if (document.visibilityState === 'hidden' || now < nextAttempt.current) return;
			nextAttempt.current = now + RENEW_INTERVAL_MS;
			void fetch(`${apiBaseUrl()}/auth/renew`, {
				method: 'POST',
				credentials: 'include',
				cache: 'no-store',
				redirect: 'error',
				signal: AbortSignal.timeout(8_000)
			}).then(
				(answer) => {
					if (answer.status >= 500) nextAttempt.current = Date.now() + RETRY_INTERVAL_MS;
				},
				() => {
					nextAttempt.current = Date.now() + RETRY_INTERVAL_MS;
				}
			);
		}

		renew();
		const events = ['focus', 'pointerdown', 'keydown', 'scroll'] as const;
		for (const event of events) window.addEventListener(event, renew, { passive: true });
		document.addEventListener('visibilitychange', renew);
		return () => {
			for (const event of events) window.removeEventListener(event, renew);
			document.removeEventListener('visibilitychange', renew);
		};
	}, []);
	return null;
}
