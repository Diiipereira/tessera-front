import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { AccountBar } from '@/components/layout/AccountBar';
import { ApiUnreachableError } from '@/lib/guild-access';
import { isGuildDirectory, isSessionIdentity } from '@/lib/contracts/dashboard-v1';
import { apiGet } from '@/lib/api';
import type { AuthenticatedUserDto, GuildListDto } from '@/lib/api-url';
import { toGuild, toSessionUser } from '@/lib/guild-presentation';
import { mockUser } from '@/lib/mock';
import { guildHref } from '@/lib/navigation';
import type { GuildSettingsDto } from '@/lib/types/management';
import { ServerPicker } from './ServerPicker';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('servers');

	return { title: t('title') };
}

export default async function Page({
	searchParams
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const params = await searchParams;
	const state = typeof params.state === 'string' ? params.state : null;

	if (state === 'loading' || state === 'empty') {
		return (
			<div className="flex min-h-svh flex-col">
				<AccountBar user={mockUser} />
				<ServerPicker guilds={[]} loading={state === 'loading'} empty={state === 'empty'} />
			</div>
		);
	}

	const [guildsResult, meResult] = await Promise.all([
		apiGet<GuildListDto>('/guilds', isGuildDirectory),
		apiGet<AuthenticatedUserDto>('/auth/me', isSessionIdentity)
	]);

	if (guildsResult.status === 'unauthenticated' || meResult.status === 'unauthenticated')
		redirect('/login');
	if (guildsResult.status === 'unreachable')
		throw new ApiUnreachableError(
			guildsResult.reason,
			guildsResult.answered,
			guildsResult.code ?? null
		);
	if (meResult.status === 'unreachable')
		throw new ApiUnreachableError(meResult.reason, meResult.answered, meResult.code ?? null);
	const user = toSessionUser(meResult.data);

	const added = typeof params.added === 'string' ? params.added : null;
	const arrived =
		added === null ? undefined : guildsResult.data.managed.find((guild) => guild.id === added);

	if (added !== null && arrived !== undefined) {
		const settings = await apiGet<GuildSettingsDto>(`/guilds/${added}/settings`);

		redirect(
			settings.status === 'ok' && settings.data.setupCompleted
				? guildHref(added, '')
				: guildHref(added, '/setup')
		);
	}

	const guilds = [
		...guildsResult.data.managed.map((guild) => toGuild(guild, true)),
		...guildsResult.data.available.map((guild) => toGuild(guild, false))
	];

	return (
		<div className="flex min-h-svh flex-col">
			<AccountBar user={user} />
			<ServerPicker guilds={guilds} loading={false} empty={guilds.length === 0} />
		</div>
	);
}
