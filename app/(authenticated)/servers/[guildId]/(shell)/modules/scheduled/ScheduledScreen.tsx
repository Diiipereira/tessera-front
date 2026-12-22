'use client';

import { CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ChannelPicker } from '@/components/discord/ChannelPicker';
import { MessageComposer } from '@/components/modules/MessageComposer';
import { MessagePreview } from '@/components/modules/MessagePreview';
import { ConfigItemPicker } from '@/components/modules/ConfigItemPicker';
import { ModulePage } from '@/components/modules/ModulePage';
import { SaveBar } from '@/components/modules/SaveBar';
import { SettingsSection } from '@/components/modules/SettingsSection';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { DateTimeInput } from '@/components/ui/DateTimeInput';
import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Switch } from '@/components/ui/Switch';
import { deepEqual, useConfigDraft, type SaveOutcome } from '@/lib/hooks/useConfigDraft';
import { useThrownFailure } from '@/lib/hooks/useApiFailure';
import { useRelativeTime } from '@/lib/hooks/useRelativeTime';
import { saveModuleResource } from '@/lib/module-client';
import { isScheduledMessages } from '@/lib/contracts/dashboard-v1';
import { loadScheduled } from '@/lib/scheduled-client';
import {
	MAX_SCHEDULED_MESSAGES,
	MAX_SCHEDULED_NAME_LENGTH,
	SCHEDULED_CHANNEL_KINDS,
	blankScheduledMessage,
	dateless,
	dayless,
	nameless,
	sendable,
	speechless,
	toSchedulePayload,
	toScheduledConfig,
	unroutable
} from '@/lib/modules/scheduled';
import { nextRuns, readSchedule, WEEKDAYS } from '@/lib/schedule';
import type { Channel } from '@/lib/types/discord';
import type { ScheduledConfig, ScheduledMessage } from '@/lib/types/module-configs';
import type { MessageVariable } from '@/lib/types/modules';
import { cn } from '@/lib/utils/cn';
import { newId } from '@/lib/utils/id';

type ScheduledScreenProps = {
	guildId: string;
	config: ScheduledConfig;
	defaultColor: string;
	version: number;
	channels: Channel[];
	variables: MessageVariable[];
	botName: string;
	botAvatarUrl: string | null;
	now: string;
};

