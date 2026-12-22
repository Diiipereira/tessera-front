'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { apiBaseUrl } from '@/lib/api-url';

const SIGNED_OUT_TOAST = 'signed-out';

export function LogoutScreen() {
	const t = useTranslations('auth');
	const router = useRouter();
	const started = useRef(false);
	const inFlight = useRef(false);
	const [failed, setFailed] = useState(false);

	const signOut = useCallback(async (): Promise<void> => {
		if (inFlight.current) return;
		inFlight.current = true;
		setFailed(false);

		try {
			const answer = await fetch(`${apiBaseUrl()}/auth/logout`, {
				method: 'POST',
				credentials: 'include',
				cache: 'no-store',
				redirect: 'error',
				signal: AbortSignal.timeout(8_000)
			});
			if (answer.status !== 204) {
				setFailed(true);
				return;
			}
			toast.success(t('signedOut'), { id: SIGNED_OUT_TOAST, description: t('signedOutHint') });
			router.replace('/');
			router.refresh();
		} catch {
			setFailed(true);
		} finally {
			inFlight.current = false;
		}
	}, [router, t]);

	useEffect(() => {
		if (started.current) return;
		started.current = true;
		void signOut();
	}, [signOut]);

	return (
		<div className="grid min-h-svh place-items-center bg-bg px-6">
			{failed ? (
				<div className="flex max-w-sm flex-col items-center gap-4 text-center">
					<p role="alert" className="text-body-sm text-text-muted">
						{t('logoutFailed')}
					</p>
					<Button
						onClick={() => {
							void signOut();
						}}
					>
						{t('tryAgain')}
					</Button>
				</div>
			) : (
				<p role="status" className="text-body-sm text-text-muted">
					{t('signingOutBody')}
				</p>
			)}
		</div>
	);
}
