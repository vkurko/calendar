import {tick, untrack} from 'lowrender';
import {
    addDay, addDuration, cloneDate, createView, datesEqual, empty, isFunction, isTimeZoneName, length,
    parseTimeZoneOffset, prevClosestDay, setMidnight, subtractDay, toEventWithLocalDates, toViewWithLocalDates
} from '#lib';

export function currentRange(mainState) {
    let prev;
    return () => {
        // Dependencies
        let {options: {date, duration, firstDay}} = mainState;

        let start, end;

        untrack(() => {
            start = cloneDate(date);
            if (duration.years) {
                start.setUTCMonth(0);
                start.setUTCDate(1);
            } else if (duration.months) {
                start.setUTCDate(1);
            } else if (duration.inWeeks) {
                // First day of week
                prevClosestDay(start, firstDay);
            }
            end = addDuration(cloneDate(start), duration);
        });

        // Keep the previous value if the range did not actually change,
        // so that the dependent states are not recalculated
        if (prev && datesEqual(prev.start, start) && datesEqual(prev.end, end)) {
            return prev;
        }

        return prev = {start, end};
    };
}

export function activeRange(mainState) {
    let prev;
    return () => {
        // Dependencies
        let {currentRange, extensions: {activeRange}} = mainState;

        let start, end;

        untrack(() => {
            start = cloneDate(currentRange.start);
            end = cloneDate(currentRange.end);
        });

        let result = activeRange ? activeRange(start, end) : {start, end};

        // Keep the previous value if the range did not actually change
        if (prev && datesEqual(prev.start, result.start) && datesEqual(prev.end, result.end)) {
            return prev;
        }

        return prev = result;
    };
}

export function filteredEvents(mainState) {
    return () => {
        // Dependencies
        // The loaded resources, not the option, which can be a source to load them from
        let {events, resources, options: {eventFilter, eventOrder, filterEventsWithResources, view}} = mainState;

        let result = [...events];

        untrack(() => {
            // Filter events
            if (isFunction(eventFilter)) {
                let events2 = events.map(toEventWithLocalDates);
                let view = toViewWithLocalDates(mainState.view);
                result = result
                    .filter((event, index) => eventFilter({
                        event: toEventWithLocalDates(event),
                        index,
                        events: events2,
                        view
                    }));
            }
            if (filterEventsWithResources) {
                result = result.filter(event => resources.some(resource => event.resourceIds.includes(resource.id)));
            }

            // Sort events
            if (isFunction(eventOrder)) {
                result.sort((a, b) => eventOrder(
                    toEventWithLocalDates(a),
                    toEventWithLocalDates(b)
                ));
            } else {
                // Sort by start date (all-day events always on top)
                result.sort((a, b) => a.start - b.start || b.allDay - a.allDay);
            }
        });

        return result;
    };
}

export function offset(mainState) {
    return () => {
        // Dependencies
        let {options: {timeZone}} = mainState;

        let offset;

        untrack(() => {
            // 'local' and IANA names are not fixed numbers, the offset of each date is used instead
            offset = timeZone === 'UTC'
                ? 0
                : timeZone === 'local'
                    ? timeZone
                    : (parseTimeZoneOffset(timeZone) ?? (isTimeZoneName(timeZone) ? timeZone : 'local'));
        });

        return offset;
    };
}

export function viewDates(mainState) {
    return () => {
        // Dependencies
        let {options, activeRange} = mainState;
        let {hiddenDays} = options;

        let dates = [];

        untrack(() => {
            // activeRange may be offset by hours due to slotMaxTime, so we set it to midnight
            let date = setMidnight(cloneDate(activeRange.start));
            let end = setMidnight(cloneDate(activeRange.end));
            while (date < end) {
                if (!hiddenDays.includes(date.getUTCDay())) {
                    dates.push(cloneDate(date));
                }
                addDay(date);
            }
            if (empty(dates) && length(hiddenDays) && length(hiddenDays) < 7) {
                // Try to move the date
                while (hiddenDays.includes(date.getUTCDay())) {
                    addDay(date);
                }
                tick().then(() => {
                    mainState.setOption('date', date);
                });
            }
        });

        return dates;
    };
}

export function viewTitle(mainState) {
    return () => {
        // Dependencies
        let {currentRange, intlTitle} = mainState;

        let title;

        untrack(() => {
            title = intlTitle.formatRange(currentRange.start, subtractDay(cloneDate(currentRange.end)));
        });

        return title;
    }
}

export function view(mainState) {
    return () => {
        // Dependencies
        let {activeRange, currentRange, viewTitle, options: {view}} = mainState;

        let viewObj;

        untrack(() => {
            viewObj = createView(view, viewTitle, currentRange, activeRange);
        });

        return viewObj;
    };
}
