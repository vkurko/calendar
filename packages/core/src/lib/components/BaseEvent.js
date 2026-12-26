import {computed, effect, tags, untrack} from 'lowrender';
import {
    bgEvent, cloneDate, contentFrom, createContent, createDefaultEventContent, createEventClasses,
    createEventTimeText, datesEqual, entries, eventBackgroundColor, eventTextColor, findFirstResource, helperEvent,
    identity, isFunction, keyEnter, setMidnight, toEventWithLocalDates, toViewWithLocalDates
} from '#lib';
import {attach} from './lib.js';

let {article, div} = tags;

/**
 * chunk: signal
 * classes: classNames => classNames, styles: style => style, both can read signals
 * body: (defaultBody, bgColor) => elements
 */
export function BaseEvent({state, chunk, classes = identity, styles = identity, onpointerdown, body = identity}) {
    let {options} = state;
    // The same event in a new chunk must not render the content of the event again
    let event = computed(() => chunk.value.event);

    // Style
    let resource = computed(() => chunk.value.resource ?? findFirstResource(event.value, state.resources));
    let bgColor = computed(() =>
        event.value.backgroundColor ?? eventBackgroundColor(resource.value) ??
        options.eventBackgroundColor ?? options.eventColor
    );
    let txtColor = computed(() =>
        event.value.textColor ?? eventTextColor(resource.value) ?? options.eventTextColor
    );

    function style() {
        return entries(styles({'background-color': bgColor.value, 'color': txtColor.value}))
            .map(entry => `${entry[0]}:${entry[1]}`).concat(event.value.styles).join(';');
    }

    function classNames() {
        let {theme, eventClassNames} = options;
        let {start, end} = chunk.value;
        let {value} = event;
        let startClipped, endClipped;
        if (value.allDay) {
            // Setting midnight and 1-second manipulation is mainly needed for timeline view
            let end1 = cloneDate(end);
            let end2 = cloneDate(value.end);
            end1.setUTCSeconds(end1.getUTCSeconds() - 1);
            end2.setUTCSeconds(end2.getUTCSeconds() - 1);
            startClipped = !datesEqual(setMidnight(cloneDate(start)), value.start);
            endClipped = !datesEqual(setMidnight(end1), setMidnight(end2));
        } else {
            startClipped = !datesEqual(start, value.start);
            endClipped = !datesEqual(end, value.end);
        }
        return classes([
            bgEvent(value.display) ? theme.bgEvent : theme.event,
            startClipped && theme.startClipped,
            endClipped && theme.endClipped,
            ...createEventClasses(eventClassNames, value, state.view)
        ]);
    }

    // Content
    let timeText = computed(() => createEventTimeText(chunk.value, options.displayEventEnd, state.intlEventTime));
    let content = computed(() => createContent(
        options.eventContent,
        () => ({
            event: toEventWithLocalDates(event.value),
            timeText: timeText.value,
            view: toViewWithLocalDates(state.view)
        }),
        () => createDefaultEventContent(chunk.value, timeText.value, options.theme)
    ));
    let bodyEl = attach(div({class: () => options.theme.eventBody}), () => contentFrom(content.value.content));

    // Handlers
    let call = name => jsEvent => {
        if (isFunction(options[name]) && !helperEvent(event.value.display)) {
            options[name]({
                event: toEventWithLocalDates(event.value), el, jsEvent, view: toViewWithLocalDates(state.view)
            });
        }
    };
    let clickable = computed(() =>
        isFunction(options.eventClick) && !bgEvent(event.value.display) && !helperEvent(event.value.display)
    );
    let click = jsEvent => clickable.value && call('eventClick')(jsEvent);
    let enter = keyEnter(click);

    let el = article({
        class: classNames,
        style,
        role: () => clickable.value ? 'button' : undefined,
        tabindex: () => clickable.value ? 0 : undefined,
        onclick: click,
        onkeydown: jsEvent => clickable.value && enter(jsEvent),
        onmouseenter: call('eventMouseEnter'),
        onmouseleave: call('eventMouseLeave'),
        onpointerdown
    }, body(bodyEl, bgColor));

    effect(() => untrack(() => {
        options.eventDidMount?.({
            event: toEventWithLocalDates(event.value),
            timeText: timeText.value,
            el,
            view: toViewWithLocalDates(state.view)
        });
    }));

    return el;
}
