import {assign, isDate, length, tzOffset} from './utils.js';
import {createContent} from './content.js';
import {zoneOffset, zoneWallOffset} from './time-zone.js';

export const DAY_IN_SECONDS = 86400;

/**
 * Create a date in the given offset of the calendar.
 * A Date or a string without an offset is read as a wall time, the same as the dates passed to callbacks.
 * A string with an offset is a moment in time and is converted
 */
export function createDate(input, offset = undefined) {
    return isDate(input) ? _fromLocalDate(input, offset) : _fromISOString(input, offset);
}

/**
 * Get the current moment as a wall time in the given offset
 */
export function nowIn(offset) {
    let now = new Date();
    return convertOffset(_wallTime(now), tzOffset(now), offset);
}

/**
 * Get today (midnight) in the given offset
 */
export function todayIn(offset) {
    return setMidnight(nowIn(offset));
}

export function createDuration(input) {
    if (typeof input === 'number') {
        input = {seconds: input};
    } else if (typeof input === 'string') {
        // Expected format hh[:mm[:ss]]
        let seconds = 0, exp = 2;
        for (let part of input.split(':', 3)) {
            seconds += parseInt(part, 10) * Math.pow(60, exp--);
        }
        input = {seconds};
    } else if (isDate(input)) {
        input = {hours: input.getUTCHours(), minutes: input.getUTCMinutes(), seconds: input.getUTCSeconds()};
    }

    let weeks = input.weeks || input.week || 0;

    return {
        years: input.years || input.year || 0,
        months: input.months || input.month || 0,
        days: weeks * 7 + (input.days || input.day || 0),
        seconds: (input.hours || input.hour || 0) * 60 * 60 +
            (input.minutes || input.minute || 0) * 60 +
            (input.seconds || input.second || 0),
        inWeeks: !!weeks
    };
}

export function cloneDate(date) {
    let result = new Date(toTime(date));
    setOffset(result, getOffset(date));

    return result;
}

export function addDuration(date, duration, x = 1) {
    date.setUTCFullYear(date.getUTCFullYear() + x * duration.years);
    let month = date.getUTCMonth() + x * duration.months;
    date.setUTCMonth(month);
    month %= 12;
    if (month < 0) {
        month += 12;
    }
    while (date.getUTCMonth() !== month) {
        subtractDay(date);
    }
    date.setUTCDate(date.getUTCDate() + x * duration.days);
    date.setUTCSeconds(date.getUTCSeconds() + x * duration.seconds);

    return date;
}

export function subtractDuration(date, duration, x = 1) {
    return addDuration(date, duration, -x);
}

export function addDay(date, x = 1) {
    date.setUTCDate(date.getUTCDate() + x);

    return date;
}

export function subtractDay(date, x = 1) {
    return addDay(date, -x);
}

export function setMidnight(date) {
    date.setUTCHours(0, 0, 0, 0);

    return date;
}

export function toLocalDate(date) {
    return new Date(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate(),
        date.getUTCHours(),
        date.getUTCMinutes(),
        date.getUTCSeconds()
    );
}

export function toISOString(date, len = 19) {
    return date.toISOString().substring(0, len);
}

export function toTime(date) {
    return date.getTime();
}

export function datesEqual(date1, ...dates2) {
    return dates2.every(date2 => toTime(date1) === toTime(date2));
}

export function nextClosestDay(date, day) {
    let diff = day - date.getUTCDay();
    date.setUTCDate(date.getUTCDate() + (diff >= 0 ? diff : diff + 7));
    return date;
}

export function prevClosestDay(date, day) {
    let diff = day - date.getUTCDay();
    date.setUTCDate(date.getUTCDate() + (diff <= 0 ? diff : diff - 7));
    return date;
}

/**
 * Check whether a given date is a string that contains no time part
  */
export function noTimePart(date) {
    return typeof date === 'string' && date.length <= 10;
}

/**
 * Copy time from one date to another
 */
export function copyTime(toDate, fromDate) {
    toDate.setUTCHours(fromDate.getUTCHours(), fromDate.getUTCMinutes(), fromDate.getUTCSeconds(), 0);

    return toDate;
}

