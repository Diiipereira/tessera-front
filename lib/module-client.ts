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
			const saved = (await response.json()) as T & {
				state: GuildModuleStateDto;
				publicationFailures?: string[];
			};
			return {
				status: 'saved',
				state: saved.state,
				data: saved,
				publicationFailures: saved.publicationFailures ?? []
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

	return (await response.json()) as GuildModuleStateDto;
}

export async function patchModule(
	guildId: string,
	moduleKey: string,
	body: ModulePatchBody
): Promise<ModuleWriteResult> {
	let response: Response;

	try {
		response = await fetch(moduleUrl(guildId, moduleKey), {
			method: 'PATCH',
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
	} catch (error) {
		return {
			status: 'error',
			failure: unreachable(error)
		};
	}

	if (response.ok) {
		return { status: 'saved', state: (await response.json()) as GuildModuleStateDto };
	}

	const failure = (await response.json().catch(() => ({}))) as ErrorBody;

	if (response.status === 409) {
		const current = await readModule(guildId, moduleKey);

		if (current === null) {
			return { status: 'error', failure: failureFrom(failure, response.status) };
		}

		return { status: 'conflict', state: current };
	}

	return { status: 'error', failure: failureFrom(failure, response.status) };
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
