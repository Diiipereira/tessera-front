import { apiBaseUrl, type GuildModuleStateDto } from '@/lib/api-url';
import { failureFrom, unreachable, type ApiFailure, type ErrorBody } from '@/lib/api-errors';

export type ModuleWriteResult =
	| { status: 'saved'; state: GuildModuleStateDto }
	| { status: 'conflict'; state: GuildModuleStateDto }
	| { status: 'error'; failure: ApiFailure };

export type ModulePatchBody = {
	version: number;
	enabled?: boolean;
	config?: Record<string, unknown>;
};

export type ModuleResourceResult<T> =
	| { status: 'saved'; state: GuildModuleStateDto; data: T; publicationFailures: string[] }
	| Extract<ModuleWriteResult, { status: 'conflict' | 'error' }>;

const invalidModuleResponse: ApiFailure = {
	code: 'BAD_GATEWAY',
	fallback: 'Invalid module response'
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isModuleState(value: unknown, moduleKey: string): value is GuildModuleStateDto {
	return (
		isRecord(value) &&
		value.key === moduleKey &&
		typeof value.enabled === 'boolean' &&
		typeof value.configured === 'boolean' &&
		isRecord(value.config) &&
		typeof value.version === 'number' &&
		Number.isSafeInteger(value.version) &&
		value.version >= 0
	);
}

export async function republishPanel(
	guildId: string,
	path: string,
	panelId: string
): Promise<boolean> {
	try {
		const response = await fetch(`${apiBaseUrl()}/guilds/${guildId}/${path}/${panelId}/publish`, {
			method: 'POST',
			credentials: 'include'
		});
		return response.ok;
	} catch {
		return false;
	}
}

export async function saveModuleResource<T>(
	guildId: string,
	moduleKey: string,
	path: string,
	module: ModulePatchBody,
	data: Record<string, unknown>
): Promise<ModuleResourceResult<T>> {
	try {
		const response = await fetch(`${apiBaseUrl()}/guilds/${guildId}/${path}`, {
			method: 'PUT',
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...data, module })
		});
		if (response.ok) {
			const saved: unknown = await response.json().catch(() => null);
			if (!isRecord(saved) || !isModuleState(saved.state, moduleKey))
				return { status: 'error', failure: invalidModuleResponse };
			const failures = saved.publicationFailures;
			return {
				status: 'saved',
				state: saved.state,
				data: saved as T,
				publicationFailures: Array.isArray(failures)
					? failures.filter((value): value is string => typeof value === 'string')
					: []
			};
		}

		const body = (await response.json().catch(() => ({}))) as ErrorBody;
		if (response.status === 409) {
			const state = await readModule(guildId, moduleKey);
			if (state !== null) return { status: 'conflict', state };
		}
		return { status: 'error', failure: failureFrom(body, response.status) };
	} catch (error) {
		return { status: 'error', failure: unreachable(error) };
	}
}

const moduleUrl = (guildId: string, moduleKey: string): string =>
	`${apiBaseUrl()}/guilds/${guildId}/modules/${moduleKey}`;

export async function readModule(
	guildId: string,
	moduleKey: string
): Promise<GuildModuleStateDto | null> {
	const response = await fetch(moduleUrl(guildId, moduleKey), {
		credentials: 'include',
		cache: 'no-store'
	});

	if (!response.ok) return null;

	const state: unknown = await response.json().catch(() => null);
	return isModuleState(state, moduleKey) ? state : null;
}

export async function patchModule(
	guildId: string,
	moduleKey: string,
	body: ModulePatchBody
): Promise<ModuleWriteResult> {
	try {
		const response = await fetch(moduleUrl(guildId, moduleKey), {
			method: 'PATCH',
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		if (response.ok) {
			const state: unknown = await response.json().catch(() => null);
			return isModuleState(state, moduleKey)
				? { status: 'saved', state }
				: { status: 'error', failure: invalidModuleResponse };
		}
		const failure = (await response.json().catch(() => ({}))) as ErrorBody;
		if (response.status === 409) {
			const current = await readModule(guildId, moduleKey);
			if (current) return { status: 'conflict', state: current };
		}
		return { status: 'error', failure: failureFrom(failure, response.status) };
	} catch (error) {
		return { status: 'error', failure: unreachable(error) };
	}
}

export type ModuleTestOutcome = 'sent' | 'not-ready' | 'channel-refused';

export type ModuleTestResult =
	{ status: 'ok'; outcome: ModuleTestOutcome } | { status: 'error'; failure: ApiFailure };

export async function sendModuleTest(
	guildId: string,
	moduleKey: string
): Promise<ModuleTestResult> {
	let response: Response;

	try {
		response = await fetch(`${moduleUrl(guildId, moduleKey)}/test`, {
			method: 'POST',
			credentials: 'include'
		});
	} catch (error) {
		return {
			status: 'error',
			failure: unreachable(error)
		};
	}

	if (!response.ok) {
		const failure = (await response.json().catch(() => ({}))) as ErrorBody;

		return { status: 'error', failure: failureFrom(failure, response.status) };
	}

	const body = (await response.json()) as { outcome: ModuleTestOutcome };

	return { status: 'ok', outcome: body.outcome };
}
