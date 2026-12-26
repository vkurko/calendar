import {computed, each, effect, signal, tags, untrack} from 'lowrender';
import {
    assign, contentFrom, createEventChunk, keyEnter, length, outsideEvent, rect, stopPropagation, toISOString
} from '#lib';
import {attach} from '#components';
import {Event} from './Event.js';

let {a, dialog, div, header, time} = tags;
let index = (item, index) => index;

export function Popup({state, viewState}) {
    let {options} = state;
    let day = () => viewState.popupDay;
    let style = signal('');
    let close = () => viewState.popupDay = null;

    let chunks = computed(() => {
        let {gridColumn, gridRow, dayStart, dayEnd} = day();
        return viewState.chunks
            .filter(chunk =>
                chunk.gridRow === gridRow && chunk.gridColumn <= gridColumn &&
                chunk.gridColumn + length(chunk.dates) > gridColumn
            )
            .map(chunk => assign({}, chunk, createEventChunk(chunk.event, dayStart, dayEnd)))
            .sort((a, b) => a.top - b.top);
    });

    let el = dialog(
        {
            class: () => options.theme.popup,
            closedby: 'closerequest',
            style: () => `${style.value}grid-area:${day().gridRow + 1} / ${day().gridColumn}`,
            onpointerdownoutside() {
                close();
                state.interaction.action?.noClick();
            },
            onclose: close
        },
        header({class: () => options.theme.dayHead},
            attach(
                time({datetime: () => toISOString(day().dayStart, 10)}),
                () => contentFrom(viewState.intlDayPopover.format(day().dayStart))
            ),
            a({
                autofocus: true,
                role: 'button',
                tabindex: 0,
                'aria-label': () => options.buttonText.close,
                onclick: stopPropagation(close),
                onkeydown: keyEnter(close)
            }, '×')
        ),
        div({class: () => options.theme.events},
            each(() => chunks.value, index, chunk => Event({state, viewState, chunk, inPopup: true}))
        )
    );
    attach(el, () => outsideEvent('pointerdown'));

    function position() {
        let {gridColumn, gridRow} = day();
        let {gridEl} = viewState;
        let dayRect = rect(gridEl.children.item((gridRow - 1) * viewState.colsCount + gridColumn - 1));
        let popupRect = rect(el);
        let gridRect = rect(gridEl);
        let result = '';

        let left;
        if (popupRect.width >= gridRect.width) {
            left = gridRect.left - dayRect.left;
            result += `inset-inline-end:${dayRect.right - gridRect.right}px;`;
        } else {
            left = (dayRect.width - popupRect.width) / 2;
            if (dayRect.left + left < gridRect.left) {
                left = gridRect.left - dayRect.left;
            } else if (dayRect.left + left + popupRect.width > gridRect.right) {
                left = gridRect.right - dayRect.left - popupRect.width;
            }
        }
        result += `inset-inline-start:${left}px;`;

        let top;
        if (popupRect.height >= gridRect.height) {
            top = gridRect.top - dayRect.top;
            result += `block-size:${gridRect.height}px;`;
        } else {
            top = (dayRect.height - popupRect.height) / 2;
            if (dayRect.top + top < gridRect.top) {
                top = gridRect.top - dayRect.top;
            } else if (dayRect.top + top + popupRect.height > gridRect.bottom) {
                top = gridRect.bottom - dayRect.top - popupRect.height;
            }
        }
        style.value = result + `inset-block-start:${top}px;`;
    }

    effect(() => untrack(() => el.show()));
    effect(() => {
        if (length(chunks.value)) {
            untrack(position);
        } else {
            close();
        }
    });

    return el;
}
