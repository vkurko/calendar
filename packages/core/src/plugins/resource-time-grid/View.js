import {computed, each, effect, signal, swap, tick, untrack, when} from 'lowrender';
import {assign, isRtl, length} from '#lib';
import {ColHead, DayHeader, prop} from '#components';
import {slotState, timeGridState} from '../time-grid/state.js';
import TimeGridView from '../time-grid/View.js';
import {NowIndicator} from '../time-grid/NowIndicator.js';
import {grid, viewResources} from './derived.js';
import {Label} from './Label.js';

let index = (item, index) => index;

export default function View({state}) {
    let {options} = state;
    let viewState = assign(slotState(state), {viewResources: computed(viewResources(state))});
    timeGridState(state, viewState, grid);
    let groupSize = () => length(viewState.grid[0]);
    // The texts of the resource labels by the keys of their groups
    let labels = signal({});

    // Handle scrollTime (scroll to date)
    let scrolledTo;  // the scrollDate value that has already been scrolled to
    effect(() => {
        if (options.datesAboveResources) {
            // Dependencies
            state.viewDates;
            options.scrollTime;
            state.scrollDate;
            tick().then(() => untrack(scrollToDate));
        }
    });
    function scrollToDate() {
        let {mainEl, scrollDate, today, viewDates} = state;
        if (!mainEl) {
            // The view was destroyed before the tick came
            return;
        }
        let target = scrollDate && scrollDate !== scrolledTo ? scrollDate : today;
        scrolledTo = scrollDate;
        if (target >= viewDates[0] && target <= viewDates.at(-1)) {
            let day = viewState.grid.map(days => days[0]).find(day => day.dayStart >= target);
            if (day) {
                mainEl.scrollLeft = (mainEl.scrollWidth - viewState.sidebarWidth) /
                    (length(viewState.grid) * groupSize()) * (day.gridColumn - 1) * (isRtl() ? -1 : 1);
            }
        }
    }

    function heads() {
        return [
            // A head per group: a resource with its dates or a date with its resources
            each(() => viewState.grid, days => days[0].groupKey, (days, key, group) => {
                let day = prop(days, 0);
                let date = prop(day, 'dayStart');
                return ColHead(
                    {
                        state,
                        date,
                        className: () => groupSize() > 1 ? options.theme.colGroup : undefined,
                        weekday: () => options.datesAboveResources,
                        colSpan: () => length(days.value),
                        colIndex: () => 1 + group.value * length(days.value),
                        disabled: () => options.datesAboveResources && day.value.disabled,
                        highlight: () => options.datesAboveResources && day.value.highlight
                    },
                    swap(() => options.datesAboveResources, datesAbove => datesAbove
                        ? DayHeader({state, date})
                        : Label({
                            state,
                            resource: prop(day, 'resource'),
                            setLabel: label => labels.value = {...labels.value, [key]: label + ', '}
                        })
                    )
                );
            }),
            when(() => groupSize() > 1, () => each(() => viewState.grid.flat(), day => `${day.groupKey}_${day.key}`, (day, key, i) => {
                let date = prop(day, 'dayStart');
                return ColHead(
                    {
                        state,
                        date,
                        colIndex: () => 1 + i.value,
                        disabled: () => day.value.disabled,
                        highlight: () => day.value.highlight
                    },
                    swap(() => options.datesAboveResources, datesAbove => datesAbove
                        ? Label({state, resource: prop(day, 'resource'), date})
                        : DayHeader({state, date, alPrefix: () => labels.value[day.value.groupKey]})
                    )
                );
            }))
        ];
    }

    function indicator() {
        let all = () => viewState.grid.flat();
        return swap(
            () => options.datesAboveResources ? 'date' : groupSize() > 1 ? 'resource' : 'all',
            mode => mode === 'resource'
                ? each(() => viewState.grid, index, days => NowIndicator({state, viewState, days: () => days.value}))
                : NowIndicator({
                    state, viewState, days: all, span: () => mode === 'date' ? groupSize() : length(viewState.grid)
                })
        );
    }

    return TimeGridView({state, viewState, heads, indicator});
}
