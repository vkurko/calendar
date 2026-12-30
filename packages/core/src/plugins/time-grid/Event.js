import {length, toSeconds} from '#lib';
import {InteractableEvent} from '#components';

export function Event({state, viewState, chunk}) {
    let {options} = state;
    return InteractableEvent({
        state,
        viewState,
        chunk,
        axis: 'y',
        styles(style) {
            let {top, height, maxHeight, gridColumn, group, groupColumn} = chunk.value;
            let {slotHeight} = options;
            let step = toSeconds(options.slotDuration);
            height = height / step * slotHeight || slotHeight;
            style['grid-column'] = gridColumn;
            style['inset-block-start'] = `${top / step * slotHeight}px`;
            style['min-block-size'] = `${height}px`;
            style['block-size'] = `${height}px`;
            style['max-block-size'] = `${maxHeight / step * slotHeight}px`;
            let maxWidth = '100% - var(--ec-event-col-gap)';
            if (group) {
                let groupColumns = length(group.columns);
                style['--ec-event-z-index'] = `${groupColumn + 1}`;
                style['inset-inline-start'] = `calc((${maxWidth}) / ${groupColumns} * ${groupColumn})`;
                style['inline-size'] = `calc((${maxWidth}) / ${groupColumns} * ${(options.slotEventOverlap ? 0.5 * (1 + groupColumns - groupColumn) : 1)})`;
            }
            return style;
        }
    });
}
