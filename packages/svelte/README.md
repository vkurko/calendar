# EventCalendar for Svelte

The Svelte component of [EventCalendar](https://github.com/vkurko/calendar), a full-sized drag & drop JavaScript event calendar with resource & timeline views.

See the [demo](https://vkurko.github.io/calendar/) and the [documentation](https://github.com/vkurko/calendar#readme) of all options and methods.

## Usage
The first step is to install the EventCalendar `svelte` package:
```bash
npm install --save-dev @event-calendar/svelte
```
This package provides the `EventCalendar` component, as well as plugins for various views. You must use at least one plugin that provides a view. The following plugins are currently available:

* `DayGrid`
* `List`
* `ResourceTimeline`
* `ResourceTimeGrid`
* `TimeGrid`
* `Timeline`
* `Interaction` (doesn't provide a view)

Then in your Svelte 5 component, use the calendar like this:
```html
<script>
    import {EventCalendar, TimeGrid} from '@event-calendar/svelte';
    import '@event-calendar/svelte/index.css';

    let events = $state([
        // your list of events
    ]);
</script>

<EventCalendar
    plugins={[TimeGrid]}
    view="timeGridWeek"
    {events}
    eventClick={({event}) => console.log(event.id)}
/>
```
All [options](https://github.com/vkurko/calendar#options) are passed as props, and the calendar is updated when they change. They can also be given as one object in the `options` prop, the options passed as separate props take precedence. The `class`, `style` and `id` props are set on the element that wraps the calendar.

The calendar is destroyed gracefully when the component containing it is destroyed.

### Rendering content with snippets
The following options are given as Svelte snippets:

* [allDayContent](https://github.com/vkurko/calendar#alldaycontent)
* [dayCellContent](https://github.com/vkurko/calendar#daycellcontent)
* [eventContent](https://github.com/vkurko/calendar#eventcontent)
* [moreLinkContent](https://github.com/vkurko/calendar#morelinkcontent)
* [noEventsContent](https://github.com/vkurko/calendar#noeventscontent)
* [resourceLabelContent](https://github.com/vkurko/calendar#resourcelabelcontent)
* [weekNumberContent](https://github.com/vkurko/calendar#weeknumbercontent)
* the `content` property of [customButtons](https://github.com/vkurko/calendar#custombuttons): the snippet is named `customButton` followed by the name of the button with the first letter capitalized

```html
<EventCalendar plugins={[TimeGrid]} headerToolbar={{start: 'title', center: '', end: 'filter today prev,next'}}>
    {#snippet eventContent({event, timeText})}
        <EventBody {event} time={timeText}/>
    {/snippet}
    {#snippet customButtonFilter()}
        <input bind:value={query}>
    {/snippet}
</EventCalendar>
```
A snippet can also be passed as a prop, which is convenient when it is declared elsewhere: `eventContent={myEventContent}`. The argument of the snippet is described in the documentation of each option, as the argument of its function.

To define the content of these options without a snippet, as a string, an object or a function, pass them in the `options` prop.

### Calling methods in Svelte
The [methods](https://github.com/vkurko/calendar#methods) of the calendar are available through `bind:this`:
```html
<script>
    import {EventCalendar, TimeGrid} from '@event-calendar/svelte';

    let calendar = $state();
</script>

<EventCalendar bind:this={calendar} plugins={[TimeGrid]}/>
<button onclick={() => calendar.next()}>Next</button>
```

## License
MIT
