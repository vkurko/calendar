import {describe, expect, it} from 'vitest';
import {createDay} from '../../packages/core/src/lib/chunks.js';
import {createDate, createDuration} from '../../packages/core/src/lib/date.js';
import {createEvents} from '../../packages/core/src/lib/events.js';
import {createChunks, groupChunks} from '../../packages/core/src/plugins/time-grid/lib.js';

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
