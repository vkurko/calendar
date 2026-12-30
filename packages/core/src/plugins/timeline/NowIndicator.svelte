<script>
    import {getContext} from 'svelte';
    import {findNowDay, toSeconds, intersectionObserver, isRtl} from '#lib';

    let {mainEl, now, today, options: {slotDuration, slotWidth, theme}} = $derived(getContext('state'));
    let {grid, sidebarWidth} = $derived(getContext('view-state'));

    // Layout
    let {gridColumn, start} = $derived(findNowDay(grid[0], now, today) ?? {});
    let left = $derived((now - start) / 1000 / toSeconds(slotDuration) * slotWidth);

    // Observe intersections
    let observerOptions = $derived({
        root: mainEl,
        rootMargin: isRtl() ? `0px -${sidebarWidth + 1}px 0px 0px` : `0px 0px 0px -${sidebarWidth + 1}px`,
        threshold: 0.0,
    });
    function onIntersect(el, entry) {
        el.classList.toggle(theme.hidden, !entry.isIntersecting);
    }
</script>

{#if gridColumn}
    <div {@attach intersectionObserver(onIntersect, observerOptions)}
         class="{theme.nowIndicator}"
         style:grid-column="{gridColumn + 1}"
         style:grid-row="2 / span {grid.length}"
         style:inset-inline-start="{left}px"
    ></div>
{/if}
