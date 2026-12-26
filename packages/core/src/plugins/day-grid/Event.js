import {effect, onCleanup, signal, tags} from 'lowrender';
import {bgEvent, height, length, max, pointerEvent, previewEvent, repositionEvent, toTime} from '#lib';
import {InteractableEvent} from '#components';

let {a, span} = tags;

/** refs: the map where the event leaves its functions for the view under its id */
export function Event({state, viewState, chunk, id, refs, inPopup = false}) {
    let {options} = state;
    let margin = signal(1);
    let hidden = signal(false);

    function getDayEl() {
        let {gridRow, gridColumn} = chunk.value;
        return viewState.gridEl.children.item((gridRow - 1) * viewState.colsCount + gridColumn - 1);
    }

    function footHeight(dayEl) {
        let h = 0;
        for (let i = 0; i < length(chunk.value.dates) && dayEl; ++i) {
            h = max(h, height(dayEl.lastElementChild));
            dayEl = dayEl.nextElementSibling;
        }
        return h;
    }

    // Regular events get their margin in reposition(), measuring here would force a layout for each of them
    effect(() => {
        let {display} = chunk.value.event;
        if (!inPopup && (previewEvent(display) || pointerEvent(display))) {
            margin.value = height(getDayEl().firstElementChild) || 1;
        }
    });

    let el = InteractableEvent({
        state,
        viewState,
        chunk,
        axis: 'x',
        forceDate: () => inPopup && viewState.popupDay.dayStart,
        forceMargin: () => [margin.value, chunk.value.gridRow],
        styles(style) {
            let {gridColumn, gridRow, dates, event} = chunk.value;
            style['grid-column'] = `${gridColumn} / span ${length(dates)}`;
            style['grid-row'] = gridRow;
            if (!bgEvent(event.display)) {
                let marginTop = inPopup ? 1 : margin.value;
                if (event._margin) {
                    // Force margin for helper events
                    let [_margin, _gridRow] = event._margin;
                    if (_margin > marginTop && gridRow === _gridRow) {
                        marginTop = _margin;
                    }
                }
                style['margin-block-start'] = `${marginTop}px`;
            }
            if (hidden.value) {
                style['visibility'] = 'hidden';
            }
            return style;
        }
    });

    if (refs) {
        refs.set(id, {
            reposition() {
                margin.value = repositionEvent(
                    chunk.value, height(el), height(getDayEl().firstElementChild) || 1, options.eventGap
                );
            },
            hide() {
                let {hiddenChunks} = viewState;
                if (options.dayMaxEvents === true) {
                    let dayEl = getDayEl();
                    hidden.value = chunk.value.bottom > height(dayEl) - footHeight(dayEl);
                    if (hidden.value) {
                        // Hide the event throughout all days
                        for (let date of chunk.value.dates) {
                            let key = toTime(date);
                            let chunks = hiddenChunks.get(key) ?? [];
                            if (!chunks.includes(chunk.value)) {
                                hiddenChunks.set(key, [...chunks, chunk.value]);
                            }
                        }
                    }
                } else {
                    hidden.value = false;
                    hiddenChunks.clear();
                }
            }
        });
        onCleanup(() => refs.delete(id));
    }

    return el;
}
