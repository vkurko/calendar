import {onCleanup, signal} from 'lowrender';
import {bgEvent, height, length, toSeconds} from '#lib';
import {InteractableEvent} from '#components';

/** refs: the map where the event leaves its functions for the view under its id */
export function Event({state, viewState, chunk, id, refs}) {
    let {options} = state;
    let margin = signal(1);
    let el = InteractableEvent({
        state,
        viewState,
        chunk,
        axis: 'x',
        forceMargin: () => [margin.value, chunk.value.gridRow],
        styles(style) {
            let {gridColumn, gridRow, dates, left, width, event} = chunk.value;
            style['grid-column'] = `${gridColumn} / span ${length(dates)}`;
            style['grid-row'] = gridRow;
            if (!viewState.monthView) {
                let step = toSeconds(options.slotDuration);
                style['inset-inline-start'] = `${left / step * options.slotWidth}px`;
                style['inline-size'] = `${width / step * options.slotWidth}px`;
            }
            if (!bgEvent(event.display)) {
                // Force margin for helper events
                let [_margin, _gridRow] = event._margin ?? [];
                style['margin-block-start'] = `${gridRow === _gridRow ? _margin : margin.value}px`;
            }
            return style;
        }
    });
    if (refs) {
        refs.set(id, {
            measure: () => height(el),
            reposition: () => margin.value = chunk.value.top
        });
        onCleanup(() => refs.delete(id));
    }

    return el;
}
