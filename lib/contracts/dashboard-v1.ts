import * as z from 'zod/mini';

const textOrNull = z.nullable(z.string());
const timestamp = z.iso.datetime({ offset: true });
const timestampOrNull = z.nullable(timestamp);

export const sessionIdentitySchema = z.object({
	id: z.string(),
	username: z.string(),
	globalName: textOrNull,
	avatarHash: textOrNull,
	locale: z.string(),
	isPlatformStaff: z.boolean()
});

const sessionSchema = z.object({
	id: z.string(),
	current: z.boolean(),
	createdAt: timestamp,
	lastSeenAt: timestamp,
	expiresAt: timestamp,
	ip: textOrNull,
	userAgent: textOrNull
});

export const sessionListSchema = z.array(sessionSchema);

const guildCardSchema = z.object({
	id: z.string(),
	name: z.string(),
	iconHash: textOrNull,
	owner: z.boolean(),
	reachedBySeat: z.boolean(),
	memberCount: z.nullable(z.int()),
	planKey: textOrNull,
	botPermissions: textOrNull
});

export const guildDirectorySchema = z.object({
	managed: z.array(guildCardSchema),
	available: z.array(guildCardSchema)
});

export const guildAccessSchema = z.object({
	role: z.enum(['owner', 'admin', 'moderator', 'viewer']),
	canEditConfiguration: z.boolean(),
	canRemoveBot: z.boolean()
});

const guildChannelSchema = z.object({
	id: z.string(),
	name: z.string(),
	type: z.int(),
	parentId: textOrNull
});

export const guildChannelListSchema = z.object({ channels: z.array(guildChannelSchema) });

const guildRoleSchema = z.object({
	id: z.string(),
	name: z.string(),
	color: z.string(),
	managed: z.boolean(),
	everyone: z.boolean()
});

export const guildRoleListSchema = z.object({ roles: z.array(guildRoleSchema) });

export const guildModuleSchema = z.object({
	key: z.string(),
	enabled: z.boolean(),
	configured: z.boolean(),
	config: z.record(z.string(), z.unknown()),
	version: z.int().check(z.gte(0))
});

export const guildModuleListSchema = z.object({ modules: z.array(guildModuleSchema) });

const scheduledMessageSchema = z.object({
	id: z.string(),
	name: z.string(),
	channelId: z.string(),
	kind: z.enum(['once', 'recurring']),
	runAt: timestampOrNull,
	days: z.array(z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])),
	timeOfDay: z.string().check(z.regex(/^([01]\d|2[0-3]):[0-5]\d$/)),
	enabled: z.boolean(),
	content: z.string(),
	embed: z.record(z.string(), z.unknown()),
	timezone: z.string(),
	lastRunAt: timestampOrNull,
	nextRunAt: timestampOrNull
});

export const scheduledMessagesSchema = z.object({
	revision: z.string(),
	messages: z.array(scheduledMessageSchema),
	timezone: z.string()
});

export const scheduledSaveResponseSchema = z.extend(scheduledMessagesSchema, {
	state: z.optional(guildModuleSchema)
});

export type AuthenticatedUserDto = z.infer<typeof sessionIdentitySchema>;
export type SessionSummaryDto = z.infer<typeof sessionSchema>;
export type GuildCardDto = z.infer<typeof guildCardSchema>;
export type GuildListDto = z.infer<typeof guildDirectorySchema>;
export type GuildAccessDto = z.infer<typeof guildAccessSchema>;
export type GuildChannelDto = z.infer<typeof guildChannelSchema>;
export type GuildChannelListDto = z.infer<typeof guildChannelListSchema>;
export type GuildRoleDto = z.infer<typeof guildRoleSchema>;
export type GuildRoleListDto = z.infer<typeof guildRoleListSchema>;
export type GuildModuleStateDto = z.infer<typeof guildModuleSchema>;
export type GuildModuleListDto = z.infer<typeof guildModuleListSchema>;
export type ScheduledMessageDto = z.infer<typeof scheduledMessageSchema>;
export type ScheduledMessagesDto = z.infer<typeof scheduledMessagesSchema>;

export const isSessionIdentity = (value: unknown): value is AuthenticatedUserDto =>
	sessionIdentitySchema.safeParse(value).success;

export const isSessionList = (value: unknown): value is SessionSummaryDto[] =>
	sessionListSchema.safeParse(value).success;

export const isGuildDirectory = (value: unknown): value is GuildListDto =>
	guildDirectorySchema.safeParse(value).success;

export const isGuildAccess = (value: unknown): value is GuildAccessDto =>
	guildAccessSchema.safeParse(value).success;

export const isGuildChannelList = (value: unknown): value is GuildChannelListDto =>
	guildChannelListSchema.safeParse(value).success;

export const isGuildRoleList = (value: unknown): value is GuildRoleListDto =>
	guildRoleListSchema.safeParse(value).success;

export const isGuildModule = (value: unknown): value is GuildModuleStateDto =>
	guildModuleSchema.safeParse(value).success;

export const isGuildModuleList = (value: unknown): value is GuildModuleListDto =>
	guildModuleListSchema.safeParse(value).success;

export const isScheduledMessages = (value: unknown): value is ScheduledMessagesDto =>
	scheduledMessagesSchema.safeParse(value).success;
