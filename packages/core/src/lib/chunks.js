import {addDay, addDuration, cloneDate, datesEqual} from './date.js';
import {eventIntersects} from './events.js';
import {outsideRange} from './range.js';
import {assign, length, uid} from './utils.js';

/**
 * A chunk is the part of an event that belongs to one cell of the grid. Every view builds chunks
 * its own way and adds its own fields to them, so the type below is the union of all of them.
 *
 * Note that `top` means different things depending on who filled it in, see below.
 *
 * @typedef {Object} EventChunk
 *
 * Filled in by createEventChunk(), for every view
 * @property {Object} event         the event the chunk belongs to
 * @property {Date} start           start of the chunk, not of the event
 * @property {Date} end             end of the chunk, not of the event
 * @property {boolean} zeroDuration whether the chunk starts and ends at the same time
 * @property {String} [id]          can be used as key in a Svelte keyed each block
 *
 * Placement in the grid, filled in when the chunk is created
 * @property {Number} [gridColumn]
 * @property {Number} [gridRow]
 * @property {Object} [resource]    the resource of the row, in views that have resources
 * @property {Array} [dates]        days the chunk spans, in dayGrid, the all-day slot and timeline
 *
 * dayGrid and the all-day slot, filled in by prepareAllDayChunks()
 * @property {Object} [long]        chunks passing through the cell, shared between them
 * @property {Object} [prev]        chunk placed in the same cell before this one
 *
 * timeGrid, filled in by its createChunks() and groupChunks(). The values are in seconds and are
 * turned into pixels when the event is rendered
 * @property {Date} [dayStart]      the day the chunk is in, which is not the day of its start when the slots go past midnight
 * @property {Number} [top]         offset from the start of the day
 * @property {Number} [height]
 * @property {Number} [maxHeight]
 * @property {Object} [group]       chunks overlapping in time, laid out side by side: {columns, end}
 * @property {Number} [groupColumn] index of the column within that group
 *
 * timeline, filled in by its createChunks() and prepareChunks(). `left` and `width` are in seconds
 * @property {Number} [left]        offset from the start of the first day of the chunk
 * @property {Number} [width]
 * @property {Array} [span]         part of the row the chunk takes, as [start, end): columns in the month view, time
 *                                  in milliseconds otherwise
 * @property {Array} [rivals]       chunks of the same layout unit coming earlier whose spans intersect
 *
 * Result of the layout in dayGrid, the all-day slot and timeline, in pixels
 * @property {Number} [top]
 * @property {Number} [bottom]
 */

/**
 * @returns {EventChunk}
 */
/**
 * Create a day, which is a cell of the view grid. The chunks of events are created against the days
 * @param date
 * @param gridColumn
 * @param gridRow
 * @param resource  the resource of the cell, in views that have resources
 * @param validRange        the validRange option
 * @param highlightedDates  the highlightedDates option
 * @param [limits]  the slot time limits {min, max} of the day, in views that have time slots
 */
export function createDay(date, gridColumn, gridRow, resource, validRange, highlightedDates, limits) {
    let day = {
        gridColumn,
        gridRow,
        resource,
        dayStart: date,
        dayEnd: addDay(cloneDate(date)),
        disabled: outsideRange(date, validRange),
        highlight: highlightedDates.some(d => datesEqual(d, date))
    };
    if (limits) {
        day.start = addDuration(cloneDate(date), limits.min);
        day.end = addDuration(cloneDate(date), limits.max);
    }
    return day;
}

/**
 * Find the day whose slots contain the current time. The slots of a day can go past midnight,
 * so if today does not contain it, it can still be in the day before
 */
export function findNowDay(days, now, today) {
    return days.find(day => datesEqual(day.dayStart, today) && now >= day.start && now <= day.end)
        ?? days.find(day => now >= day.start && now < day.end);
}

export function createEventChunk(event, start, end) {
    start = event.start > start ? event.start : start;
    end = event.end < end ? event.end : end;
    return {
        start,
        end,
        event,
        zeroDuration: datesEqual(start, end)
    };
}

/**
 * Create event chunk for month view and all-day slot in week view
 */
export function createAllDayChunks(event, days, withId = true) {
    let dates = [];
    let lastEnd;
    let gridColumn;
    let gridRow;
    let resource;
    for (let {gridColumn: column, gridRow: row, resource: dayResource, dayStart, dayEnd, disabled} of days) {
        if (!disabled && eventIntersects(event, dayStart, dayEnd, dayResource)) {
            dates.push(dayStart);
            lastEnd = dayEnd;
            if (!gridColumn) {
                gridColumn = column;
                gridRow = row;
                resource = dayResource;
            }
        }
    }
    if (length(dates)) {
        let chunk = createEventChunk(event, dates[0], lastEnd);
        // Chunk layout
        assign(chunk, {gridColumn, gridRow, resource, dates});
        if (withId) {
            assignChunkId(chunk);
        }

        return [chunk];
    }

    return [];
}

/**
 * Prepare event chunks for month view and all-day slot in week view
 */
export function prepareAllDayChunks(chunks) {
    let prevChunks = {};
    let longChunks = {};
    for (let chunk of chunks) {
        let {gridColumn, gridRow} = chunk;
        // Prepare long chunks
        for (let i = 1; i < length(chunk.dates); ++ i) {
            let key = `${gridRow}_${gridColumn + i}`;
            if (longChunks[key]) {
                longChunks[key].chunks.push(chunk);
            } else {
                longChunks[key] = {
                    sorted: false,
                    chunks: [chunk]
                };
            }
        }
        let key = `${gridRow}_${gridColumn}`;
        chunk.long = longChunks[key];
        // Connect with previous chunk
        chunk.prev = prevChunks[key];
        prevChunks[key] = chunk;
    }
}

export function repositionEvent(chunk, height, top = 1, gap = 1) {
    if (chunk.prev) {
        top = chunk.prev.bottom + gap;
    }
    let bottom = top + height;
    if (chunk.long) {
        let longChunks = chunk.long;
        if (!longChunks.sorted) {
            longChunks.chunks.sort((a, b) => a.top - b.top);
            longChunks.sorted = true;
        }
        for (let longChunk of longChunks.chunks) {
            if (top < longChunk.bottom && bottom > longChunk.top) {
                let offset = longChunk.bottom - top + gap;
                top += offset;
                bottom += offset;
            }
        }
    }
    assign(chunk, {top, bottom});

    return top;
}

/**
 * Assign the key of the chunk. It is made of the day and the resource rather than the position in the grid,
 * so that the event keeps its element when the grid moves by a part of its range
 */
export function assignChunkId(chunk) {
    let {event, dates, dayStart, resource} = chunk;
    chunk.id = `${uid(event)}-${+(dates?.[0] ?? dayStart)}-${resource ? uid(resource) : ''}`;
}
