<script>
    import {getContext} from 'svelte';
    import {findNowDay, toSeconds, intersectionObserver, isRtl} from '#lib';

    let {days, span = 1} = $props();

    let {mainEl, now, today, options: {slotDuration, slotHeight, theme}} = $derived(getContext('state'));
    let {sidebarWidth} = $derived(getContext('view-state'));

    // Layout
    let {gridColumn, start} = $derived(findNowDay(days, now, today) ?? {});
    let top = $derived((now - start) / 1000 / toSeconds(slotDuration) * slotHeight);

    // Observe intersections
    let observerOptions = $derived({
        root: mainEl,
        rootMargin: isRtl() ? `0px -${sidebarWidth + 5.5}px 0px 0px` : `0px 0px 0px -${sidebarWidth + 5.5}px`,
        threshold: 0.0,
    });
    function onIntersect(el, entry) {
        el.classList.toggle(theme.hidden, !entry.isIntersecting);
    }
</script>

{#if gridColumn}
    <div {@attach intersectionObserver(onIntersect, observerOptions)}
        class="{theme.nowIndicator}"
        style:grid-column="{gridColumn + 1} / span {span}"
        style:inset-block-start="{top}px"
    ></div>
{/if}
