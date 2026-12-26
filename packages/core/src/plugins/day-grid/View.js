import {computed, each, effect, signal, store, tags, tick, untrack, when} from 'lowrender';
import {assign, contentFrom, contentResized, empty, intl, length, resizeObserver, runReposition} from '#lib';
import {attach, setMainEl} from '#components';
import {mapProxy} from '../../storage/proxy.js';
import {part} from '../time-grid/state.js';
import {colsCount, eventChunks, grid, iEventChunks} from './derived.js';
import {Day} from './Day.js';
import {Event} from './Event.js';
import {Popup} from './Popup.js';

let {div, header, section, span} = tags;
let index = (item, index) => index;

function createViewState(state) {
    let viewState = store({hiddenChunks: mapProxy()});
    let chunks = computed(eventChunks(state, viewState));
    return assign(viewState, {
        colsCount: computed(colsCount(state)),
        grid: computed(grid(state, viewState)),
        gridEl: signal(),
        chunks: part(chunks, 'chunks'),
        bgChunks: part(chunks, 'bgChunks'),
        iChunks: computed(iEventChunks(state, viewState)),
        intlDayCell: computed(intl(state, 'dayCellFormat')),
        intlDayPopover: computed(intl(state, 'dayPopoverFormat')),
        popupDay: signal(null)
    });
}

export default function View({state}) {
    let {options} = state;
    let viewState = createViewState(state);
    let cls = name => () => options.theme[name];
    let days = () => viewState.grid.flat();

    // Events reposition
    let refs = new Map();
    function reposition() {
        untrack(() => {
            let list = viewState.chunks.map(chunk => refs.get(chunk.id));
            runReposition(list, list);
            viewState.hiddenChunks.clear();
        });
        tick().then(() => untrack(hide));
    }
    // Whether the events could have been hidden: without dayMaxEvents there is nothing to hide or to show again
    let hiding = false;
    function hide() {
        // Dependencies
        viewState.hiddenChunks.size;
        if (options.dayMaxEvents === true || hiding) {
            hiding = options.dayMaxEvents === true;
            refs.forEach(ref => ref.hide());
        }
    }
    effect(() => {
        // Dependencies
        options.eventGap;
        viewState.chunks;

        // Wait for the content that is rendered later than the events: the components of React, Vue and Angular
        tick().then(reposition);
    });
    effect(hide);

    function Main() {
        let gridEl = viewState.gridEl = div({class: cls('grid')},
            each(days, index, (day, i) => Day({
                state,
                viewState,
                day,
                noIeb: () => (i + 1) % length(viewState.grid[0]) === 0,
                noBeb: () => i >= length(days()) - length(viewState.grid[0])
            }))
        );
        let el = setMainEl(state, section(
            {
                class: () => [options.theme.main, options.dayMaxEvents === true && options.theme.uniform],
                style: () => ({'--ec-grid-cols': length(viewState.grid[0]), '--ec-grid-rows': length(viewState.grid)})
            },
            header({class: cls('header')},
                div({class: cls('grid'), role: 'row'},
                    each(() => viewState.grid[0], index, (day, i) => div(
                        {
                            class: () => [options.theme.colHead, options.theme.weekdays?.[day.value.dayStart.getUTCDay()]],
                            role: 'columnheader',
                            'aria-colindex': 1 + i
                        },
                        attach(
                            span({'aria-label': () => state.intlDayHeaderAL.format(day.value.dayStart)}),
                            () => contentFrom(state.intlDayHeader.format(day.value.dayStart))
                        )
                    ))
                )
            ),
            div({class: cls('body')},
                gridEl,
                div({class: cls('events')},
                    each(() => viewState.chunks, chunk => chunk.id, (chunk, id) => Event({state, viewState, chunk, id, refs})),
                    each(() => viewState.bgChunks, chunk => chunk.id, chunk => Event({state, viewState, chunk})),
                    each(() => viewState.iChunks, index, chunk => Event({state, viewState, chunk}))
                )
            ),
            when(() => viewState.popupDay, () => Popup({state, viewState}))
        ));
        attach(el, () => resizeObserver(reposition));
        attach(el, () => contentResized(reposition));

        return el;
    }

    return when(() => !empty(viewState.grid) && !empty(viewState.grid[0]), Main);
}
