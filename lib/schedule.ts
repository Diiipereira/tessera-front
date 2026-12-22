import { Temporal } from '@js-temporal/polyfill';
import type { ScheduledMessage, Weekday } from '@/lib/types/module-configs';

export const WEEKDAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export type Schedule =
	| { kind: 'no-date' }
	| { kind: 'once'; at: string }
	| { kind: 'no-days' }
	| { kind: 'daily'; time: string }
	| { kind: 'days'; days: Weekday[]; time: string };

export type SchedulePreview = Pick<ScheduledMessage, 'kind' | 'runAt' | 'days' | 'timeOfDay'>;

export function readSchedule(message: SchedulePreview): Schedule {
	if (message.kind === 'once') {
		return message.runAt === '' ? { kind: 'no-date' } : { kind: 'once', at: message.runAt };
	}
	if (message.days.length === 0) return { kind: 'no-days' };
	if (message.days.length === 7) return { kind: 'daily', time: message.timeOfDay };

	return {
		kind: 'days',
		days: WEEKDAYS.filter((day) => message.days.includes(day)),
		time: message.timeOfDay
	};
}

interface PreviewOptions {
	now: Date;
	timezone: string;
	confirmed?: boolean;
}

const GRACE_MS = 3_600_000;

export function nextRuns(
	message: SchedulePreview &
		Partial<Pick<ScheduledMessage, 'enabled' | 'nextRunAt' | 'originalRunAt'>>,
	{ now, timezone, confirmed = false }: PreviewOptions,
	count = 3
): string[] {
	if (count <= 0 || message.enabled === false) return [];

	try {
		const nowMs = now.getTime();
		const due = confirmed && message.nextRunAt ? Temporal.Instant.from(message.nextRunAt) : null;
		const preferred = due && due.epochMilliseconds >= nowMs - GRACE_MS ? due.toString() : null;

		if (message.kind === 'once') {
			if (confirmed) return preferred ? [preferred] : [];
			if (message.runAt === '') return [];
			const original = message.originalRunAt ? Temporal.Instant.from(message.originalRunAt) : null;
			const originalLocal = original
				?.toZonedDateTimeISO(timezone)
				.toPlainDateTime()
				.toString({ smallestUnit: 'minute' });
			const instant =
				original !== null && originalLocal === message.runAt
					? original
					: Temporal.PlainDateTime.from(message.runAt)
							.toZonedDateTime(timezone, { disambiguation: 'reject' })
							.toInstant();
			return instant.epochMilliseconds > nowMs ? [instant.toString()] : [];
		}

		if (message.days.length === 0) return [];
		const time = Temporal.PlainTime.from(message.timeOfDay);
		const found = preferred ? [preferred] : [];
		const after = Math.max(nowMs, due?.epochMilliseconds ?? nowMs);
		let day = Temporal.Instant.fromEpochMilliseconds(after)
			.toZonedDateTimeISO(timezone)
			.toPlainDate();
		for (let elapsed = 0; elapsed <= count * 7 && found.length < count; elapsed += 1) {
			const weekday = WEEKDAYS[day.dayOfWeek - 1];
			if (weekday && message.days.includes(weekday)) {
				const instant = day
					.toPlainDateTime(time)
					.toZonedDateTime(timezone, { disambiguation: 'compatible' })
					.toInstant();
				if (instant.epochMilliseconds > after) found.push(instant.toString());
			}
			day = day.add({ days: 1 });
		}
		return found;
	} catch {
		return [];
	}
}
