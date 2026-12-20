import {computed, each, tags, when} from 'lowrender';
import {
    addDay, bgEvent, cloneDate, contentFrom, createContent, createEventChunk, datesEqual, eventIntersects, intl,
    isFunction, outsideRange, toISOString, toViewWithLocalDates
} from '#lib';
import {attach, BaseDay, BaseEvent, prop, setMainEl} from '#components';

let {div, h4, section, time} = tags;

export default function View({state}) {
    let {options} = state;
    let formats = {
        day: computed(intl(state, 'listDayFormat')),
        side: computed(intl(state, 'listDaySideFormat'))
    };
    // The days with their events, the days without events are not shown
    let days = computed(() => state.viewDates
        .map(date => ({date, chunks: createChunks(date, state.filteredEvents, options.validRange)}))
        .filter(({chunks}) => chunks.length)
    );

    return setMainEl(state, section({class: () => options.theme.main},
        when(() => days.value.length,
            () => each(() => days.value, ({date}) => date.getTime(), day => Day({state, formats, day})),
            () => NoEvents({state})
        )
    ));
}

function createChunks(date, events, validRange) {
    if (outsideRange(date, validRange)) {
        return [];
    }
    let end = addDay(cloneDate(date));
    return events
        .filter(event => !bgEvent(event.display) && eventIntersects(event, date, end))
        .map(event => createEventChunk(event, date, end));
}

function NoEvents({state}) {
    let {options} = state;
    let content = computed(() => createContent(options.noEventsContent));
    return attach(div({
        class: () => options.theme.noEvents,
        onclick(jsEvent) {
            if (isFunction(options.noEventsClick)) {
                options.noEventsClick({jsEvent, view: toViewWithLocalDates(state.view)});
            }
        }
    }), () => contentFrom(content.value.content));
}

function Day({state, formats, day}) {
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

function Event({state, chunk}) {
    return BaseEvent({
        state,
        chunk,
        // The color is shown in the tag
        styles: () => ({}),
        onpointerdown: jsEvent => state.interaction.action?.noAction?.(jsEvent),
        body: (defaultBody, bgColor) => [
            div({class: () => state.options.theme.eventTag, style: () => ({'background-color': bgColor.value})}),
            defaultBody
        ]
    });
}
