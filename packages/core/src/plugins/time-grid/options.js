import {assign, btnTextDay, btnTextWeek, createDuration, themeView, undefinedOr} from '#lib';
import {setExtensions} from './lib.js';

/**
 * TimeGrid + ResourceTimeGrid + Timeline + ResourceTimeline
 */
export function createSlotOptions(options) {
    if (!('scrollTime' in options)) {
        assign(options, {
            columnWidth: undefined,  // ec option
            flexibleSlotTimeLimits: false,  // ec option
            nowIndicator: false,
            scrollTime: '06:00:00',
            slotDuration: '00:30:00',
            slotHeight: 24,  // ec option
            slotLabelInterval: undefined,
            slotLabelFormat: {
                hour: 'numeric',
                minute: '2-digit'
            },
            slotMaxTime: '24:00:00',
            slotMinTime: '00:00:00',
            snapDuration: undefined
        });
        assign(options.theme, {
            lines: 'ec-lines',
            nowIndicator: 'ec-now-indicator',
            sidebar: 'ec-sidebar',
            slot: 'ec-slot',
        });
    }
}

/**
 * TimeGrid + ResourceTimeGrid
 */
export function createTimeGridOptions(options) {
    if (!('allDaySlot' in options)) {
        assign(options, {
            allDayContent: undefined,
            allDaySlot: true,
            slotEventOverlap: true
        });
        assign(options.theme, {
            allDay: 'ec-all-day'
        });
    }
}

/**
 * Add the day and week views of a time grid
 * @param options
 * @param prefix  the view name prefix, such as 'timeGrid'
 * @param View  the view component
 * @param themeClass  the extra CSS classes of the views, ending with a space
 */
export function createTimeGridViews(options, prefix, View, themeClass = '') {
    let component = mainState => {
        setExtensions(mainState);
        return View;
    };
    assign(options.buttonText, {
        [`${prefix}Day`]: 'Day',
        [`${prefix}Week`]: 'Week'
    });
    assign(options.views, {
        [`${prefix}Day`]: {
            buttonText: btnTextDay,
            component,
            dayHeaderFormat: {weekday: 'long'},
            duration: {days: 1},
            theme: themeView(`${themeClass}ec-time-grid ec-day-view`)
        },
        [`${prefix}Week`]: {
            buttonText: btnTextWeek,
            component,
            duration: {weeks: 1},
            theme: themeView(`${themeClass}ec-time-grid ec-week-view`)
        }
    });
}

/**
 * TimeGrid + ResourceTimeGrid + Timeline + ResourceTimeline
 */
export function createSlotParsers(parsers) {
    if (!('scrollTime' in parsers)) {
        assign(parsers, {
            scrollTime: createDuration,
            slotDuration: createDuration,
            slotLabelInterval: undefinedOr(createDuration),
            slotMaxTime: createDuration,
            slotMinTime: createDuration,
            snapDuration: undefinedOr(createDuration)
        });
    }
}
