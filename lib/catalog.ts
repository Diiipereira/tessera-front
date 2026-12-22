import { unstable_cache } from 'next/cache';
import { apiBaseUrl } from '@/lib/api-url';

const CATALOG_REVALIDATE_SECONDS = 3600;

export type CatalogOption = {
	value: string;
	i18nLabel: string;
};

export type CatalogField = {
	key: string;
	type: string;
	i18nLabel: string;
	i18nDescription: string;
	required: boolean;
	default?: unknown;
	options?: CatalogOption[];
	constraints?: Record<string, number | string | boolean | string[]>;
};

export type CatalogModule = {
	key: string;
	category: string;
	i18nLabel: string;
	i18nDescription: string;
	fields: CatalogField[];
};

export type CatalogCommand = {
	name: string;
	module: string | null;
};

type CatalogResult<T> = { status: 'ok'; items: T[] } | { status: 'unavailable' };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCommand(value: unknown): value is CatalogCommand {
	return (
		isRecord(value) &&
		typeof value.name === 'string' &&
		(typeof value.module === 'string' || value.module === null)
	);
}

function isField(value: unknown): value is CatalogField {
	return (
		isRecord(value) &&
		typeof value.key === 'string' &&
		typeof value.type === 'string' &&
		typeof value.i18nLabel === 'string' &&
		typeof value.i18nDescription === 'string' &&
		typeof value.required === 'boolean' &&
		(value.options === undefined ||
			(Array.isArray(value.options) &&
				value.options.every(
					(option: unknown) =>
						isRecord(option) &&
						typeof option.value === 'string' &&
						typeof option.i18nLabel === 'string'
				)))
	);
}

function isModule(value: unknown): value is CatalogModule {
	return (
		isRecord(value) &&
		typeof value.key === 'string' &&
		typeof value.category === 'string' &&
		typeof value.i18nLabel === 'string' &&
		typeof value.i18nDescription === 'string' &&
		Array.isArray(value.fields) &&
		value.fields.every(isField)
	);
}

async function read<T>(
	url: string,
	key: string,
	isItem: (value: unknown) => value is T
): Promise<T[]> {
	const response = await fetch(url, {
		cache: 'no-store',
		redirect: 'error',
		signal: AbortSignal.timeout(8_000)
	});
	if (!response.ok) throw new Error('Public catalog unavailable');
	const body: unknown = await response.json();
	const items = isRecord(body) ? body[key] : null;
	if (!Array.isArray(items) || !items.every(isItem)) throw new Error('Invalid public catalog');
	return items;
}

const cachedModules = unstable_cache(
	(url: string) => read(url, 'modules', isModule),
	['public-module-catalog'],
	{ revalidate: CATALOG_REVALIDATE_SECONDS }
);
const cachedCommands = unstable_cache(
	(url: string) => read(url, 'commands', isCommand),
	['public-command-catalog'],
	{ revalidate: CATALOG_REVALIDATE_SECONDS }
);

export async function loadModuleCatalog(): Promise<CatalogResult<CatalogModule>> {
	try {
		return { status: 'ok', items: await cachedModules(`${apiBaseUrl()}/modules`) };
	} catch {
		return { status: 'unavailable' };
	}
}

export async function loadCommandCatalog(): Promise<CatalogResult<CatalogCommand>> {
	try {
		return { status: 'ok', items: await cachedCommands(`${apiBaseUrl()}/commands`) };
	} catch {
		return { status: 'unavailable' };
	}
}

export const fieldsOf = (catalog: CatalogModule[], key: string): CatalogField[] =>
	catalog.find((module) => module.key === key)?.fields ?? [];

export const commandsOf = (catalog: CatalogCommand[], key: string): CatalogCommand[] =>
	catalog.filter((command) => command.module === key);

const NO_DESCRIPTION = '—';

export type RegistryText = {
	(key: string): string;
	has: (key: string) => boolean;
};

export const describeCommand = (registry: RegistryText, name: string): string => {
	const key = `commands.${name}.description`;

	return registry.has(key) ? registry(key) : NO_DESCRIPTION;
};

export const nameModule = (registry: RegistryText, module: string): string => {
	const key = `modules.${module}.label`;

	return registry.has(key) ? registry(key) : module;
};
