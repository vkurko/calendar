import {
    addDay, addDuration, cloneDate, copyTime, createDuration, datesEqual, setMidnight, subtractDay, subtractDuration
} from '#lib';

/**
 * Prepare resizing of an event.
 *
 * The date under the pointer is compared with the anchor `date`, and the difference is added to the start or
 * the end of the event. So the anchor must belong to the event and not to the chunk being resized, as the
 * chunk is cut by the visible part of the grid.
 * @param event
 * @param fromStart     whether the start of the event is resized
 * @param allDay        whether the event is resized in a grid of days, where a cell is a day
 * @param zeroDuration  whether the event is shown as a zero duration one
 * @param snapDuration  the step in grids with time slots, there is none in grids of days
 * @return {{date, minResize, extraDuration}} the anchor date, the limit the resized side can't go beyond
 *     and the duration added to the end of a zero duration event, which is shown one step long
 */
export function prepareResize(event, fromStart, allDay, zeroDuration, snapDuration) {
    let date, minResize, extraDuration;
    if (fromStart) {
        minResize = cloneDate(event.end);
        if (allDay) {
            copyTime(minResize, event.start);
            if (minResize >= event.end && !zeroDuration) {
                subtractDay(minResize);
            }
        } else {
            subtractDuration(minResize, snapDuration);
            if (minResize < event.start) {
                minResize = event.start;
            }
        }
        // Correct the date in case the start of the event falls on a hidden day.
        // In all-day grids the date must point to the day cell the event starts in
        date = allDay ? setMidnight(cloneDate(event.start)) : event.start;
    } else {
        minResize = cloneDate(event.start);
        if (allDay) {
            copyTime(minResize, event.end);
            if (minResize <= event.start && !zeroDuration) {
                addDay(minResize);
            }
        } else {
            addDuration(minResize, snapDuration);
            if (minResize > event.end) {
                minResize = event.end;
            }
        }
        // Correct the date in case the end of the event falls on a hidden day.
        // In all-day grids the date must point to the last day cell the event occupies
        if (allDay) {
            date = setMidnight(cloneDate(event.end));
            if (!zeroDuration && datesEqual(date, event.end)) {
                subtractDay(date);
            }
        } else {
            date = event.end;
            if (!zeroDuration) {
                date = subtractDuration(cloneDate(date), snapDuration);
            }
        }

        // Handle zero-duration events
        if (zeroDuration && !allDay) {
            extraDuration = snapDuration;
        }
    }

    return {date, minResize, extraDuration};
}

/**
 * The functions below calculate the candidate: the dates and resources the event gets if the pointer is
 * released at the current position. The position is given by `delta`, which is how far the pointer is from
 * the anchor date. The candidate starts as a copy of `base`, the preview event at its last allowed position.
 */

/**
 * @return {Array} the candidate and the delta, which is cut when the resized side reaches its limit
 */
export function resizeCandidate(base, event, delta, fromStart, minResize, extraDuration) {
    let candidate = copyEventData({}, base);
    if (fromStart) {
        candidate.start = addDuration(cloneDate(event.start), delta);
        if (candidate.start > minResize) {
            candidate.start = minResize;
            delta = createDuration((minResize - event.start) / 1000);
        }
    } else {
        candidate.end = addDuration(cloneDate(event.end), delta);
        if (extraDuration) {
            addDuration(candidate.end, extraDuration);
        }
        if (candidate.end < minResize) {
            candidate.end = minResize;
            delta = createDuration((minResize - event.end) / 1000);
        }
    }

    return [candidate, delta];
}

/**
 * @param base
 * @param event       the dummy event of the slot the selection has started in
 * @param delta
 * @param selectStep  the duration of that slot
 */
export function selectCandidate(base, event, delta, selectStep) {
    let candidate = copyEventData({}, base);
    candidate.end = addDuration(cloneDate(event.end), delta);
    if (candidate.end < event.end) {
        // Selecting backwards
        candidate.start = subtractDuration(candidate.end, selectStep);
        candidate.end = event.end;
    } else {
        candidate.start = event.start;
    }

    return candidate;
}

/**
 * @param base
 * @param event
 * @param delta
 * @param resource     the resource the event is dragged from, in views that have resources
 * @param newResource  the resource under the pointer
 */
export function dragCandidate(base, event, delta, resource, newResource) {
    let candidate = copyEventData({}, base);
    candidate.start = addDuration(cloneDate(event.start), delta);
    candidate.end = addDuration(cloneDate(event.end), delta);
    if (resource) {
        candidate.resourceIds = event.resourceIds.filter(id => id !== resource.id);
        candidate.resourceIds.push(newResource.id);
    }

    return candidate;
}

/**
 * Copy the data an action changes, a new object is returned to trigger the reactivity
 */
export function copyEventData(target, source) {
    target.start = source.start;
    target.end = source.end;
    target.resourceIds = source.resourceIds;
    return {...target};
}

/**
 * Create the preview event of a selection
 */
export function createSelectEvent(event, backgroundColor) {
    return {
        id: '{select}',
        allDay: event.allDay,
        start: event.start,
        title: '',
        display: 'preview',
        extendedProps: {},
        backgroundColor,
        resourceIds: event.resourceIds,
        classNames: [],
        styles: []
    };
}
