import type { PlanTier } from './billing';
import type { ModuleId } from './modules';

export type CommandCategory =
	'Moderation' | 'Levels' | 'Economy' | 'Tickets' | 'Community' | 'Utility';

export type BotCommand = {
	id: string;
	name: string;
	category: CommandCategory;
	description: string;
	module: ModuleId | null;
	enabled: boolean;
	cooldownSeconds: number;
	uses7d: number;
	allowedRoleIds: string[];
	deniedChannelIds: string[];
};

export type MemberStanding = 'clean' | 'warned' | 'timed-out' | 'banned';

export type Member = {
	id: string;
	name: string;
	handle: string;
	initials: string;
	color: string;
	avatarUrl: string | null;
	level: number;
	xp: number;
	earningMessages: number;
	voiceSeconds: number;
	lastEarnedAt: string | null;
	balance: number;
	warnings: number;
	infractions: number;
	standing: MemberStanding;
};

export type MemberDetail = {
	member: Member;
	present: boolean;
	nickname: string | null;
	bot: boolean;
	roleIds: string[];
	joinedAt: string | null;
	timedOutUntil: string | null;
};

export const INFRACTION_TYPES = [
	'note',
	'warn',
	'timeout',
	'mute',
	'unmute',
	'kick',
	'ban',
	'softban',
	'unban'
] as const;

export type InfractionType = (typeof INFRACTION_TYPES)[number];

export const CASE_STATUS_FILTERS = ['standing', 'expired', 'revoked', 'done'] as const;

export type CaseStatusFilter = (typeof CASE_STATUS_FILTERS)[number];

export type CaseStatus = CaseStatusFilter;

export type CaseParticipant = {
	id: string;
	name: string | null;
	handle: string | null;
	avatarHash: string | null;
};

export type ModerationCase = {
	id: string;
	number: number;
	type: InfractionType;
	target: CaseParticipant;
	moderator: CaseParticipant;
	reason: string | null;
	durationSeconds: number | null;
	expiresAt: string | null;
	active: boolean;
	revokedAt: string | null;
	revokedBy: CaseParticipant | null;
	revokeReason: string | null;
	createdAt: string;
};

export type RevokedCase = {
	case: ModerationCase;
	createdNumber: number | null;
};

export type CasePage = {
	viewerRole: TeamRole;
	cases: ModerationCase[];
	nextCursor: string | null;
};

export const AUDIT_SOURCES = ['web', 'slash', 'api', 'system', 'import'] as const;

export type AuditSource = (typeof AUDIT_SOURCES)[number];

export type AuditActor = {
	id: string | null;
	name: string | null;
	avatarHash: string | null;
};

export type AuditEntry = {
	id: string;
	moduleKey: string | null;
	path: string | null;
	before: unknown;
	after: unknown;
	actor: AuditActor;
	source: AuditSource;
	at: string;
};

export type AuditPage = {
	entries: AuditEntry[];
	nextCursor: string | null;
};

export type TeamRole = 'owner' | 'admin' | 'moderator' | 'viewer';

export type GuildAccessDto = {
	role: TeamRole;
	canEditConfiguration: boolean;
	canRemoveBot: boolean;
};

export type BillingCycle = 'monthly' | 'yearly';

export type InvoiceStatus = 'paid' | 'open' | 'refunded';

export type Invoice = {
	id: string;
	number: string;
	at: string;
	amountCents: number;
	status: InvoiceStatus;
	description: string;
};

export type PaymentMethod = {
	brand: string;
	last4: string;
	expiry: string;
};

export type Usage = {
	limitId: string;
	value: number;
};

export type BillingState = {
	tier: PlanTier;
	cycle: BillingCycle;
	renewsAt: string;
	cancelAtPeriodEnd: boolean;
	daysLeftInPeriod: number;
	daysInPeriod: number;
	paymentMethod: PaymentMethod | null;
	usage: Usage[];
	invoices: Invoice[];
};

export type GuildSettings = {
	locale: string;
	timezone: string;
	embedColor: string;
	botNickname: string;
};

export type GuildSettingsDto = GuildSettings & {
	discordFailures?: ('botNickname' | 'botAvatar' | 'appearance')[];
	setupCompleted: boolean;
	botAvatarUrl: string | null;
};

export type GuildSettingsPatch = Partial<GuildSettings> & {
	setupCompleted?: boolean;
	botAvatar?: string | null;
};
