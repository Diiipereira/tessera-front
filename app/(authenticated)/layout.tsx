import { cookies } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { SessionRenewal } from '@/components/providers/SessionRenewal';
import { SESSION_COOKIE } from '@/lib/api-url';

export default async function Layout({ children }: { children: ReactNode }) {
	const session = (await cookies()).has(SESSION_COOKIE);
	return (
		<NextIntlClientProvider>
			{session ? <SessionRenewal /> : null}
			{children}
		</NextIntlClientProvider>
	);
}
