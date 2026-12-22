'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigationHold } from '@/components/providers/navigation-blocker-context';
import { useGuildAccess } from '@/components/providers/guild-access-context';
import type { ApiFailure } from '@/lib/api-errors';

export type SaveState = 'idle' | 'saving' | 'conflict';

export type ConflictChoice = 'reload' | 'keep-mine';

export type SaveOutcome<T> =
	| { status: 'saved'; saved: T }
	| { status: 'conflict'; current: T }
	| { status: 'error'; failure: ApiFailure };

export type ConfigDraftOptions<T> = {
	save?: (draft: T) => Promise<SaveOutcome<T>>;
	lockDuringSave?: boolean;
};

export class ConfigSaveError extends Error {
	readonly failure: ApiFailure;

	constructor(failure: ApiFailure) {
		super(failure.fallback);
		this.name = 'ConfigSaveError';
		this.failure = failure;
	}
}

export type ConfigDraft<T> = {
	draft: T;
	saved: T;
	dirty: boolean;
	changedCount: number;
	changedKeys: (keyof T)[];
	state: SaveState;
	set: <K extends keyof T>(key: K, value: T[K]) => void;
	patch: (values: Partial<T>) => void;
	discard: () => void;
	save: () => Promise<SaveState>;
	resolveConflict: (choice: ConflictChoice) => void;
	armConflict: () => void;
};

export function deepEqual(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;

	if (Array.isArray(a) || Array.isArray(b)) {
		if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
		return a.every((entry, index) => deepEqual(entry, b[index]));
	}

	const left = a as Record<string, unknown>;
	const right = b as Record<string, unknown>;
	const keys = Object.keys(left);
	if (keys.length !== Object.keys(right).length) return false;
	return keys.every((key) => Object.hasOwn(right, key) && deepEqual(left[key], right[key]));
}

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rebase(current: unknown, submitted: unknown, confirmed: unknown): unknown {
	if (deepEqual(current, submitted)) return confirmed;
	if (!record(current) || !record(submitted) || !record(confirmed)) return current;
	const merged = Object.fromEntries(
		Object.entries(confirmed).filter(
			([key]) => !Object.hasOwn(submitted, key) || Object.hasOwn(current, key)
		)
	);
	for (const key of Object.keys(current)) {
		if (!deepEqual(current[key], submitted[key]))
			merged[key] = rebase(current[key], submitted[key], confirmed[key]);
	}
	return merged;
}

export function useConfigDraft<T extends object>(
	initial: T,
	options: ConfigDraftOptions<T> = {}
): ConfigDraft<T> {
	const [saved, setSaved] = useState<T>(initial);
	const [draft, setDraft] = useState<T>(initial);
	const [state, setState] = useState<SaveState>('idle');

	const conflictArmed = useRef(false);
	const theirs = useRef<T | null>(null);
	const write = options.save;
	const readOnly = useGuildAccess()?.canEditConfiguration === false;
	const lock = options.lockDuringSave ?? false;
	const saving = useRef(false);

	const changedKeys = useMemo(
		() => (Object.keys(draft) as (keyof T)[]).filter((key) => !deepEqual(draft[key], saved[key])),
		[draft, saved]
	);

	const unsaved = !readOnly && (changedKeys.length > 0 || state === 'conflict');
	const holdId = useId();
	const { hold, release } = useNavigationHold();

	useEffect(() => {
		if (unsaved) hold(holdId);
		else release(holdId);

		return () => {
			release(holdId);
		};
	}, [unsaved, holdId, hold, release]);

	useEffect(() => {
		if (!unsaved) return;

		const warn = (event: BeforeUnloadEvent) => {
			event.preventDefault();
		};

		window.addEventListener('beforeunload', warn);

		return () => {
			window.removeEventListener('beforeunload', warn);
		};
	}, [unsaved]);

	const set = useCallback(
		<K extends keyof T>(key: K, value: T[K]) => {
			if (readOnly || (lock && saving.current)) return;
			setDraft((current) => ({ ...current, [key]: value }));
		},
		[lock, readOnly]
	);

	const patch = useCallback(
		(values: Partial<T>) => {
			if (readOnly || (lock && saving.current)) return;
			setDraft((current) => ({ ...current, ...values }));
		},
		[lock, readOnly]
	);

	const discard = useCallback(() => {
		if (saving.current) return;
		setDraft(saved);
		setState('idle');
	}, [saved]);

	const save = useCallback(async (): Promise<SaveState> => {
		if (readOnly)
			throw new ConfigSaveError({ code: 'FORBIDDEN', fallback: 'Configuration is read-only' });
		if (saving.current) return 'saving';
		saving.current = true;
		setState('saving');

		try {
			if (!write && conflictArmed.current) {
				conflictArmed.current = false;
				setState('conflict');
				return 'conflict';
			}

			const outcome: SaveOutcome<T> = write
				? await write(draft)
				: { status: 'saved', saved: draft };
			if (outcome.status === 'conflict') {
				theirs.current = outcome.current;
				setState('conflict');
				return 'conflict';
			}
			if (outcome.status === 'error') throw new ConfigSaveError(outcome.failure);

			setSaved(outcome.saved);
			setDraft((current) => rebase(current, draft, outcome.saved) as T);
			setState('idle');
			return 'idle';
		} catch (error: unknown) {
			setState('idle');
			throw error;
		} finally {
			saving.current = false;
		}
	}, [draft, readOnly, write]);

	const resolveConflict = useCallback(
		(choice: ConflictChoice) => {
			const current = theirs.current;

			if (choice === 'reload') {
				setSaved(current ?? saved);
				setDraft(current ?? saved);
			} else if (current !== null) {
				setSaved(current);
			} else {
				setSaved(draft);
			}

			theirs.current = null;
			setState('idle');
		},
		[draft, saved]
	);

	const armConflict = useCallback(() => {
		conflictArmed.current = true;
	}, []);

	return {
		draft,
		saved,
		dirty: changedKeys.length > 0,
		changedCount: changedKeys.length,
		changedKeys,
		state,
		set,
		patch,
		discard,
		save,
		resolveConflict,
		armConflict
	};
}