/**
 * Get duration value in seconds
 */
export function toSeconds(duration) {
    return duration.seconds;
}

/**
 * Move the date to the first day of the range that a view with the given duration shows
 */
export function toRangeStart(date, duration, firstDay) {
    if (duration.years) {
        date.setUTCMonth(0, 1);
    } else if (duration.months) {
        date.setUTCDate(1);
    } else if (duration.inWeeks) {
        // First day of week
        prevClosestDay(date, firstDay);
    }

    return date;
}

/**
 * Expand [start, end) to whole weeks, ignoring hidden days at the edges
 */
export function expandToWeeks(start, end, firstDay, hiddenDays = []) {
    let first = cloneDate(start);
    let limit = cloneDate(end);
    let midnight = setMidnight(cloneDate(end));

    _skipHiddenDays(first, hiddenDays, addDay);
    if (first >= midnight) {
        // No visible full day in the range
        first = cloneDate(start);
    } else if (datesEqual(end, midnight) || hiddenDays.includes(end.getUTCDay())) {
        // The end is exclusive, but a visible partial last day can still contain events
        _skipHiddenDays(subtractDay(limit), hiddenDays, subtractDay);
        addDay(limit);
    }

    return {
        start: prevClosestDay(first, firstDay),
        end: nextClosestDay(limit, firstDay)
    };
}

/**
 * Move the date forward (when pressing the next button)
 */
export function nextDate(date, step, hiddenDays, duration = step, firstDay = 0) {
    return _moveDate(date, step, hiddenDays, duration, firstDay, addDuration, addDay, subtractDay);
}

/**
 * Move the date backward (when pressing the prev button)
 */
export function prevDate(date, step, hiddenDays, duration = step, firstDay = 0) {
    return _moveDate(date, step, hiddenDays, duration, firstDay, subtractDuration, subtractDay, addDay);
}

/**
 * For a given date, get its week number
 *  - ISO @see https://stackoverflow.com/questions/6117814/get-week-of-year-in-javascript-like-in-php
 *  - Western @see https://en.wikipedia.org/wiki/Week#Other_week_numbering_systems
 */
export function getWeekNumber(date, firstDay) {
    // Copy date so don't modify original
    date = cloneDate(date);
    if (firstDay === 0) {  // Western
        // Set to nearest Saturday: current date + 6 - current day number
        date.setUTCDate(date.getUTCDate() + 6 - date.getUTCDay());
    } else {  // ISO
        // Set to nearest Thursday: current date + 4 - current day number
        // Make Sunday's day number 7
        date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    }
    // Get first day of year
    let yearStart = new Date(Date.UTC(date.getUTCFullYear(),0,1));
    // Calculate full weeks to `date`
    return Math.ceil((((date - yearStart) / 1000 / DAY_IN_SECONDS) + 1) / 7);
}

/**
 * Get the day of the week on which the week number is shown: the first day of the week in the numbering system
 * of getWeekNumber(), or the next day that is not hidden
 */
export function getWeekNumberDay(firstDay, hiddenDays) {
    let day = firstDay ? 1 : 0;
    for (let i = 1; i < 7 && hiddenDays.includes(day); ++i) {
        day = (day + 1) % 7;
    }
    return day;
}

export function createWeekNumberContent(week, date, weekNumberContent, snippet) {
    return createContent(
        weekNumberContent,
        () => ({date: toLocalDate(date), week}),
        () => 'W' + String(week).padStart(2, '0'),
        snippet
    );
}

export function parseOffset(str, match = {}) {
    let parts = str.match(/(?:Z|([+-])(\d{2})(?::?(\d{2}))?)$/);
    // Two digits at the end are an offset in hours only after a time, in 2026-11-03 they are the day
    if (parts && (parts[3] || !parts[1] || str.includes(':'))) {
        assign(match, parts);
        return parts[1] ? +(parts[1] + '1') * (+parts[2] * 60 + +(parts[3] || 0)) : 0;
    }
    return undefined;
}

/**
 * Parse the value of the timeZone option as a UTC offset, a string with anything else around it is not one
 */
