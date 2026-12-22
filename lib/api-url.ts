import type { TeamRole } from '@/lib/types/management';

const FALLBACK_API_URL = 'http://localhost:3001';

export const SESSION_COOKIE = '__Host-session';

export function apiBaseUrl(): string {
	const configured = process.env.NEXT_PUBLIC_API_URL;
	return configured === undefined || configured === '' ? FALLBACK_API_URL : configured;
}

export function signInHref(returnTo: string): string {
	return `${apiBaseUrl()}/auth/discord?returnTo=${encodeURIComponent(returnTo)}`;
}

export type {
	AuthenticatedUserDto,
	GuildCardDto,
	GuildChannelDto,
	GuildChannelListDto,
	GuildListDto,
	GuildModuleListDto,
	GuildModuleStateDto,
	GuildRoleDto,
	GuildRoleListDto
} from './contracts/dashboard-v1';

export type CapabilityDto = {
	key: string;
	label: string;
	description: string;
};

export type CapabilityCatalogDto = {
	capabilities: CapabilityDto[];
	roles: TeamRole[];
	presets: Partial<Record<TeamRole, string[]>>;
};

export type TeamSeatSource = 'guild-owner' | 'guild-staff';

export type TeamSeatDto = {
	userId: string;
	username: string;
	globalName: string | null;
	avatarHash: string | null;
	role: TeamRole;
	source: TeamSeatSource;
	grantedBy: string | null;
	grantedAt: string | null;
	lastSeenAt: string | null;
};

export type TeamListDto = {
	seats: TeamSeatDto[];
	viewerId: string;
	viewerRole: TeamRole;
};
