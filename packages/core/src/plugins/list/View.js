import {computed, each, tags, when} from 'lowrender';
import {
    addDay, bgEvent, cloneDate, contentFrom, createContent, createEventChunk, eventIntersects, intl, isFunction, length,
    outsideRange, toTime, toViewWithLocalDates
} from '#lib';
import {attach, setMainEl} from '#components';
import {Day} from './Day.js';

let {div, section} = tags;

export default function View({state}) {
    let {options} = state;
    let formats = {
        day: computed(intl(state, 'listDayFormat')),
        side: computed(intl(state, 'listDaySideFormat'))
    };
    // The days with their events, the days without events are not shown
    let days = computed(() => state.viewDates
        .map(date => ({date, chunks: createChunks(date, state.filteredEvents, options.validRange)}))
        .filter(({chunks}) => length(chunks))
    );

    return setMainEl(state, section({class: () => options.theme.main},
        when(() => length(days.value),
            () => each(() => days.value, ({date}) => toTime(date), day => Day({state, formats, day})),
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
