import {computed, each, tags} from 'lowrender';
import {contentFrom, datesEqual, toISOString} from '#lib';
import {attach, BaseDay, prop} from '#components';
import {Event} from './Event.js';

let {h4, time} = tags;

export function Day({state, formats, day}) {
    let {options} = state;
    let date = prop(day, 'date');
    let datetime = () => toISOString(date.value, 10);

    return BaseDay({
        state,
        date,
        allDay: true,
        role: 'listitem',
        highlight: computed(() => options.highlightedDates.some(d => datesEqual(d, date.value))),
        defaultContent: () => formats.day.value.format(date.value),
        content: dayCell => [
            h4({class: () => options.theme.dayHead},
                attach(time({datetime}), () => contentFrom(dayCell.value.content)),
                attach(
                    time({class: () => options.theme.daySide, datetime}),
                    () => contentFrom(formats.side.value.format(date.value))
                )
            ),
            each(() => day.value.chunks, chunk => chunk.event, chunk => Event({state, chunk}))
        ]
    });
}
