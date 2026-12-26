import {computed, each, effect, onCleanup, signal, swap, tags, tick, untrack, when} from 'lowrender';
import {
    contentFrom, contentResized, createContent, createWeekNumberContent, datesEqual, empty, isRtl, length, max, min,
    rect, resizeObserver, toISOString, toLocalDate, toSeconds, toTime, uid
} from '#lib';
import {attach, ColHead, DayHeader, observeSize, prop, setMainEl} from '#components';
import {getSlotTimeLimits, layoutChunks} from './lib.js';
import {timelineState} from './state.js';
import {Day} from './Day.js';
import {Event} from './Event.js';
import {NowIndicator} from './NowIndicator.js';

let {aside, div, header, section, span, time} = tags;
let index = (item, index) => index;

/** The view of a plugin with resources passes its own state and the content of the sidebar */
export default function View({state, viewState = timelineState(state), sidebar}) {
    let {options} = state;
    let cls = name => () => options.theme[name];
    let days = () => viewState.grid[0];
    // The resources of the grid rows, a single row has no resource when the view has no resources
    let rows = computed(() => viewState.grid.map(days => days[0]?.resource));
    let headerHeight = signal(0);

    // Rows, the resource under the pointer is found by its row
    let rowKey = resource => resource ? uid(resource) : 0;
    let rowElsByKey = new Map();
    function resourceFromPoint(x, y) {
        let rowEls = rows.value.map(resource => rowElsByKey.get(rowKey(resource)));
        let lo = 0, hi = length(rows.value) - 1;
        while (lo < hi) {
            let mid = (lo + hi) >> 1;
            if (y < rect(rowEls[mid]).bottom) {
                hi = mid;
            } else {
                lo = mid + 1;
            }
        }
        return rows.value[lo];
    }

    // Events reposition
    let refs = new Map();
    function reposition() {
        untrack(() => {
            let {chunks} = viewState;
            let heights = new Map(chunks.map(chunk => [chunk, refs.get(chunk.id)?.measure() ?? 0]));
            layoutChunks(viewState.units, heights, options.eventOrderStrict, options.eventGap);
            refs.forEach(ref => ref.reposition());
        });
    }
    effect(() => {
        // Dependencies
        options.eventGap;
        options.eventOrderStrict;
        viewState.chunks;

        // Wait for the content that is rendered later than the events: the components of React, Vue and Angular
        tick().then(reposition);
    });

    function Heads() {
        return [
            each(() => viewState.extraHeads.months, index, month => ColHead(
                {
                    state,
                    className: cls('colGroup'),
                    colIndex: () => month.value.gridColumn,
                    colSpan: () => month.value.span,
                    cssSpan: true,
                    weekday: false
                },
                attach(
                    time({datetime: () => toISOString(month.value.date, 10)}),
                    () => contentFrom(viewState.intlMonthHeader.format(month.value.date))
                )
            )),
            each(() => viewState.extraHeads.weeks, index, week => ColHead(
                {
                    state,
                    className: cls('colGroup'),
                    colIndex: () => week.value.gridColumn,
                    colSpan: () => week.value.span,
                    cssSpan: true,
                    weekday: false
                },
                attach(span({class: cls('weekNumber')}), () => contentFrom(
                    createWeekNumberContent(week.value.number, week.value.date, options.weekNumberContent).content
                ))
            )),
            each(days, index, (day, i) => ColHead(
                {
                    state,
                    date: prop(day, 'dayStart'),
                    colIndex: 1 + i,
                    disabled: () => day.value.disabled,
                    highlight: () => day.value.highlight
                },
                DayHeader({state, date: prop(day, 'dayStart')})
            )),
            when(() => !viewState.monthView, () => each(days, index, day => ColHead(
                {
                    state,
                    date: prop(day, 'dayStart'),
                    className: cls('slots'),
                    disabled: () => day.value.disabled,
                    highlight: () => day.value.highlight,
                    ariaHidden: true
                },
                swap(() => viewState.daySlots[toTime(day.value.dayStart)], slots => slots.map(slot => div(
                    {class: cls('slot'), style: {'--ec-slot-label-periodicity': slot[2]}},
                    attach(time({datetime: slot[0]}), () => contentFrom(slot[1]))
                )))
            )))
        ];
    }

    function DayCells() {
        return each(() => rows.value, rowKey, (resource, key, row) => each(days, index, day => attach(
            div({style: () => ({'grid-area': `${row.value + 1} / ${day.value.gridColumn}`})}),
            () => contentFrom(createContent(
                options.dayCellContent,
                () => ({
                    allDay: viewState.monthView,
                    date: toLocalDate(day.value.dayStart),
                    isToday: datesEqual(day.value.dayStart, state.today),
                    resource: resource.value
                })
            ).content)
        )));
    }

    function Main() {
        let headerEl = header({class: cls('header')},
            sidebar && observeSize(aside({class: cls('sidebar')}), el => viewState.sidebarWidth = el.offsetWidth),
            div({class: cls('grid'), role: 'row'}, Heads())
        );
        observeSize(headerEl, () => headerHeight.value = headerEl.offsetHeight);

        let el = setMainEl(state, section(
            {
                class: cls('main'),
                style: () => {
                    let {grid, monthView} = viewState;
                    return {
                        '--ec-grid-cols': length(grid[0]),
                        '--ec-grid-rows': `${length(grid) > 1 ? `repeat(${length(grid) - 1}, auto)` : ''} 1fr`,
                        '--ec-col-width': monthView ? options.columnWidth ?? 'minmax(4em, 1fr)' : 'min-content',
                        '--ec-slot-label-periodicity': viewState.slotLabelPeriodicity,
                        '--ec-slot-height': `${options.slotHeight}px`,
                        '--ec-slot-width': `${options.slotWidth}px`,
                        '--ec-header-height': `${headerHeight.value}px`,
                        '--ec-sidebar-width': `${viewState.sidebarWidth}px`
                    };
                }
            },
            headerEl,
            div({class: cls('body'), role: 'rowgroup'},
                sidebar && aside({class: cls('sidebar')}, sidebar()),
                div({class: cls('grid'), role: 'row'},
                    each(days, index, (day, i) => Day({
                        state, viewState, day, resourceFromPoint, noIeb: () => i + 1 === length(days())
                    }))
                ),
                div({class: cls('events')},
                    each(() => rows.value, rowKey, (resource, key, row) => {
                        let el = div({
                            class: () => [options.theme.row, row.value + 1 === length(rows.value) && options.theme.noBeb],
                            style: () => ({'grid-row': row.value + 1})
                        });
                        rowElsByKey.set(key, el);
                        onCleanup(() => rowElsByKey.delete(key));
                        return el;
                    }),
                    when(() => options.dayCellContent, DayCells),
                    each(() => viewState.chunks, chunk => chunk.id, (chunk, id) => Event({state, viewState, chunk, id, refs})),
                    each(() => viewState.bgChunks, chunk => chunk.id, chunk => Event({state, viewState, chunk})),
                    each(() => viewState.iChunks, index, chunk => Event({state, viewState, chunk}))
                )
            ),
            when(() => options.nowIndicator && !viewState.monthView, () => NowIndicator({state, viewState}))
        ));
        attach(el, () => resizeObserver(reposition, true));
        attach(el, () => contentResized(reposition));

        // Handle scrollTime
        let scrolledTo;  // the scrollDate value that has already been scrolled to
        effect(() => {
            // Dependencies
            let {scrollTime} = options;
            let {scrollDate} = state;
            if (!empty(state.viewDates)) {
                untrack(() => {
                    let {today, viewDates} = state;
                    let direction = isRtl() ? -1 : 1;
                    let target = scrollDate && scrollDate !== scrolledTo ? scrollDate : today;
                    scrolledTo = scrollDate;
                    let targetOutOfView = target < viewDates[0] || target > viewDates.at(-1);
                    if (viewState.monthView) {
                        let day = !targetOutOfView && days().find(day => day.dayStart >= target);
                        if (day) {
                            el.scrollLeft = (el.scrollWidth - viewState.sidebarWidth) / length(days()) *
                                (day.gridColumn - 1) * direction;
                        }
                    } else {
                        let scrollLeft = 0;
                        for (let date of viewDates) {
                            let limits = getSlotTimeLimits(viewState.dayTimeLimits, date);
                            if (targetOutOfView || date >= target) {
                                scrollLeft += max(
                                    min(toSeconds(scrollTime), toSeconds(limits.max)) - toSeconds(limits.min), 0
                                );
                                break;
                            }
                            scrollLeft += toSeconds(limits.max) - toSeconds(limits.min);
                        }
                        el.scrollLeft = scrollLeft / toSeconds(options.slotDuration) * options.slotWidth * direction;
                    }
                });
            }
        });

        return el;
    }

    return when(() => !empty(viewState.grid) && !empty(days()), Main);
}
