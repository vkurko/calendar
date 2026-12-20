import {computed, tags, when} from 'lowrender';
import {bgEvent, helperEvent} from '#lib';
import {eventResizable} from './lib';

/** The resize handles around the body of an event */
export function Resizer({state, viewState, chunk, axis, forceDate, forceMargin, children}) {
    let {options} = state;
    let resizable = computed(() => {
        let {event} = chunk.value;
        return !bgEvent(event.display) && !helperEvent(event.display) &&
            eventResizable(event, options.eventDurationEditable, options.editable);
    });
    let handle = start => tags.div({
        class: () => [options.theme.resizer, start && options.theme.start],
        onpointerdown: jsEvent => state.interaction.action.resize(
            chunk.value, jsEvent, start, axis, forceDate?.(), forceMargin?.(), viewState?.snap
        )
    });

    return [
        when(() => resizable.value && options.eventResizableFromStart, () => handle(true)),
        children,
        when(() => resizable.value, () => handle(false))
    ];
}
