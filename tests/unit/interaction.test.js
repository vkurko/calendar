import {describe, expect, it} from 'vitest';
import {
    dragCandidate, prepareResize, resizeCandidate, selectCandidate
} from '../../packages/core/src/plugins/interaction/lib/actions.js';
import {createEvents} from '../../packages/core/src/lib/events.js';
import {createDate, createDuration, toISOString} from '../../packages/core/src/lib/date.js';

function createEvent(input) {
    return createEvents([input])[0];
}

function str(date) {
    return toISOString(date);
}

function strs({date, minResize, extraDuration}) {
    return {date: str(date), minResize: str(minResize), extraDuration: extraDuration?.seconds};
}

const SNAP = createDuration('00:30');
const HOUR = createDuration('01:00');
const DAY = createDuration({days: 1});

describe('prepareResize', () => {
    let timed = () => createEvent({start: '2026-11-03T10:00:00', end: '2026-11-03T12:00:00'});
    let allDay = () => createEvent({start: '2026-11-03', end: '2026-11-05', allDay: true});

    it('anchors the end of a timed event to its last slot', () => {
        expect(strs(prepareResize(timed(), false, false, false, SNAP))).toEqual({
            date: '2026-11-03T11:30:00', minResize: '2026-11-03T10:30:00', extraDuration: undefined
        });
    });

    it('anchors the start of a timed event to its first slot', () => {
        expect(strs(prepareResize(timed(), true, false, false, SNAP))).toEqual({
            date: '2026-11-03T10:00:00', minResize: '2026-11-03T11:30:00', extraDuration: undefined
        });
    });

    it('does not let an event shorter than the step grow by the limit', () => {
        let event = createEvent({start: '2026-11-03T10:00:00', end: '2026-11-03T10:15:00'});
        expect(strs(prepareResize(event, false, false, false, SNAP)).minResize).toBe('2026-11-03T10:15:00');
        expect(strs(prepareResize(event, true, false, false, SNAP)).minResize).toBe('2026-11-03T10:00:00');
    });

    it('adds a step to a zero duration event, which is shown one step long', () => {
        let event = createEvent({start: '2026-11-03T10:00:00', end: '2026-11-03T10:00:00'});
        expect(strs(prepareResize(event, false, false, true, SNAP))).toEqual({
            date: '2026-11-03T10:00:00', minResize: '2026-11-03T10:00:00', extraDuration: 1800
        });
    });

    it('anchors the end of an all-day event to the last day it occupies', () => {
        // The end is exclusive: the event occupies November 3 and 4
        expect(strs(prepareResize(allDay(), false, true, false, undefined))).toEqual({
            date: '2026-11-04T00:00:00', minResize: '2026-11-04T00:00:00', extraDuration: undefined
        });
    });

    it('anchors the start of an all-day event to its first day', () => {
        expect(strs(prepareResize(allDay(), true, true, false, undefined))).toEqual({
            date: '2026-11-03T00:00:00', minResize: '2026-11-04T00:00:00', extraDuration: undefined
        });
    });

    it('works without a step for a timed event in a grid of days', () => {
        // https://github.com/vkurko/calendar/issues/656
        let event = createEvent({start: '2026-11-03T10:00:00', end: '2026-11-04T12:00:00'});
        expect(strs(prepareResize(event, false, true, false, undefined))).toEqual({
            date: '2026-11-04T00:00:00', minResize: '2026-11-03T12:00:00', extraDuration: undefined
        });
        expect(strs(prepareResize(event, true, true, false, undefined))).toEqual({
            date: '2026-11-03T00:00:00', minResize: '2026-11-04T10:00:00', extraDuration: undefined
        });
    });

    it('keeps at least a day when the time of the end is not after the time of the start', () => {
        let event = createEvent({start: '2026-11-03T10:00:00', end: '2026-11-05T09:00:00'});
        expect(strs(prepareResize(event, false, true, false, undefined)).minResize).toBe('2026-11-04T09:00:00');
        expect(strs(prepareResize(event, true, true, false, undefined)).minResize).toBe('2026-11-04T10:00:00');
    });

    it('keeps the start and end limits on the same day for a zero duration event in a grid of days', () => {
        let event = createEvent({start: '2026-11-03T10:00:00'});
        expect(strs(prepareResize(event, true, true, true, undefined))).toEqual({
            date: '2026-11-03T00:00:00', minResize: '2026-11-03T10:00:00', extraDuration: undefined
        });
        expect(strs(prepareResize(event, false, true, true, undefined))).toEqual({
            date: '2026-11-03T00:00:00', minResize: '2026-11-03T10:00:00', extraDuration: undefined
        });
    });

    it('does not change the event', () => {
        let event = timed();
        prepareResize(event, false, false, false, SNAP);
        prepareResize(event, true, false, false, SNAP);
        expect([str(event.start), str(event.end)]).toEqual(['2026-11-03T10:00:00', '2026-11-03T12:00:00']);
    });
});

