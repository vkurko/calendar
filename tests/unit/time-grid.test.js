import {describe, expect, it} from 'vitest';
import {createDay} from '../../packages/core/src/lib/chunks.js';
import {createDate, createDuration} from '../../packages/core/src/lib/date.js';
import {createEvents} from '../../packages/core/src/lib/events.js';
import {slotTimeLimits} from '../../packages/core/src/plugins/time-grid/derived.js';
import {createChunks, groupChunks} from '../../packages/core/src/plugins/time-grid/lib.js';
import {dayTimeLimits} from '../../packages/core/src/plugins/timeline/derived.js';

/**
 * Group events given as [start, end] of the same day, without `end` if it is not given,
 * and return [column, number of columns] of each one
 */
function group(items, slotDuration = '00:30') {
    let limits = {min: createDuration('00:00'), max: createDuration('24:00')};
    let days = [createDay(createDate('2026-10-08'), 1, 1, undefined, {}, [], limits)];
    let events = createEvents(items.map(([start, end]) => ({
        start: `2026-10-08T${start}:00`,
        end: end && `2026-10-08T${end}:00`
    })));
    let chunks = events.flatMap(event => createChunks(event, days));
    groupChunks(chunks, createDuration(slotDuration));

    return chunks.map(chunk => [chunk.groupColumn, chunk.group.columns.length]);
}

describe('groupChunks', () => {
    it('places overlapping events side by side', () => {
        expect(group([['10:00', '11:00'], ['10:30', '11:30']])).toEqual([[0, 2], [1, 2]]);
        expect(group([['10:00', '11:00'], ['11:00', '12:00']])).toEqual([[0, 1], [0, 1]]);
    });

    it('places events with no length side by side when they start at the same time', () => {
        // https://github.com/vkurko/calendar/issues/377
        expect(group([['10:00'], ['10:00']])).toEqual([[0, 2], [1, 2]]);
        expect(group([['10:00', '10:00'], ['10:00', '10:00'], ['10:00', '10:00']])).toEqual([[0, 3], [1, 3], [2, 3]]);
        expect(group([['10:00'], ['10:00', '11:00']])).toEqual([[0, 2], [1, 2]]);
        expect(group([['10:00', '11:00'], ['10:00']])).toEqual([[0, 2], [1, 2]]);
    });

    it('reserves one slot for an event with no length', () => {
        expect(group([['10:00'], ['10:15', '11:00']])).toEqual([[0, 2], [1, 2]]);
        expect(group([['10:00'], ['10:30', '11:00']])).toEqual([[0, 1], [0, 1]]);
        expect(group([['10:00'], ['10:15', '11:00']], '00:15')).toEqual([[0, 1], [0, 1]]);
        // The last event is next to the second one, which ends at 11:15 on the screen
        expect(group([['09:00', '11:00'], ['10:45'], ['11:00', '12:00']])).toEqual([[0, 2], [1, 2], [0, 2]]);
    });
});

describe.each([
    ['timeGrid', state => slotTimeLimits(state)()],
    ['timeline', state => Object.values(dayTimeLimits(state)())[0]]
])('flexibleSlotTimeLimits in %s', (name, getLimits) => {
    let date = createDate('2026-10-08');

    /**
     * Get the limits, in hours, that the event gives to slots from 08:00 to 18:00, and whether it is shown there
     */
    function limitsFor(start, end, slotDuration = '00:30') {
        let filteredEvents = createEvents([{start: `2026-10-08T${start}:00`, end: end && `2026-10-08T${end}:00`}]);
        let limits = getLimits({
            filteredEvents,
            viewDates: [date],
            options: {
                flexibleSlotTimeLimits: true,
                slotDuration: createDuration(slotDuration),
                slotMinTime: createDuration('08:00'),
                slotMaxTime: createDuration('18:00')
            }
        });
        let days = [createDay(date, 1, 1, undefined, {}, [], limits)];

        return [limits.min.seconds / 3600, limits.max.seconds / 3600, createChunks(filteredEvents[0], days).length === 1];
    }

    it('extends the slots to the event', () => {
        expect(limitsFor('10:00', '11:00')).toEqual([8, 18, true]);
        expect(limitsFor('07:00', '09:00')).toEqual([7, 18, true]);
        expect(limitsFor('19:00', '20:00')).toEqual([8, 20, true]);
    });

    it('makes room for an event with no length', () => {
        expect(limitsFor('07:00')).toEqual([7, 18, true]);
        expect(limitsFor('17:30')).toEqual([8, 18, true]);
        expect(limitsFor('18:00')).toEqual([8, 18.5, true]);
        expect(limitsFor('20:00')).toEqual([8, 20.5, true]);
        expect(limitsFor('20:00', '20:00', '01:00')).toEqual([8, 21, true]);
        // The slots do not go past midnight
        expect(limitsFor('23:45')).toEqual([8, 24, true]);
    });
});
