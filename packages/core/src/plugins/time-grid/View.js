import {computed, each, effect, signal, swap, tags, tick, untrack, when} from 'lowrender';
import {contentFrom, contentResized, empty, length, resizeObserver, runReposition, toSeconds} from '#lib';
import {attach, ColHead, DayHeader, observeSize, prop, setMainEl} from '#components';
import {createAllDayContent} from './lib.js';
import {slotState, timeGridState} from './state.js';
import {Day} from './Day.js';
import {Event} from './Event.js';
import {AllDayEvent} from './AllDayEvent.js';
import {NowIndicator} from './NowIndicator.js';
import {SlotLines} from './SlotLines.js';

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
            state, viewState, day, allDay, noIeb: () => i + 1 === length(days()), noBeb: () => !allDay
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
                    '--ec-grid-cols': length(days()),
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
