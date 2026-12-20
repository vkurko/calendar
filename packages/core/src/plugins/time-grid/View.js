import {computed, each, effect, onCleanup, signal, swap, tags, tick, untrack, when} from 'lowrender';
import {
    addDuration, cloneDate, contentFrom, contentResized, datesEqual, empty, floor, height, intersectionObserver,
    isRtl, rect, repositionEvent, resizeObserver, runReposition, toSeconds
} from '#lib';
import {
    attach, BaseDay, ColHead, DayHeader, InteractableEvent, observeSize, prop, setMainEl
} from '#components';
import {createAllDayContent} from './lib.js';
import {slotState, timeGridState} from './state.js';

let {aside, div, header, section, time} = tags;
let index = (item, index) => index;

/**
 * The view of a plugin with resources passes its own state, where the grid has a group of days per resource
 * or per date, the column heads and the now indicator
 */
export default function View({state, viewState = timeGridState(state, slotState(state)), heads, indicator}) {
    let {options} = state;
    let headerHeight = signal(0);
    let days = () => viewState.grid.flat();
    let cls = name => () => options.theme[name];

    // Events reposition
    let refs = new Map();
    function reposition() {
        untrack(() => {
            let list = viewState.allDayChunks.map(chunk => refs.get(chunk.id));
            runReposition(list, list);
        });
    }
    effect(() => {
        // Dependencies
        options.eventGap;
        viewState.allDayChunks;

        // Wait for the content that is rendered later than the events: the components of React, Vue and Angular
        tick().then(reposition);
    });

    function Days(allDay) {
        return each(days, index, (day, i) => Day({
            state, viewState, day, allDay, noIeb: () => i + 1 === days().length, noBeb: () => !allDay
        }));
    }

    function AllDay() {
        let allDay = computed(() => createAllDayContent(options.allDayContent));
        return div({class: cls('allDay')},
            attach(aside({class: cls('sidebar')}), () => contentFrom(allDay.value.content)),
            div({class: cls('grid'), role: 'row'}, Days(true)),
            div({class: cls('events')},
                each(() => viewState.allDayChunks, chunk => chunk.id, (chunk, id) => AllDayEvent({state, viewState, chunk, id, refs})),
                each(() => viewState.allDayBgChunks, chunk => chunk.id, chunk => AllDayEvent({state, viewState, chunk})),
                each(() => viewState.allDayIChunks, index, chunk => AllDayEvent({state, viewState, chunk}))
            )
        );
    }

    function Main() {
        let sidebarEl = aside({class: cls('sidebar')});
        let headerEl = header({class: cls('header')},
            sidebarEl,
            div({class: cls('grid'), role: 'row'},
                heads?.() ?? each(days, index, (day, i) => ColHead(
                    {
                        state,
                        date: prop(day, 'dayStart'),
                        colIndex: 1 + i,
                        disabled: () => day.value.disabled,
                        highlight: () => day.value.highlight
                    },
                    DayHeader({state, date: prop(day, 'dayStart')})
                ))
            ),
            when(() => options.allDaySlot, AllDay)
        );
        observeSize(headerEl, () => headerHeight.value = headerEl.offsetHeight);
        observeSize(sidebarEl, () => viewState.sidebarWidth = sidebarEl.offsetWidth);

        let el = setMainEl(state, section(
            {
                class: cls('main'),
                style: () => ({
                    '--ec-grid-cols': days().length,
                    '--ec-col-group-span': viewState.grid[0]?.length,
                    '--ec-col-width': options.columnWidth ?? 'minmax(0, 1fr)',
                    '--ec-slot-label-periodicity': viewState.slotLabelPeriodicity,
                    '--ec-slot-height': `${options.slotHeight}px`,
                    '--ec-header-height': `${headerHeight.value}px`,
                    '--ec-sidebar-width': `${viewState.sidebarWidth}px`
                })
            },
            headerEl,
            div({class: cls('body'), role: 'rowgroup'},
                aside({class: cls('sidebar'), 'aria-hidden': 'true'},
                    swap(() => viewState.slots, slots => slots.map((slot, i) =>
                        div(
                            {
                                class: () => [options.theme.slot, !i && options.theme.hidden],
                                style: {'--ec-slot-label-periodicity': slot[2]}
                            },
                            attach(time({datetime: slot[0]}), () => contentFrom(slot[1]))
                        )
                    )),
                    SlotLines({state, viewState, slots: () => viewState.slots})
                ),
                div({class: cls('grid'), role: 'row'}, Days(false)),
                SlotLines({state, viewState, slots: () => viewState.slots}),
                div({class: cls('events')},
                    each(() => viewState.chunks, chunk => chunk.id, chunk => Event({state, viewState, chunk})),
                    each(() => viewState.bgChunks, chunk => chunk.id, chunk => Event({state, viewState, chunk})),
                    each(() => viewState.iChunks, index, chunk => Event({state, viewState, chunk}))
                )
            ),
            when(() => options.nowIndicator, () => indicator?.() ?? NowIndicator({state, viewState, days}))
        ));
        attach(el, () => resizeObserver(reposition));
        attach(el, () => contentResized(reposition));

        // Handle scrollTime
        effect(() => {
            // Dependencies
            let {scrollTime} = options;
            if (!empty(state.viewDates)) {
                untrack(() => {
                    el.scrollTop = (
                        (toSeconds(scrollTime) - toSeconds(viewState.slotTimeLimits.min)) /
                        toSeconds(options.slotDuration) - 0.5
                    ) * options.slotHeight;
                });
            }
        });

        return el;
    }

    return when(() => !empty(days()), Main);
}

