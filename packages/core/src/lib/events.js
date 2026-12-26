import {
    addDay, cloneDate, createDate, datesEqual, noTimePart, setMidnight, toISOString, toLocalDate
} from './date.js';
import {createElement} from './dom.js';
import {assign, createSource, isArray, isFunction, length} from './utils.js';
import {toViewWithLocalDates} from './view.js';

let eventId = 1;
export function createEvents(input, offset = undefined) {
    let events = [];
    for (let event of input) {
        // An event without a start is not added
        if (event.start == null) {
            continue;
        }
        let start = createDate(event.start, offset);
        let result = {
            id: event.id != null ? String(event.id) : `{generated-${eventId++}}`,
            resourceIds: toArrayProp(event, 'resourceId').map(String),
            allDay: event.allDay ?? (noTimePart(event.start) && (event.end == null || noTimePart(event.end))),
            start,
            // Without an end the event has no length, an all-day event gets one day below
            end: event.end == null ? cloneDate(start) : createDate(event.end, offset),
            title: event.title ?? '',
            editable: event.editable,
            startEditable: event.startEditable,
            durationEditable: event.durationEditable,
            display: event.display ?? 'auto',
            layoutGroup: event.layoutGroup?.toString(),
            extendedProps: event.extendedProps ?? {},
            backgroundColor: event.backgroundColor ?? event.color,
            textColor: event.textColor,
            classNames: toArrayProp(event, 'className'),
            styles: toArrayProp(event, 'style')
        };

        if (result.allDay) {
            // Make sure all-day events start and end at midnight
            setMidnight(result.start);
            let end = cloneDate(result.end);
            setMidnight(result.end);
            if (
                !datesEqual(result.end, end) ||
                datesEqual(result.end, result.start)  /** @see https://github.com/vkurko/calendar/issues/50 */
            ) {
                addDay(result.end);
            }
        }

        events.push(result);
    }

    return events;
}

function toArrayProp(input, propName) {
    let result = input[propName + 's'] ?? input[propName] ?? [];
    return isArray(result) ? result : [result];
}

export function createEventSources(input) {
    return input.map(source => ({
        events: source.events,
        ...createSource(source)
    }));
}

export function createEventTimeText(chunk, displayEventEnd, _intlEventTime) {
    return _intlEventTime.formatRange(
        chunk.start,
        displayEventEnd && chunk.event.display !== 'pointer' && !chunk.zeroDuration ? chunk.end : null
    );
}

export function createDefaultEventContent(chunk, timeText, theme) {
    let domNodes;
    switch (chunk.event.display) {
        case 'background':
            domNodes = [];
            break;
        case 'pointer':
            domNodes = chunk.event.allDay ? [] : [createTimeElement(timeText, chunk, theme)];
            break;
        default:
            domNodes = [
                ...chunk.event.allDay ? [] : [createTimeElement(timeText, chunk, theme)],
                createElement('h4', theme.eventTitle, chunk.event.title)
            ];
    }

    return {domNodes};
}

function createTimeElement(timeText, chunk, theme) {
    return createElement(
        'time',
        theme.eventTime,
        timeText,
        [['datetime', toISOString(chunk.start)]]
    );
}

export function createEventClasses(eventClassNames, event, _view) {
    let result = event.classNames;
    if (eventClassNames) {
        if (isFunction(eventClassNames)) {
            eventClassNames = eventClassNames({
                event: toEventWithLocalDates(event),
                view: toViewWithLocalDates(_view)
            });
        }
        result = [
            ...isArray(eventClassNames) ? eventClassNames : [eventClassNames],
            ...result
        ];
    }
    return result;
}

export function toEventWithLocalDates(event) {
    return _cloneEvent(event, toLocalDate);
}

export function cloneEvent(event) {
    return _cloneEvent(event, cloneDate);
}

function _cloneEvent(event, dateFn) {
    event = assign({}, event);
    event.start = dateFn(event.start);
    event.end = dateFn(event.end);

    return event;
}

let repositionPass = 0;

export function runReposition(refs, data) {
    refs.length = length(data);
    // Each run is a new pass, so that per-cell data can be prepared once per pass
    ++repositionPass;
    for (let ref of refs) {
        ref?.reposition(repositionPass);
    }
}

/**
 * Check whether the event intersects with the given date range and resource.
 * An event with no length belongs to the range that starts at the same time
 * @param event
 * @param start
 * @param end
 * @param resource
 * @return boolean
 */
export function eventIntersects(event, start, end, resource = undefined) {
    return (!resource || event.resourceIds.includes(resource.id)) &&
        event.start < end && (event.end > start || datesEqual(event.start, event.end, start));

}

export function helperEvent(display) {
    return previewEvent(display) || ghostEvent(display) || pointerEvent(display);
}

export function bgEvent(display) {
    return display === 'background';
}

export function previewEvent(display) {
    return display === 'preview';
}

export function ghostEvent(display) {
    return display === 'ghost';
}

export function pointerEvent(display) {
    return display === 'pointer';
}