export function parseTimeZoneOffset(str) {
    return /^(?:Z|[+-]\d{2}:?\d{2})$/.test(str) ? parseOffset(str) : undefined;
}

/**
 * Convert a date from one offset to another by shifting its wall time.
 * 'local' or an IANA time zone name means the offset of that zone at the moment of the date
 */
export function convertOffset(date, fromOffset, toOffset) {
    if (typeof toOffset === 'string') {
        // Get the moment from the wall time, then the wall time in the zone's offset at that moment
        _applyOffset(date, -fromOffset);
        toOffset = toOffset === 'local' ? tzOffset(date) : zoneOffset(toOffset, toTime(date));
        _applyOffset(date, toOffset);
    } else if (toOffset !== fromOffset) {
        _applyOffset(date, toOffset - fromOffset);
    }

    return setOffset(date, toOffset);
}

/**
 * Get the numeric offset for a date whose time is already in the given offset.
 * For 'local' it is the offset of the local Date with that wall time, which can be passed if it is known.
 * Without one, and for an IANA time zone name, it is the offset that gives the instant a native Date has for the time
 */
export function resolveOffset(date, offset, localDate = undefined) {
    if (offset === 'local') {
        return localDate ? tzOffset(localDate) : (toTime(date) - toTime(toLocalDate(date))) / 60000;
    }

    if (typeof offset === 'string') {
        // A Date keeps its pass of a repeated hour if the zone has its offset at that moment, as in local
        return localDate && zoneOffset(offset, toTime(localDate)) === tzOffset(localDate)
            ? tzOffset(localDate)
            : zoneWallOffset(offset, toTime(date));
    }

    return offset;
}

let offsetSymbol = Symbol('ec');
export function setOffset(date, offset) {
    date[offsetSymbol] = offset;
    return date;
}

export function getOffset(date) {
    return date[offsetSymbol];
}

/**
 * Private functions
 */

function _wallTime(date) {
    return new Date(Date.UTC(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        date.getHours(),
        date.getMinutes(),
        date.getSeconds()
    ));
}

/**
 * Read a Date as a wall time by its local fields. For 'local' the offset is taken from the Date itself,
 * so a time in the repeated hour of a DST change keeps the pass it belongs to
 */
function _fromLocalDate(date, offset = undefined) {
    let result = _wallTime(date);
    return setOffset(result, resolveOffset(result, offset, date));
}

function _fromISOString(str, offset = undefined) {
    let match = {};
    let inputOffset = parseOffset(str, match);
    if (inputOffset !== undefined) {
        str = str.substring(0, match.index);
    }
    let parts = str.match(/\d+/g);
    let result = new Date(Date.UTC(
        +parts[0],
        +parts[1] - 1,
        +parts[2],
        +parts[3] || 0,
        +parts[4] || 0,
        +parts[5] || 0
    ));
    if (offset !== undefined && inputOffset !== undefined) {
        return convertOffset(result, inputOffset, offset);
    }

    return setOffset(result, inputOffset ?? resolveOffset(result, offset));
}

/**
 * Shift the wall time of a date by an offset in minutes
 */
function _applyOffset(date, offset) {
    date.setUTCMinutes(date.getUTCMinutes() + offset);
}

function _moveDate(date, step, hiddenDays, duration, firstDay, moveFn, dayFn, oppositeDayFn) {
    let rangeStart = () => setMidnight(toRangeStart(cloneDate(date), duration, firstDay));
    let initialStart = rangeStart();
    moveFn(date, step);
    let start = rangeStart();
    _skipHiddenDays(date, hiddenDays, dayFn);
    // The step has already reached another year, month or week, so do not let the hidden days move the date past it
    if (
        (duration.years || duration.months || duration.inWeeks) &&
        !datesEqual(start, initialStart) && !datesEqual(start, rangeStart())
    ) {
        oppositeDayFn(date);
        _skipHiddenDays(date, hiddenDays, oppositeDayFn);
    }

    return date;
}

function _skipHiddenDays(date, hiddenDays, dateFn) {
    if (length(hiddenDays) && length(hiddenDays) < 7) {
        while (hiddenDays.includes(date.getUTCDay())) {
            dateFn(date);
        }
    }
}
