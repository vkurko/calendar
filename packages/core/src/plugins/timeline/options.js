import {assign, btnTextDay, btnTextMonth, btnTextWeek, btnTextYear, themeView} from '#lib';
import {setExtensions} from '../time-grid/lib.js';
import {createSlotOptions} from '../time-grid/options.js';
import {createWeekNumberOptions} from '../day-grid/options.js';

/**
 * Timeline + ResourceTimeline
 */
export function createTimelineOptions(options) {
    createSlotOptions(options);
    createWeekNumberOptions(options);
    if (!('slotWidth' in options)) {
        assign(options, {
            monthHeaderFormat: {  // ec option
                month: 'long'
            },
            slotWidth: 32  // ec option
        });
        assign(options.theme, {
            colGroup: 'ec-col-group',
            row: 'ec-row',
            slots: 'ec-slots'
        });
    }
}

/**
 * Add the day, week, month and year views of a timeline
 * @param options
 * @param prefix  the view name prefix, such as 'timeline'
 * @param initViewComponent  function(mainState) returning the view component
 * @param themeClass  the extra CSS classes of the views, ending with a space
 */
export function createTimelineViews(options, prefix, initViewComponent, themeClass = '') {
    let theme = view => themeView(`${themeClass}ec-timeline ec-${view}-view`);
    let dayViewComponent = mainState => {
        setExtensions(mainState);
        mainState.features = ['timeline'];
        return initViewComponent(mainState);
    };
    let monthViewComponent = mainState => {
        mainState.features = ['timeline', 'month'];
        return initViewComponent(mainState);
    };
    let monthViewOptions = {
        component: monthViewComponent,
        displayEventEnd: false,
        dayHeaderFormat: {
            weekday: 'short',
            day: 'numeric'
        },
        slotDuration: {days: 1}
    };
    assign(options.buttonText, {
        [`${prefix}Day`]: 'Day',
        [`${prefix}Week`]: 'Week',
        [`${prefix}Month`]: 'Month',
        [`${prefix}Year`]: 'Year'
    });
    assign(options.views, {
        [`${prefix}Day`]: {
            buttonText: btnTextDay,
            component: dayViewComponent,
            displayEventEnd: false,
            dayHeaderFormat: {weekday: 'long'},
            duration: {days: 1},
            theme: theme('day'),
            titleFormat: {year: 'numeric', month: 'long', day: 'numeric'}
        },
        [`${prefix}Week`]: {
            buttonText: btnTextWeek,
            component: dayViewComponent,
            displayEventEnd: false,
            duration: {weeks: 1},
            theme: theme('week')
        },
        [`${prefix}Month`]: {
            ...monthViewOptions,
            buttonText: btnTextMonth,
            duration: {months: 1},
            theme: theme('month'),
            titleFormat: {year: 'numeric', month: 'long'}
        },
        [`${prefix}Year`]: {
            ...monthViewOptions,
            buttonText: btnTextYear,
            duration: {years: 1},
            theme: theme('year'),
            titleFormat: {year: 'numeric'}
        }
    });
}
