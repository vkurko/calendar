<script>
    import {setContext} from 'svelte';
    import {EventCalendar, Interaction, TimeGrid, List} from '../../../packages/svelte/src/index.js';
    import Badge from './Badge.svelte';

    setContext('label', 'from context');

    let count = $state(0);
    let withButton = $state(true);
    let calendar = $state();
    let editable = $state(true);
    let options = $state({
        view: 'timeGridWeek',
        date: '2026-10-08',
        headerToolbar: {start: 'title my', center: '', end: 'timeGridWeek,listWeek prev,next'},
        events: [
            {id: 1, start: '2026-10-08T09:00', end: '2026-10-08T11:00', title: 'One'},
            {id: 2, start: '2026-10-09T09:00', end: '2026-10-09T11:00', title: 'Two'}
        ]
    });

    window.app = {
        options,
        get calendar() { return calendar; },
        increment: () => count++,
        toggleButton: () => withButton = !withButton,
        setEditable: value => editable = value
    };
</script>

{#snippet customButtonMy()}
    <button class="my" onclick={() => count++}>Clicked {count}</button>
{/snippet}

<EventCalendar bind:this={calendar} plugins={[TimeGrid, List, Interaction]} {options} {editable} class="wrap" data-test="yes" customButtonMy={withButton ? customButtonMy : undefined}>
    {#snippet eventContent({event, timeText})}
        <b class="snippet">{event.title} / {timeText} / {count}</b> <Badge/>
    {/snippet}
</EventCalendar>
