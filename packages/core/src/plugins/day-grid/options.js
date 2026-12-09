import {assign} from '#lib';

/**
 * DayGrid + Timeline + ResourceTimeline
 */
export function createWeekNumberOptions(options) {
    if (!('weekNumbers' in options)) {
        assign(options, {
            weekNumbers: false,
            weekNumberContent: undefined
        });
    }
}
