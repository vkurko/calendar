<script>
    import {getContext, setContext, tick} from 'svelte';
    import {
        max, resizeObserver, contentFrom, contentResized, toSeconds, min, isRtl, empty, length, toISOString,
        createWeekNumberContent, toTime, uid, rect, createContent, datesEqual, toLocalDate
    } from '#lib';
    import {getSlotTimeLimits, layoutChunks} from './lib.js';
    import ViewState from './state.svelte.js';
    import {ColHead, DayHeader} from '#components';
    import Day from './Day.svelte';
    import Event from './Event.svelte';
    import NowIndicator from './NowIndicator.svelte';

    // The view of a plugin with resources passes its own state and the content of the sidebar
    let {sidebar, viewState} = $props();

    let mainState = getContext('state');
    // svelte-ignore state_referenced_locally
    if (!viewState) {
        viewState = new ViewState(mainState);
    }
    // svelte-ignore state_referenced_locally
    setContext('view-state', viewState);

    let {mainEl, scrollDate, snippets, today, viewDates, options: {
        columnWidth, dayCellContent, eventGap, eventOrderStrict, nowIndicator, scrollTime, slotDuration, slotHeight, slotWidth, theme, weekNumberContent
    }} = $derived(mainState);
    let {chunks, bgChunks, iChunks, units, daySlots, dayTimeLimits, grid, extraHeads, intlMonthHeader, monthView,
        sidebarWidth, slotLabelPeriodicity} = $derived(viewState);
    // The resources of the grid rows, a single row has no resource when the view has no resources
    let rows = $derived(grid.map(days => days[0]?.resource));
    let rowKey = resource => resource ? uid(resource) : 0;

    let headerHeight = $state(0);

    // Handle scrollTime
    let scrolledTo;  // the scrollDate value that has already been scrolled to
    $effect(() => {
        scrollTime;
        scrollDate;
        if (!empty(viewDates)) {
            tick().then(scrollToTime);
        }
    });
    function scrollToTime() {
        if (!mainEl) {
            // The view was destroyed before the tick came
            return;
        }
        let scrollLeft = 0;
        let target = scrollDate && scrollDate !== scrolledTo ? scrollDate : today;
        scrolledTo = scrollDate;
        let targetOutOfView = target < viewDates[0] || target > viewDates.at(-1);
        if (monthView) {
            if (!targetOutOfView) {
                let days = grid[0];
                for (let day of days) {
                    if (day.dayStart >= target) {
                        mainEl.scrollLeft = (mainEl.scrollWidth - sidebarWidth) / length(days) * (day.gridColumn - 1) * (isRtl() ? -1 : 1);
                        break;
                    }
                }
            }
        } else {
            for (let date of viewDates) {
                let slotTimeLimits = getSlotTimeLimits(dayTimeLimits, date);
                if (targetOutOfView || date >= target) {
                    scrollLeft += max(
                        min(toSeconds(scrollTime), toSeconds(slotTimeLimits.max)) - toSeconds(slotTimeLimits.min),
                        0
                    );
                    break;
                } else {
                    scrollLeft += toSeconds(slotTimeLimits.max) - toSeconds(slotTimeLimits.min);
                }
            }
            mainEl.scrollLeft = scrollLeft / toSeconds(slotDuration) * slotWidth * (isRtl() ? -1 : 1);
        }
    }

    // Rows, the resource under the pointer is found by its row
    let rowEls = [];
    function resourceFromPoint(x, y) {
        rowEls.length = length(rows);
        let lo = 0, hi = rowEls.length - 1;
        while (lo < hi) {
            let mid = (lo + hi) >> 1;
            if (y < rect(rowEls[mid]).bottom) {
                hi = mid;
            } else {
                lo = mid + 1;
            }
        }
        return rows[lo];
    }

    // Events reposition
    let refs = [];
    function reposition() {
        refs.length = chunks.length;
        let heights = new Map(chunks.map((chunk, i) => [chunk, refs[i]?.measure() ?? 0]));
        layoutChunks(units, heights, eventOrderStrict, eventGap);
        for (let ref of refs) {
            ref?.reposition();
        }
    }
    $effect(() => {
        eventGap;
        eventOrderStrict;
        chunks;
        // Wait for the event components to mount, otherwise new events are not positioned
        tick().then(reposition);
    });
</script>

