import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

const PUBLIC_NAMESPACES = new Set([
	'auth',
	'billing',
	'common',
	'docs',
	'failure',
	'legal',
	'locales',
	'marketing',
	'pricing',
	'shell'
]);

export default async function Layout({ children }: { children: ReactNode }) {
	const messages = await getMessages();
	const publicMessages = Object.fromEntries(
		Object.entries(messages).filter(([namespace]) => PUBLIC_NAMESPACES.has(namespace))
	);

	return <NextIntlClientProvider messages={publicMessages}>{children}</NextIntlClientProvider>;
}
