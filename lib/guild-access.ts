import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { apiGet } from '@/lib/api';
import type { GuildListDto } from '@/lib/api-url';
import { isGuildDirectory } from '@/lib/session-response';
import { toGuild } from '@/lib/guild-presentation';
import type { Guild } from '@/lib/types/guild';
import type { GuildAccessDto } from '@/lib/types/management';

export type GuildDirectory = {
	managed: Guild[];
	available: Guild[];
};

export class ApiUnreachableError extends Error {
	readonly code: string | null;

	constructor(reason: string, answered = false, code: string | null = null) {
		super(
			answered
				? `The API failed: ${reason}.`
				: `The API did not answer: ${reason}. Start it with "npm run dev:api" in bot-api.`
		);
		this.name = 'ApiUnreachableError';
		this.code = code;
	}
}

export const loadGuilds = cache(async (): Promise<GuildDirectory> => {
	const result = await apiGet<GuildListDto>('/guilds', isGuildDirectory);

	if (result.status === 'unauthenticated') redirect('/login');
	if (result.status === 'unreachable')
		throw new ApiUnreachableError(result.reason, result.answered, result.code ?? null);

	return {
		managed: result.data.managed.map((guild) => toGuild(guild, true)),
		available: result.data.available.map((guild) => toGuild(guild, false))
	};
});

function isGuildAccess(value: unknown): value is GuildAccessDto {
	if (typeof value !== 'object' || value === null) return false;
	const access = value as Record<string, unknown>;
	return (
		(access.role === 'owner' ||
			access.role === 'admin' ||
			access.role === 'moderator' ||
			access.role === 'viewer') &&
		typeof access.canEditConfiguration === 'boolean' &&
		typeof access.canRemoveBot === 'boolean'
	);
}

export const loadGuildAccess = cache(async (guildId: string): Promise<GuildAccessDto | null> => {
	const result = await apiGet(`/guilds/${guildId}/access`, isGuildAccess);
	if (result.status === 'unauthenticated') redirect('/login');
	if (result.status === 'unreachable') {
		if (result.httpStatus === 403) return null;
		throw new ApiUnreachableError(result.reason, result.answered, result.code ?? null);
	}
	return result.data;
});

export async function lookupGuild(guildId: string): Promise<Guild | null> {
	const { managed } = await loadGuilds();

	return managed.find((guild) => guild.id === guildId) ?? null;
}

export async function lookupPendingGuild(guildId: string): Promise<Guild | null> {
	const { available } = await loadGuilds();

	return available.find((guild) => guild.id === guildId) ?? null;
}

export async function resolveGuild(guildId: string): Promise<Guild> {
	const { managed, available } = await loadGuilds();
	const guild = managed.find((candidate) => candidate.id === guildId);

	if (guild !== undefined) return guild;

	if (available.some((candidate) => candidate.id === guildId)) {
		redirect(`/servers/add?guild=${guildId}`);
	}

	notFound();
}
