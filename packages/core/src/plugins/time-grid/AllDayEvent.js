import {onCleanup, signal} from 'lowrender';
import {height, length, repositionEvent} from '#lib';
import {InteractableEvent} from '#components';

/** refs: the map where the event leaves its reposition function for the view under its id */
export function AllDayEvent({state, viewState, chunk, id, refs}) {
    let margin = signal(0);
    let el = InteractableEvent({
        state,
        viewState,
        chunk,
        axis: 'x',
        forceMargin: () => margin.value,
        styles(style) {
            let {gridColumn, dates, event} = chunk.value;
            style['grid-column'] = `${gridColumn} / span ${length(dates)}`;
            if (margin.value || event._margin) {
                style['margin-block-start'] = `${event._margin ?? margin.value}px`;
            }
            return style;
        }
    });
    if (refs) {
        refs.set(id, {
            reposition() {
                margin.value = repositionEvent(chunk.value, height(el), 1, state.options.eventGap);
            }
        });
        onCleanup(() => refs.delete(id));
    }

    return el;
}