{#if !empty(grid) && !empty(grid[0])}
    <section
        bind:this={mainState.mainEl}
        class="{theme.main}"
        style:--ec-grid-cols="{length(grid[0])}"
        style:--ec-grid-rows="{length(grid) > 1 ? `repeat(${length(grid) - 1}, auto)` : ''} 1fr"
        style:--ec-col-width="{monthView ? columnWidth ?? 'minmax(4em, 1fr)' : 'min-content'}"
        style:--ec-slot-label-periodicity="{slotLabelPeriodicity}"
        style:--ec-slot-height="{slotHeight}px"
        style:--ec-slot-width="{slotWidth}px"
        style:--ec-header-height="{headerHeight}px"
        style:--ec-sidebar-width="{sidebarWidth}px"
        {@attach resizeObserver(reposition, true)}
        {@attach contentResized(reposition)}
    >
        <header bind:offsetHeight={headerHeight} class="{theme.header}">
            {#if sidebar}
                <aside class="{theme.sidebar}" bind:offsetWidth={viewState.sidebarWidth}></aside>
            {/if}
            <div class="{theme.grid}" role="row">
                {#each extraHeads.months as {date, gridColumn, span}}
                    <ColHead className={theme.colGroup} colIndex={gridColumn} colSpan={span} cssSpan weekday={false}>
                        <time
                            datetime="{toISOString(date, 10)}"
                            {@attach contentFrom(intlMonthHeader.format(date))}
                        ></time>
                    </ColHead>
                {/each}
                {#each extraHeads.weeks as {number, date, gridColumn, span}}
                    {@const weekNumber = createWeekNumberContent(
                        number, date, weekNumberContent, snippets.weekNumberContent
                    )}
                    <ColHead className={theme.colGroup} colIndex={gridColumn} colSpan={span} cssSpan weekday={false}>
                        <span
                            class="{theme.weekNumber}"
                            {@attach contentFrom(weekNumber.content, weekNumber.snippet)}
                        >{@render weekNumber.snippet?.(weekNumber.arg)}</span>
                    </ColHead>
                {/each}
                {#each grid[0] as {dayStart: date, disabled, highlight}, i}
                    <ColHead {date} colIndex={1 + i} {disabled} {highlight}>
                        <DayHeader {date}/>
                    </ColHead>
                {/each}
                {#if !monthView}
                    {#each grid[0] as {dayStart: date, disabled, highlight}}
                        <ColHead {date} className={theme.slots} {disabled} {highlight} ariaHidden>
                            {#each daySlots[toTime(date)] as slot}
                                <div
                                    class="{theme.slot}"
                                    style:--ec-slot-label-periodicity={slot[2]}
                                >
                                    <time
                                        datetime="{slot[0]}"
                                        {@attach contentFrom(slot[1])}
                                    ></time>
                                </div>
                            {/each}
                        </ColHead>
                    {/each}
                {/if}
            </div>
        </header>

        <div class="{theme.body}" role="rowgroup">
            {#if sidebar}
                <aside class="{theme.sidebar}">
                    {@render sidebar()}
                </aside>
            {/if}
            <div class="{theme.grid}" role="row">
                {#each grid[0] as day, j}
                    <Day {day} {resourceFromPoint} noIeb={j + 1 === length(grid[0])}/>
                {/each}
            </div>
            <div class="{theme.events}">
                {#each rows as resource, i (rowKey(resource))}
                    <!-- svelte-ignore binding_property_non_reactive -->
                    <div
                        bind:this={rowEls[i]}
                        class={[theme.row, i + 1 === length(rows) && theme.noBeb]}
                        style:grid-row="{i + 1}"
                    ></div>
                {/each}
                {#if dayCellContent || snippets.dayCellContent}
                    {#each rows as resource, i (rowKey(resource))}
                        {#each grid[0] as {dayStart: date, gridColumn}}
                            {@const dayCell = createContent(
                                dayCellContent,
                                () => ({allDay: monthView, date: toLocalDate(date), isToday: datesEqual(date, today), resource}),
                                undefined,
                                snippets.dayCellContent
                            )}
                            <div
                                style:grid-area="{i + 1} / {gridColumn}"
                                {@attach contentFrom(dayCell.content, dayCell.snippet)}
                            >{@render dayCell.snippet?.(dayCell.arg)}</div>
                        {/each}
                    {/each}
                {/if}
                {#each chunks as chunk, i (chunk.id)}
                    <!-- svelte-ignore binding_property_non_reactive -->
                    <Event bind:this={refs[i]} {chunk}/>
                {/each}
                {#each bgChunks as chunk (chunk.id)}
                    <Event {chunk}/>
                {/each}
                {#each iChunks as chunk}
                    <Event {chunk}/>
                {/each}
            </div>
        </div>

        {#if nowIndicator && !monthView}
            <NowIndicator/>
        {/if}
    </section>
{/if}
