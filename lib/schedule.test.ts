import { describe, expect, it } from 'vitest';
import { nextRuns, readSchedule, type SchedulePreview } from './schedule';

function message(overrides: Partial<SchedulePreview> = {}): SchedulePreview {
	return {
		kind: 'recurring',
		runAt: '',
		days: ['mon'],
		timeOfDay: '09:00',
		...overrides
	};
}

describe('readSchedule', () => {
	it('names the days a weekly schedule runs on, in week order', () => {
		expect(readSchedule(message({ days: ['fri', 'mon'], timeOfDay: '19:00' }))).toEqual({
			kind: 'days',
			days: ['mon', 'fri'],
			time: '19:00'
		});
	});

	it('collapses a full week rather than listing seven days', () => {
		const every = message({ days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] });
		expect(readSchedule(every)).toEqual({ kind: 'daily', time: '09:00' });
	});

	it('reports no day picked as its own case, not as an empty list', () => {
		expect(readSchedule(message({ days: [] }))).toEqual({ kind: 'no-days' });
	});

	it('reports a one-off with no date as its own case', () => {
		expect(readSchedule(message({ kind: 'once', runAt: '' }))).toEqual({ kind: 'no-date' });
	});

	it('hands back the stored one-off date untouched, for the screen to format', () => {
		expect(readSchedule(message({ kind: 'once', runAt: '2026-09-02T22:00' }))).toEqual({
			kind: 'once',
			at: '2026-09-02T22:00'
		});
	});

	it('carries no human wording, so a language cannot leak out of here', () => {
		const shapes = [
			readSchedule(message({ days: ['fri'] })),
			readSchedule(message({ days: [] })),
			readSchedule(message({ kind: 'once', runAt: '2026-09-02T22:00' }))
		];

		expect(JSON.stringify(shapes)).not.toMatch(/friday|every|no days|once, on/i);
	});
});

describe('nextRuns', () => {
	const friday = { now: new Date('2026-09-04T13:00:00Z'), timezone: 'America/Sao_Paulo' };

	it('starts on the next local weekend date and crosses into the next week', () => {
		expect(nextRuns(message({ days: ['mon', 'fri', 'sat'] }), friday)).toEqual([
			'2026-09-05T12:00:00Z',
			'2026-09-07T12:00:00Z',
			'2026-09-11T12:00:00Z'
		]);
	});

	it('uses a confirmed cursor and continues from it', () => {
		expect(
			nextRuns(
				{ ...message(), nextRunAt: '2026-09-14T12:00:00Z' },
				{ ...friday, confirmed: true },
				2
			)
		).toEqual(['2026-09-14T12:00:00Z', '2026-09-21T12:00:00Z']);
	});

	it('chooses the first occurrence of a repeated local hour', () => {
		expect(
			nextRuns(
				message({ days: ['sun'], timeOfDay: '01:30' }),
				{ now: new Date('2026-10-24T10:00:00Z'), timezone: 'Europe/Lisbon' },
				1
			)
		).toEqual(['2026-10-25T00:30:00Z']);
	});

	it('shows the next valid local hour during a spring clock change', () => {
		expect(
			nextRuns(
				message({ days: ['sun'], timeOfDay: '02:30' }),
				{ now: new Date('2026-03-07T10:00:00Z'), timezone: 'America/New_York' },
				1
			)
		).toEqual(['2026-03-08T07:30:00Z']);
	});

	it('keeps an exact one-off and hides past or consumed dates', () => {
		const once = {
			...message({ kind: 'once', runAt: '2026-09-05T10:30' }),
			originalRunAt: '2026-09-05T13:30:42Z'
		};
		expect(nextRuns(once, friday)).toEqual(['2026-09-05T13:30:42Z']);
		expect(nextRuns(once, { ...friday, confirmed: true })).toEqual([]);
		expect(nextRuns({ ...once, runAt: '2026-09-01T00:00' }, friday)).toEqual([]);
	});

	it('hides disabled or incomplete schedules', () => {
		expect(nextRuns(message({ days: [] }), friday, 50)).toEqual([]);
		expect(nextRuns({ ...message(), enabled: false }, friday)).toEqual([]);
	});
});
