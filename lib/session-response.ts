import type { AuthenticatedUserDto, GuildCardDto, GuildListDto } from './api-url';
import type { SessionSummaryDto } from './account';

const nullableText = (value: unknown): value is string | null =>
	value === null || typeof value === 'string';

export function isSessionIdentity(value: unknown): value is AuthenticatedUserDto {
	return (
		typeof value === 'object' &&
		value !== null &&
		'id' in value &&
		typeof value.id === 'string' &&
		'username' in value &&
		typeof value.username === 'string' &&
		'globalName' in value &&
		nullableText(value.globalName) &&
		'avatarHash' in value &&
		nullableText(value.avatarHash) &&
		'locale' in value &&
		typeof value.locale === 'string' &&
		'isPlatformStaff' in value &&
		typeof value.isPlatformStaff === 'boolean'
	);
}

function isGuildCard(value: unknown): value is GuildCardDto {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
	const guild = value as Record<string, unknown>;
	return (
		typeof guild.id === 'string' &&
		typeof guild.name === 'string' &&
		nullableText(guild.iconHash) &&
		typeof guild.owner === 'boolean' &&
		typeof guild.reachedBySeat === 'boolean' &&
		(guild.memberCount === null || typeof guild.memberCount === 'number') &&
		nullableText(guild.planKey) &&
		nullableText(guild.botPermissions)
	);
}

export function isGuildDirectory(value: unknown): value is GuildListDto {
	return (
		typeof value === 'object' &&
		value !== null &&
		'managed' in value &&
		'available' in value &&
		Array.isArray(value.managed) &&
		value.managed.every(isGuildCard) &&
		Array.isArray(value.available) &&
		value.available.every(isGuildCard)
	);
}

function isSessionSummary(value: unknown): value is SessionSummaryDto {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
	const session = value as Record<string, unknown>;
	return (
		typeof session.id === 'string' &&
		typeof session.current === 'boolean' &&
		typeof session.createdAt === 'string' &&
		typeof session.lastSeenAt === 'string' &&
		typeof session.expiresAt === 'string' &&
		nullableText(session.ip) &&
		nullableText(session.userAgent)
	);
}

export const isSessionList = (value: unknown): value is SessionSummaryDto[] =>
	Array.isArray(value) && value.every(isSessionSummary);
