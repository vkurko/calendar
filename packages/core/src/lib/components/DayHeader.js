import {tags} from 'lowrender';
import {contentFrom, toISOString} from '#lib';
import {attach, read} from './lib.js';

let {time} = tags;

/** date: signal; alPrefix: value or function, the start of the ARIA label */
export function DayHeader({state, date, alPrefix}) {
    return attach(
        time({
            datetime: () => toISOString(date.value, 10),
            'aria-label': () => (read(alPrefix) ?? '') + state.intlDayHeaderAL.format(date.value)
        }),
        () => contentFrom(state.intlDayHeader.format(date.value))
    );
}