export function ScheduledScreen({
	guildId,
	config,
	defaultColor,
	version,
	channels,
	variables,
	now,
	botName,
	botAvatarUrl
}: ScheduledScreenProps) {
	const t = useTranslations('modules.scheduled');
	const relativeTime = useRelativeTime();
	const explain = useThrownFailure();
	const format = useFormatter();
	const [previewNow, setPreviewNow] = useState(now);
	useEffect(() => {
		const timer = window.setInterval(() => {
			setPreviewNow(new Date().toISOString());
		}, 60_000);
		return () => {
			window.clearInterval(timer);
		};
	}, []);
	const rightNow = new Date(previewNow);
	const versionRef = useRef(version);

	const save = useCallback(
		async (next: ScheduledConfig): Promise<SaveOutcome<ScheduledConfig>> => {
			if (
				next.messages.some((message) => next.knownIds.includes(message.id) && !sendable(message))
			) {
				return {
					status: 'error',
					failure: {
						code: 'INVALID_SCHEDULE',
						fallback: 'Complete the saved message before saving'
					}
				};
			}
			let messages: ReturnType<typeof toSchedulePayload>;
			try {
				messages = toSchedulePayload(next.messages, next.timezone);
			} catch {
				return {
					status: 'error',
					failure: { code: 'INVALID_SCHEDULE', fallback: 'Invalid or ambiguous schedule time' }
				};
			}
			const removedIds = next.knownIds.filter(
				(id) => !next.messages.some((message) => message.id === id)
			);
			const written = await saveModuleResource(
				guildId,
				'scheduled',
				'scheduled',
				{ version: versionRef.current, enabled: next.enabled, config: {} },
				{ messages, revision: next.revision, removedIds },
				isScheduledMessages
			);
			if (written.status === 'error') return written;
			versionRef.current = written.state.version;
			if (written.status === 'conflict') {
				const stored = await loadScheduled(guildId);
				if (stored.status === 'error') return stored;
				return {
					status: 'conflict',
					current: toScheduledConfig(written.state, stored.page, defaultColor)
				};
			}
			return {
				status: 'saved',
				saved: toScheduledConfig(written.state, written.data, defaultColor)
			};
		},
		[guildId, defaultColor]
	);

	const form = useConfigDraft<ScheduledConfig>(config, { save, lockDuringSave: true });
	const draft = form.draft;

	const [selectedId, setSelectedId] = useState(draft.messages[0]?.id ?? null);
	const selected = draft.messages.find((message) => message.id === selectedId) ?? null;

	function update(id: string, patch: Partial<ScheduledMessage>) {
		form.set(
			'messages',
			draft.messages.map((message) => (message.id === id ? { ...message, ...patch } : message))
		);
	}

	function toggleDay(message: ScheduledMessage, day: (typeof WEEKDAYS)[number]) {
		update(message.id, {
			days: message.days.includes(day)
				? message.days.filter((entry) => entry !== day)
				: [...message.days, day]
		});
	}

	function whenLabel(message: ScheduledMessage): string {
		const schedule = readSchedule(message);

		if (schedule.kind === 'once') return t('when.once', { at: schedule.at.replace('T', ' ') });
		if (schedule.kind === 'daily') return t('when.daily', { time: schedule.time });
		if (schedule.kind === 'days') {
			const names = schedule.days.map((day) => t(`weekday.${day}`)).join(', ');
			return t('when.days', { days: names, time: schedule.time });
		}

		return t(`when.${schedule.kind}`);
	}

	const savedSchedule = form.saved.messages.find((message) => message.id === selectedId);
	const confirmed =
		selected !== null &&
		savedSchedule !== undefined &&
		draft.timezone === form.saved.timezone &&
		selected.enabled === savedSchedule.enabled &&
		deepEqual(readSchedule(selected), readSchedule(savedSchedule));
	const runs =
		selected && draft.enabled
			? nextRuns(selected, { now: rightNow, timezone: draft.timezone, confirmed })
			: [];
	const dropped =
		nameless(draft.messages) +
		unroutable(draft.messages) +
		speechless(draft.messages) +
		dayless(draft.messages) +
		dateless(draft.messages);

	return (
		<ModulePage
			editingLocked={form.state === 'saving'}
			readOnlyNavigation={
				<ConfigItemPicker items={draft.messages} selected={selectedId} onSelect={setSelectedId} />
			}
			moduleId="scheduled"
			icon={CalendarClock}
			title={t('title')}
			description={t('description')}
			enabled={draft.enabled}
			onEnabledChange={(next) => {
				form.set('enabled', next);
			}}
			saveBar={
				<SaveBar
					dirty={form.dirty}
					changedCount={form.changedCount}
					state={form.state}
					onDiscard={form.discard}
					onSave={() => {
						void form
							.save()
							.then((state) => {
								if (state === 'idle') toast.success(t('saved'));
							})
							.catch((error: unknown) => toast.error(explain(error)));
					}}
					onResolveConflict={form.resolveConflict}
				/>
			}
		>
			<SettingsSection
				title={t('list.title')}
				description={t('list.description')}
				action={
					<Button
						variant="outline"
						size="sm"
						disabled={draft.messages.length >= MAX_SCHEDULED_MESSAGES}
						onClick={() => {
							const message = blankScheduledMessage(newId('sm'), defaultColor);
							form.set('messages', [...draft.messages, message]);
							setSelectedId(message.id);
						}}
					>
						<Plus aria-hidden="true" />
						{t('new')}
					</Button>
				}
			>
				<p className="text-body-sm text-text-muted">
					{t.rich('list.timezone', {
						zone: draft.timezone,
						code: (chunks) => <span className="font-mono text-text">{chunks}</span>
					})}
				</p>

				{dropped > 0 ? (
					<p className="text-caption font-normal text-warning-fg">
						{t('list.dropped', { count: dropped })}
					</p>
				) : null}

				{draft.messages.length === 0 ? (
					<p className="text-body-sm text-text-muted">{t('list.empty')}</p>
				) : (
					<ul className="flex flex-col">
						{draft.messages.map((message) => (
							<li
								key={message.id}
								className="flex items-center gap-3 border-b border-border py-3 last:border-0"
							>
								<button
									type="button"
									onClick={() => {
										setSelectedId(message.id);
									}}
									className="min-w-0 flex-1 text-left"
								>
									<span
										className={cn(
											'block truncate text-body font-medium',
											message.id === selectedId ? 'text-primary' : 'text-text'
										)}
									>
										{message.name === '' ? t('untitled') : message.name}
									</span>
									<span className="block truncate text-caption font-normal text-text-muted">
										{whenLabel(message)}
									</span>
								</button>

								<Switch
									checked={message.enabled}
									aria-label={t('list.enable', {
										name: message.name === '' ? t('untitled') : message.name
									})}
									onCheckedChange={(next) => {
										update(message.id, { enabled: next });
									}}
								/>

								<Button
									variant="ghost"
									size="sm"
									iconOnly
									aria-label={t('list.edit', {
										name: message.name === '' ? t('untitled') : message.name
									})}
									onClick={() => {
										setSelectedId(message.id);
									}}
								>
									<Pencil aria-hidden="true" />
								</Button>

								<Button
									variant="ghost-danger"
									size="sm"
									iconOnly
									aria-label={t('list.delete', {
										name: message.name === '' ? t('untitled') : message.name
									})}
									onClick={() => {
										const rest = draft.messages.filter((entry) => entry.id !== message.id);
										form.set('messages', rest);
										if (selectedId === message.id) setSelectedId(rest[0]?.id ?? null);
									}}
								>
									<Trash2 aria-hidden="true" />
								</Button>
							</li>
						))}
					</ul>
				)}
			</SettingsSection>

			{selected ? (
				<>
					<SettingsSection title={t('form.title')}>
						<Field label={t('form.name')} hint={t('form.nameHint')}>
							<Input
								value={selected.name}
								maxLength={MAX_SCHEDULED_NAME_LENGTH}
								onChange={(event) => {
									update(selected.id, { name: event.target.value });
								}}
								placeholder={t('form.namePlaceholder')}
							/>
						</Field>

						<Field label={t('form.channel')}>
							<ChannelPicker
								channels={channels}
								kinds={SCHEDULED_CHANNEL_KINDS}
								value={selected.channelId}
								onValueChange={(next) => {
									update(selected.id, { channelId: next });
								}}
							/>
						</Field>

						<div className="flex flex-col gap-2">
							<span className="text-body-sm font-medium">{t('form.repeats')}</span>
							<SegmentedControl
								options={[
									{ value: 'once', label: t('form.once') },
									{ value: 'recurring', label: t('form.recurring') }
								]}
								value={selected.kind}
								onValueChange={(next) => {
									update(selected.id, { kind: next });
								}}
								label={t('form.kind')}
								className="w-fit"
							/>
						</div>

						{selected.kind === 'once' ? (
							<Field label={t('form.when')}>
								<DateTimeInput
									type="datetime-local"
									value={selected.runAt}
									onValueChange={(next) => {
										update(selected.id, { runAt: next });
									}}
									className="max-w-60"
								/>
							</Field>
						) : (
							<>
								<div className="flex flex-col gap-2">
									<span className="text-body-sm font-medium">{t('form.days')}</span>
									<div className="flex flex-wrap gap-1.5">
										{WEEKDAYS.map((day) => {
											const active = selected.days.includes(day);
											return (
												<button
													key={day}
													type="button"
													aria-pressed={active}
													aria-label={t(`weekday.${day}`)}
													onClick={() => {
														toggleDay(selected, day);
													}}
													className={cn(
														'grid size-9 place-items-center rounded-md border text-body-sm font-medium transition-colors duration-120 ease-out',
														active
															? 'border-primary bg-primary-subtle text-primary'
															: 'border-border bg-surface text-text-muted hover:border-border-strong hover:text-text'
													)}
												>
													{t(`weekdayShort.${day}`)}
												</button>
											);
										})}
									</div>
								</div>

								<Field label={t('form.time')} className="max-w-40">
									<DateTimeInput
										type="time"
										value={selected.timeOfDay}
										onValueChange={(next) => {
											update(selected.id, { timeOfDay: next });
										}}
									/>
								</Field>
							</>
						)}

						{runs.length > 0 ? (
							<div>
								<p className="mb-1.5 font-mono text-overline text-text-muted uppercase">
									{t('form.next', { count: runs.length })}
								</p>
								<ul className="flex flex-col gap-1">
									{runs.map((run) => (
										<li key={run} className="text-body-sm text-text-muted">
											{format.dateTime(new Date(run), {
												dateStyle: 'medium',
												timeStyle: 'short',
												timeZone: draft.timezone
											})}
										</li>
									))}
								</ul>
							</div>
						) : (
							<p className="text-caption font-normal text-warning-fg">{t('form.nothing')}</p>
						)}

						{selected.lastRunAt !== null ? (
							<p className="text-caption font-normal text-text-muted">
								{t('form.ranLast', { when: relativeTime(selected.lastRunAt, rightNow) })}
							</p>
						) : null}

						{!sendable(selected) ? (
							<p className="text-caption font-normal text-warning-fg">{t('form.incomplete')}</p>
						) : null}
					</SettingsSection>

					<SettingsSection title={t('message.title')}>
						<MessageComposer
							value={selected.message}
							onChange={(next) => {
								update(selected.id, { message: next });
							}}
							variables={variables}
						/>

						<MessagePreview
							message={selected.message}
							variables={variables}
							botName={botName}
							botAvatarUrl={botAvatarUrl}
						/>
					</SettingsSection>
				</>
			) : null}
		</ModulePage>
	);
}
