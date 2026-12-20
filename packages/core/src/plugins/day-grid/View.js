import {computed, each, effect, onCleanup, signal, store, tags, tick, untrack, when} from 'lowrender';
import {
    assign, bgEvent, contentFrom, contentResized, createContent, createEventChunk, createWeekNumberContent, empty,
    getWeekNumber, getWeekNumberDay, height, intl, keyEnter, max, outsideEvent, pointerEvent, previewEvent, rect,
    repositionEvent, resizeObserver, runReposition, stopPropagation, toISOString, toTime
} from '#lib';
import {attach, BaseDay, InteractableEvent, prop, setMainEl} from '#components';
import {mapProxy} from '../../storage/proxy.js';
import {part} from '../time-grid/state.js';
import {colsCount, eventChunks, grid, iEventChunks} from './derived.js';

let {a, dialog, div, header, section, span, time} = tags;
let index = (item, index) => index;

function createViewState(state) {
    let viewState = store({hiddenChunks: mapProxy()});
    let chunks = computed(eventChunks(state, viewState));
    return Object.assign(viewState, {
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
                noIeb: () => (i + 1) % viewState.grid[0].length === 0,
                noBeb: () => i >= days().length - viewState.grid[0].length
            }))
        );
        let el = setMainEl(state, section(
            {
                class: () => [options.theme.main, options.dayMaxEvents === true && options.theme.uniform],
                style: () => ({'--ec-grid-cols': viewState.grid[0].length, '--ec-grid-rows': viewState.grid.length})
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

function Day({state, viewState, day, noIeb, noBeb}) {
    let {options} = state;
    let date = prop(day, 'dayStart');
    let datetime = () => toISOString(date.value, 10);

    // Week numbers
    let showWeekNumber = computed(() =>
        options.weekNumbers && date.value.getUTCDay() === getWeekNumberDay(options.firstDay, options.hiddenDays)
    );
    let weekNumber = computed(() => createWeekNumberContent(
        getWeekNumber(date.value, options.firstDay), date.value, options.weekNumberContent
    ));

    // More link
    let hiddenChunks = computed(() => viewState.hiddenChunks.get(toTime(date.value)));
    let moreLink = computed(() => {
        let num = hiddenChunks.value.length;
        let text = '+' + num + ' more';
        return createContent(options.moreLinkContent, () => ({num, text}), text);
    });
    let showMore = () => viewState.popupDay = day.value;

    return BaseDay({
        state,
        viewState,
        date,
        allDay: true,
        disabled: prop(day, 'disabled'),
        highlight: prop(day, 'highlight'),
        noIeb,
        noBeb,
        classes: classNames => [
            ...classNames, date.value.getUTCMonth() !== options.date.getUTCMonth() && options.theme.otherMonth
        ],
        defaultContent: () => viewState.intlDayCell.format(date.value),
        content: dayCell => [
            div({class: () => options.theme.dayHead},
                attach(time({datetime}), () => contentFrom(dayCell.value.content)),
                when(() => showWeekNumber.value, () => attach(
                    span({class: () => options.theme.weekNumber}), () => contentFrom(weekNumber.value.content)
                ))
            ),
            div({class: () => options.theme.dayFoot},
                when(() => hiddenChunks.value, () => attach(
                    a({
                        role: 'button',
                        tabindex: 0,
                        'aria-haspopup': 'dialog',
                        onclick: stopPropagation(showMore),
                        onkeydown: keyEnter(showMore),
                        onpointerdown: stopPropagation()
                    }),
                    () => contentFrom(moreLink.value.content)
                ))
            )
        ]
    });
}

/** refs: the map where the event leaves its functions for the view under its id */
function Event({state, viewState, chunk, id, refs, inPopup = false}) {
    let {options} = state;
    let margin = signal(1);
    let hidden = signal(false);

    function getDayEl() {
        let {gridRow, gridColumn} = chunk.value;
        return viewState.gridEl.children.item((gridRow - 1) * viewState.colsCount + gridColumn - 1);
    }

    function footHeight(dayEl) {
        let h = 0;
        for (let i = 0; i < chunk.value.dates.length && dayEl; ++i) {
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
            style['grid-column'] = `${gridColumn} / span ${dates.length}`;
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

function Popup({state, viewState}) {
    let {options} = state;
    let day = () => viewState.popupDay;
    let style = signal('');
    let close = () => viewState.popupDay = null;

    let chunks = computed(() => {
        let {gridColumn, gridRow, dayStart, dayEnd} = day();
        return viewState.chunks
            .filter(chunk =>
                chunk.gridRow === gridRow && chunk.gridColumn <= gridColumn &&
                chunk.gridColumn + chunk.dates.length > gridColumn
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
        if (chunks.value.length) {
            untrack(position);
        } else {
            close();
        }
    });

    return el;
}