function Day({state, viewState, day, allDay, noIeb, noBeb}) {
    let el = BaseDay({
        state,
        viewState,
        date: prop(day, 'dayStart'),
        allDay,
        resource: prop(day, 'resource'),
        disabled: prop(day, 'disabled'),
        highlight: prop(day, 'highlight'),
        noIeb,
        noBeb,
        dateFromPoint: allDay ? undefined : (x, y) => {
            let dayRect = rect(el);
            let scaleY = dayRect.height / el.offsetHeight;
            let {snap} = viewState;
            return addDuration(
                cloneDate(day.value.start),
                snap.duration,
                floor((y - dayRect.top) / (state.options.slotHeight * snap.ratio * scaleY))
            );
        }
    });

    return el;
}

function Event({state, viewState, chunk}) {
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
                let groupColumns = group.columns.length;
                style['z-index'] = `${groupColumn + 1}`;
                style['inset-inline-start'] = `calc((${maxWidth}) / ${groupColumns} * ${groupColumn})`;
                style['inline-size'] = `calc((${maxWidth}) / ${groupColumns} * ${(options.slotEventOverlap ? 0.5 * (1 + groupColumns - groupColumn) : 1)})`;
            }
            return style;
        }
    });
}

/** refs: the map where the event leaves its reposition function for the view under its id */
function AllDayEvent({state, viewState, chunk, id, refs}) {
    let margin = signal(0);
    let el = InteractableEvent({
        state,
        viewState,
        chunk,
        axis: 'x',
        forceMargin: () => margin.value,
        styles(style) {
            let {gridColumn, dates, event} = chunk.value;
            style['grid-column'] = `${gridColumn} / span ${dates.length}`;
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

/** days, span: functions */
export function NowIndicator({state, viewState, days, span = () => 1}) {
    let {options} = state;
    let day = computed(() => days().find(day => datesEqual(day.dayStart, state.today)));
    let top = computed(() => {
        let {now} = state;
        let {start, end} = day.value ?? {};
        return !start || now < start || now > end
            ? null
            : (now - start) / 1000 / toSeconds(options.slotDuration) * options.slotHeight;
    });

    return when(() => top.value !== null, () => attach(
        div({
            class: () => options.theme.nowIndicator,
            style: () => ({
                'grid-column': `${day.value.gridColumn + 1} / span ${span()}`,
                'inset-block-start': `${top.value}px`
            })
        }),
        () => {
            let margin = `${viewState.sidebarWidth + 5.5}px`;
            return intersectionObserver(
                (el, entry) => el.classList.toggle(options.theme.hidden, !entry.isIntersecting),
                {
                    root: state.mainEl,
                    rootMargin: isRtl() ? `0px -${margin} 0px 0px` : `0px 0px 0px -${margin}`,
                    threshold: 0.0
                }
            );
        }
    ));
}

/** A group of slots per slot label with a solid line, dotted lines between the slots inside the group */
export function SlotLines({state, viewState, slots}) {
    return div({class: () => state.options.theme.lines, 'aria-hidden': 'true'},
        swap(() => ({slots: slots(), periodicity: viewState.slotLabelPeriodicity}), ({slots, periodicity}) =>
            slots.map(slot => div(
                {style: {'--ec-slot-label-periodicity': slot[2]}},
                Array.from({length: (slot[2] ?? periodicity) - 1}, () => div())
            ))
        )
    );
}