describe('candidates', () => {
    let event = () => createEvent({start: '2026-11-03T10:00:00', end: '2026-11-03T12:00:00', resourceIds: ['a', 'b']});
    let data = ({start, end, resourceIds}) => ({start: str(start), end: str(end), resourceIds});

    it('drag moves both dates and keeps the resources without a resource under the pointer', () => {
        let e = event();
        expect(data(dragCandidate(e, e, createDuration({days: 1, seconds: 1800})))).toEqual({
            start: '2026-11-04T10:30:00', end: '2026-11-04T12:30:00', resourceIds: ['a', 'b']
        });
        expect(str(e.start)).toBe('2026-11-03T10:00:00');
    });

    it('drag replaces the resource the event is dragged from', () => {
        let e = event();
        expect(dragCandidate(e, e, createDuration(0), {id: 'a'}, {id: 'c'}).resourceIds).toEqual(['b', 'c']);
        expect(dragCandidate(e, e, createDuration(0), {id: 'a'}, {id: 'a'}).resourceIds).toEqual(['b', 'a']);
        expect(e.resourceIds).toEqual(['a', 'b']);
    });

    it('resize of the end stops at the limit and cuts the delta', () => {
        let e = event();
        let {minResize} = prepareResize(e, false, false, false, SNAP);
        let [candidate, delta] = resizeCandidate(e, e, HOUR, false, minResize);
        expect(data(candidate)).toMatchObject({start: '2026-11-03T10:00:00', end: '2026-11-03T13:00:00'});
        expect(delta.seconds).toBe(3600);

        [candidate, delta] = resizeCandidate(e, e, createDuration(-4 * 3600), false, minResize);
        expect(data(candidate)).toMatchObject({start: '2026-11-03T10:00:00', end: '2026-11-03T10:30:00'});
        expect(delta.seconds).toBe(-5400);
    });

    it('resize of the start stops at the limit and cuts the delta', () => {
        let e = event();
        let {minResize} = prepareResize(e, true, false, false, SNAP);
        let [candidate, delta] = resizeCandidate(e, e, createDuration(-3600), true, minResize);
        expect(data(candidate)).toMatchObject({start: '2026-11-03T09:00:00', end: '2026-11-03T12:00:00'});
        expect(delta.seconds).toBe(-3600);

        [candidate, delta] = resizeCandidate(e, e, createDuration(4 * 3600), true, minResize);
        expect(data(candidate)).toMatchObject({start: '2026-11-03T11:30:00', end: '2026-11-03T12:00:00'});
        expect(delta.seconds).toBe(5400);
    });

    it('resize takes the side it does not change from the base', () => {
        let e = event();
        let base = {start: createDate('2026-11-03T09:00:00'), end: createDate('2026-11-03T14:00:00'), resourceIds: ['z']};
        let [candidate] = resizeCandidate(base, e, HOUR, false, e.start);
        expect(data(candidate)).toEqual({start: '2026-11-03T09:00:00', end: '2026-11-03T13:00:00', resourceIds: ['z']});
    });

    it('select extends forwards from the start slot', () => {
        let slot = {start: createDate('2026-11-03T10:00:00'), end: createDate('2026-11-03T10:30:00'), resourceIds: []};
        expect(data(selectCandidate(slot, slot, createDuration(0), SNAP)))
            .toMatchObject({start: '2026-11-03T10:00:00', end: '2026-11-03T10:30:00'});
        expect(data(selectCandidate(slot, slot, HOUR, SNAP)))
            .toMatchObject({start: '2026-11-03T10:00:00', end: '2026-11-03T11:30:00'});
    });

    it('select extends backwards and keeps the start slot', () => {
        let slot = {start: createDate('2026-11-03T10:00:00'), end: createDate('2026-11-03T10:30:00'), resourceIds: []};
        expect(data(selectCandidate(slot, slot, createDuration(-3600), SNAP)))
            .toMatchObject({start: '2026-11-03T09:00:00', end: '2026-11-03T10:30:00'});
        expect(str(slot.end)).toBe('2026-11-03T10:30:00');
    });

    it('select of days', () => {
        let slot = {start: createDate('2026-11-03'), end: createDate('2026-11-04'), resourceIds: []};
        expect(data(selectCandidate(slot, slot, createDuration({days: -2}), DAY)))
            .toMatchObject({start: '2026-11-01T00:00:00', end: '2026-11-04T00:00:00'});
    });
});
