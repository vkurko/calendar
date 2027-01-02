import {untrack} from 'lowrender';
import {
    bgEvent, ceil, createAllDayChunks, createDay, createSlots, createSlotTimeLimits, prepareAllDayChunks, todayIn,
    toSeconds
} from '#lib';
import {createChunks, groupChunks} from './lib.js';

export function grid(mainState, viewState) {
    return () => {
        // Dependencies
        let {viewDates, options: {highlightedDates, validRange}} = mainState;
        let {slotTimeLimits} = viewState;

        let days = [];

        untrack(() => {
            let gridColumn = 1;
            for (let date of viewDates) {
                days.push(createDay(date, gridColumn++, 1, undefined, validRange, highlightedDates, slotTimeLimits));
            }
        });

        return [days];
    };
}

export function eventChunks(mainState, viewState) {
    return () => {
        // Dependencies
        let {filteredEvents, options: {slotDuration}} = mainState;
        let {grid} = viewState;

        let chunks = [];
        let bgChunks = [];
        let allDayChunks = [];
        let allDayBgChunks = [];

        untrack(() => {
            for (let event of filteredEvents) {
                for (let days of grid) {
                    if (bgEvent(event.display)) {
                        bgChunks.push(...createChunks(event, days));
                        if (event.allDay) {
                            allDayBgChunks.push(...createAllDayChunks(event, days));
                        }
                    } else {
                        if (event.allDay) {
                            allDayChunks.push(...createAllDayChunks(event, days));
                        } else {
                            chunks.push(...createChunks(event, days));
                        }
                    }
                }
            }
            groupChunks(chunks, slotDuration);
            prepareAllDayChunks(allDayChunks);
        });

        return {chunks, bgChunks, allDayChunks, allDayBgChunks};
    };
}

export function iEventChunks(mainState, viewState) {
    return () => {
        // Dependencies
        let {iEvents} = mainState;
        let {grid} = viewState;

        let iChunks = [];
        let allDayIChunks = [];

        for (let [, event] of iEvents) {
            if (!event) {
                continue;
            }
            untrack(() => {
                for (let days of grid) {
                    if (event.allDay) {
                        allDayIChunks.push(...createAllDayChunks(event, days, false));
                    } else {
                        iChunks.push(...createChunks(event, days, false));
                    }
                }
            });
        }

        return {iChunks, allDayIChunks};
    };
}

export function slotTimeLimits(mainState) {
    return () => {
        // Dependencies
        let {
            filteredEvents, viewDates, options: {flexibleSlotTimeLimits, slotDuration, slotMinTime, slotMaxTime}
        } = mainState;

        let limits;

        untrack(() => {
            limits = createSlotTimeLimits(
                slotMinTime,
                slotMaxTime,
                flexibleSlotTimeLimits,
                viewDates,
                filteredEvents,
                slotDuration
            );
        });

        return limits;
    };
}

export function slotLabelPeriodicity(mainState) {
    return () => {
        // Dependencies
        let {options: {slotDuration, slotLabelInterval}} = mainState;

        let periodicity;

        untrack(() => {
            periodicity = slotLabelInterval === undefined
                ? toSeconds(slotDuration) < 3600 ? 2 : 1
                : (ceil(toSeconds(slotLabelInterval) / toSeconds(slotDuration)) || 1)
        });

        return periodicity;
    };
}

export function slots(mainState, viewState) {
    return () => {
        // Dependencies
        let {offset, options: {slotDuration}} = mainState;
        let {intlSlotLabel, slotLabelPeriodicity, slotTimeLimits} = viewState;

        let slots;

        untrack(() => {
            slots = createSlots(
                todayIn(offset),
                slotDuration,
                slotLabelPeriodicity,
                slotTimeLimits,
                intlSlotLabel
            );
        });

        return slots;
    };
}

export function snap(mainState) {
    return () => {
        // Dependencies
        let {options: {slotDuration, snapDuration}} = mainState;

        snapDuration ??= slotDuration;

        return {
            duration: snapDuration,
            ratio: toSeconds(snapDuration) / toSeconds(slotDuration)
        };
    };
}
