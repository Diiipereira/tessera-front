import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { GuildAccessNotice } from '@/components/layout/GuildAccessNotice';
import { apiGet } from '@/lib/api';
import { isGuildModuleList } from '@/lib/contracts/dashboard-v1';
import {
	ApiUnreachableError,
	loadGuildAccess,
	lookupGuild,
	resolveGuild
} from '@/lib/guild-access';
import { loadChannels, loadRoles } from '@/lib/guild-shape';
import { toSetupModules } from '@/lib/setup';
import type { GuildSettingsDto } from '@/lib/types/management';
import { SetupWizard } from './SetupWizard';

export async function generateMetadata({
	params
}: {
	params: Promise<{ guildId: string }>;
}): Promise<Metadata> {
	const { guildId } = await params;
	const [guild, t] = await Promise.all([lookupGuild(guildId), getTranslations('setup')]);

	return { title: t('metaTitle', { server: guild?.name ?? t('unnamedServer') }) };
}

export default async function Page({ params }: { params: Promise<{ guildId: string }> }) {
	const { guildId } = await params;
	const guild = await resolveGuild(guildId);
	const access = await loadGuildAccess(guildId);
	if (!access?.canEditConfiguration) return <GuildAccessNotice className="m-6" />;

	const [settings, states, channels, roles] = await Promise.all([
		apiGet<GuildSettingsDto>(`/guilds/${guildId}/settings`),
		apiGet(`/guilds/${guildId}/modules`, isGuildModuleList),
		loadChannels(guildId),
		loadRoles(guildId)
	]);

	if (settings.status === 'unauthenticated' || states.status === 'unauthenticated')
		redirect('/login');

	if (settings.status === 'unreachable')
		throw new ApiUnreachableError(settings.reason, settings.answered, settings.code ?? null);

	if (states.status === 'unreachable')
		throw new ApiUnreachableError(states.reason, states.answered, states.code ?? null);

	return (
		<SetupWizard
			guild={guild}
			settings={settings.data}
			modules={toSetupModules(states.data.modules)}
			channels={channels}
			roles={roles}
		/>
	);
}
