import {tags} from 'lowrender';
import {datesEqual} from '#lib';
import {read} from './lib.js';

let {div} = tags;

/**
 * date: signal, needed for a weekday; the rest: values or functions
 * cssSpan: whether the column span is set as a CSS variable
 */
export function ColHead(
    {state, date, className, weekday = true, colSpan = 1, colIndex, ariaHidden = false, disabled, highlight, cssSpan},
    ...children
) {
    let {options} = state;
    let shown = value => ariaHidden ? undefined : value;
    return div({
        class: () => {
            let {theme} = options;
            let isWeekday = read(weekday);
            return [
                read(className) ?? theme.colHead,
                isWeekday && theme.weekdays?.[date.value.getUTCDay()],
                isWeekday && datesEqual(date.value, state.today) && theme.today,
                read(highlight) && theme.highlight,
                read(disabled) && theme.disabled
            ];
        },
        style: cssSpan ? () => ({'--ec-col-group-span': read(colSpan)}) : undefined,
        role: shown('columnheader'),
        'aria-colspan': () => shown(read(colSpan) > 1 ? read(colSpan) : undefined),
        'aria-colindex': () => shown(read(colIndex)),
        'aria-hidden': ariaHidden ? 'true' : undefined
    }, children);
}
