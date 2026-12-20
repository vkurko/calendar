import {computed, effect, onCleanup, tags, untrack} from 'lowrender';
import {
    bgEvent, cloneDate, contentFrom, createContent, createDefaultEventContent, createEventClasses,
    createEventTimeText, datesEqual, entries, eventBackgroundColor, eventTextColor, findFirstResource,
    helperEvent, identity, isFunction, keyEnter, setMidnight, setPayload, toEventWithLocalDates, toISOString,
    toLocalDate, toViewWithLocalDates
} from '#lib';

let {article, div, time} = tags;

/** Run the attachment (el => cleanup) on the element, again when what it reads changes */
export function attach(el, attachment) {
    effect(() => attachment()?.(el));
    return el;
}

/** Keep the size of the element up to date: observeSize(el, el => width.value = el.offsetWidth) */
export function observeSize(el, callback) {
    effect(() => {
        let observer = new ResizeObserver(() => callback(el));
        observer.observe(el);
        return () => observer.disconnect();
    });
    return el;
}

/** One property of the object in the signal, to pass it where a signal is expected */
export function prop(signal, name) {
    return {
        get value() {
            return signal.value[name];
        }
    };
}

/** The view sets the main element of the calendar while it is shown */
export function setMainEl(state, el) {
    state.mainEl = el;
    onCleanup(() => state.mainEl = undefined);
    return el;
}

/** The value of a property that is given as it is or as a function */
export function read(value) {
    return isFunction(value) ? value() : value;
}

/**
 * date, resource, disabled, highlight: signals; allDay, noIeb, noBeb: values or functions
 * classes: classNames => classNames, can read signals
 * content: dayCell => elements, instead of the dayCellContent option rendered into the day
 */
export function BaseDay({
    state, viewState, date, allDay = false, resource, disabled, highlight, noIeb, noBeb, role = 'cell',
    classes = identity, dateFromPoint, resourceFromPoint, content, defaultContent
}) {
    let {options} = state;
    let isToday = computed(() => datesEqual(date.value, state.today));
    let dayCell = computed(() => createContent(
        options.dayCellContent,
        () => ({allDay: read(allDay), date: toLocalDate(date.value), isToday: isToday.value, resource: resource?.value}),
        defaultContent
    ));

    let el = div({
        class: () => {
            let {theme} = options;
            return classes([
                theme.day,
                theme.weekdays?.[date.value.getUTCDay()],
                isToday.value && theme.today,
                highlight?.value && theme.highlight,
                disabled?.value && theme.disabled,
                read(noIeb) && theme.noIeb,
                read(noBeb) && theme.noBeb
            ]);
        },
        role,
        onpointerdown(jsEvent) {
            if (!disabled?.value) {
                // timeGrid has snap, others don't
                state.interaction.action?.select(jsEvent, viewState?.snap);
            }
        }
    }, content?.(dayCell));
    if (!content) {
        attach(el, () => contentFrom(dayCell.value.content));
    }
    setPayload(el, (x, y) => ({
        allDay: read(allDay),
        date: dateFromPoint ? dateFromPoint(x, y) : date.value,
        resource: resourceFromPoint ? resourceFromPoint(x, y) : resource?.value,
        dayEl: el,
        disabled: disabled?.value
    }));

    return el;
}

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

/** An event that can be dragged and resized when the Interaction plugin is used. forceDate, forceMargin: functions */
export function InteractableEvent({state, viewState, chunk, styles, axis, forceDate, forceMargin}) {
    let Resizer = untrack(() => state.interaction.resizer);

    return BaseEvent({
        state,
        chunk,
        styles,
        classes: classNames => state.iClasses(classNames, chunk.value.event),
        onpointerdown(jsEvent) {
            let {event} = chunk.value;
            let {action} = state.interaction;
            if (action && !bgEvent(event.display) && !helperEvent(event.display)) {
                if (action.draggable(event)) {
                    action.drag(event, jsEvent, forceDate?.(), forceMargin?.(), viewState?.snap);
                } else {
                    action.noAction();
                }
            }
        },
        body: defaultBody => Resizer
            ? Resizer({state, viewState, chunk, axis, forceDate, forceMargin, children: defaultBody})
            : defaultBody
    });
}

/**
 * date: signal, needed for a weekday; the rest: values or functions
 * cssSpan: whether the column span is set as a CSS variable
 */
export function ColHead(
    {state, date, className, weekday = true, colSpan = 1, colIndex, ariaHidden = false, disabled, highlight, cssSpan},
    ...children
) {
    let {options} = state;
    let shown = value => ariaHidden ? undefined : value;
    return div({
        class: () => {
            let {theme} = options;
            let isWeekday = read(weekday);
            return [
                read(className) ?? theme.colHead,
                isWeekday && theme.weekdays?.[date.value.getUTCDay()],
                isWeekday && datesEqual(date.value, state.today) && theme.today,
                read(highlight) && theme.highlight,
                read(disabled) && theme.disabled
            ];
        },
        style: cssSpan ? () => ({'--ec-col-group-span': read(colSpan)}) : undefined,
        role: shown('columnheader'),
        'aria-colspan': () => shown(read(colSpan) > 1 ? read(colSpan) : undefined),
        'aria-colindex': () => shown(read(colIndex)),
        'aria-hidden': ariaHidden ? 'true' : undefined
    }, children);
}

/** date: signal; alPrefix: value or function, the start of the ARIA label */
export function DayHeader({state, date, alPrefix}) {
    return attach(
        time({
            datetime: () => toISOString(date.value, 10),
            'aria-label': () => (read(alPrefix) ?? '') + state.intlDayHeaderAL.format(date.value)
        }),
        () => contentFrom(state.intlDayHeader.format(date.value))
    );
}
