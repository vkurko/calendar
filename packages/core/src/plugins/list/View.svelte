<script>
    import {getContext, setContext} from 'svelte';
    import {
        addDay, cloneDate, contentFrom, createContent, bgEvent, eventIntersects, isFunction, outsideRange,
        toViewWithLocalDates
    } from '#lib';
    import ViewState from './state.svelte.js';
    import Day from './Day.svelte';

    let mainState = getContext('state');
    let viewState = new ViewState(mainState);
    setContext('view-state', viewState);

    let {filteredEvents, snippets, view, viewDates, options: {noEventsClick, noEventsContent, theme, validRange}} = $derived(mainState);

    // Only the days that list events count, see Day.svelte: hidden days are not in viewDates,
    // and the days outside validRange show no events
    let noEvents = $derived.by(() => {
        for (let date of viewDates) {
            if (!outsideRange(date, validRange)) {
                let end = addDay(cloneDate(date));
                for (let event of filteredEvents) {
                    if (!bgEvent(event.display) && eventIntersects(event, date, end)) {
                        return false;
                    }
                }
            }
        }
        return true;
    });

    let content = $derived(createContent(
        noEventsContent, undefined, undefined, snippets.noEventsContent
    ));

    function onclick(jsEvent) {
        if (isFunction(noEventsClick)) {
            noEventsClick({jsEvent, view: toViewWithLocalDates(view)});
        }
    }
</script>

<section bind:this={mainState.mainEl} class="{theme.main}">
    {#if noEvents}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="{theme.noEvents}"
            {onclick}
            {@attach contentFrom(content.content, content.snippet)}
        >{@render content.snippet?.(content.arg)}</div>
    {:else}
        {#each viewDates as date}
            <Day {date}/>
        {/each}
    {/if}
</section>
