import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { GuildAccessNotice } from '@/components/layout/GuildAccessNotice';
import { GuildAccessProvider } from '@/components/providers/GuildAccessProvider';
import { AppShell } from '@/components/layout/AppShell';
import { toAccountSessions, type SessionSummaryDto } from '@/lib/account';
import { apiGet } from '@/lib/api';
import type { AuthenticatedUserDto } from '@/lib/api-url';
import { ApiUnreachableError, loadGuildAccess, loadGuilds, resolveGuild } from '@/lib/guild-access';
import { toSessionUser } from '@/lib/guild-presentation';
import { isSessionIdentity, isSessionList } from '@/lib/contracts/dashboard-v1';
import { mockAccountPreferences, mockBotOnline, mockPlan } from '@/lib/mock';

export default async function GuildLayout({
	children,
	params
}: {
	children: ReactNode;
	params: Promise<{ guildId: string }>;
}) {
	const { guildId } = await params;
	const [guild, directory, access, meResult, sessions, common] = await Promise.all([
		resolveGuild(guildId),
		loadGuilds(),
		loadGuildAccess(guildId),
		apiGet<AuthenticatedUserDto>('/auth/me', isSessionIdentity),
		apiGet<SessionSummaryDto[]>('/auth/sessions', isSessionList),
		getTranslations('common')
	]);

	if (meResult.status === 'unauthenticated' || sessions.status === 'unauthenticated')
		redirect('/login');
	if (meResult.status === 'unreachable')
		throw new ApiUnreachableError(meResult.reason, meResult.answered, meResult.code ?? null);
	if (sessions.status === 'unreachable')
		throw new ApiUnreachableError(sessions.reason, sessions.answered, sessions.code ?? null);

	if (access === null) return <GuildAccessNotice className="m-6" />;

	return (
		<AppShell
			guild={guild}
			guilds={directory.managed}
			user={toSessionUser(meResult.data)}
			plan={mockPlan}
			botOnline={mockBotOnline}
			preferences={mockAccountPreferences}
			sessions={toAccountSessions(sessions.data, common('unknown'))}
			now={new Date().toISOString()}
		>
			<GuildAccessProvider access={access}>{children}</GuildAccessProvider>
		</AppShell>
	);
}
