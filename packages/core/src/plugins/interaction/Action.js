import {onCleanup, renderEffect, untrack} from 'lowrender';
import {
    addDuration, ancestor, assign, cloneDate, cloneEvent, createDuration, getElementWithPayload, getPayload,
    isFunction, listen, noop, resolveOffset, runAll, setOffset, toEventWithLocalDates, toISOString, toLocalDate,
    toViewWithLocalDates
} from '#lib';
import {
    animate, copyEventData, createSelectEvent, distance, dragCandidate, eventDraggable, getViewport, limit,
    prepareResize, resizeCandidate, scrollNearEdges, selectCandidate
} from './lib';

export function createAction(state) {
    let {options} = state;

    const ACTION_DRAG = 1;
    const ACTION_RESIZE_END = 2;
    const ACTION_RESIZE_START = 3;
    const ACTION_SELECT = 4;
    const ACTION_CLICK = 5;
    const ACTION_NO_ACTION = 6;
    let action;
    let interacting;
    let event;
    let iEvent;
    let display;
    let date, newDate;
    let resource, newResource;
    let fromX, fromY;
    let toX, toY;
    let gridEl, allDaySlot;
    let delta;
    let allDay;
    let iClass;
    let refused;  // whether the current position is refused by the constraint
    let minResize;  // minimum end time when resizing
    let selectStep;  // minimum selection step
    let selected;  // whether selection has been made
    let noDateClick;  // do not perform date click
    let timer;  // timer for long press delays
    let viewport;
    let margin;
    let snapDuration;  // step for timeGrid views
    let extraDuration;  // extra duration for zero duration events
    // On a touch screen a long press selects an event: it stays selected when the finger is lifted, shows its
    // resize handles, and is dragged and resized with no delay until something else is touched
    let immediate;  // whether the selected event is touched, the action starts as soon as the finger moves

    function draggable(event) {
        return eventDraggable(event, options.eventStartEditable, options.editable);
    }

    function drag(eventToDrag, jsEvent, forceDate, forceMargin, snap) {
        if (!action) {
            action = validJsEvent(jsEvent) ? ACTION_DRAG : ACTION_NO_ACTION;

            if (complexAction()) {
                event = eventToDrag;

                common(jsEvent, snap);

                if (forceDate) {
                    // Force date in popup
                    date = forceDate;
                }

                if (forceMargin) {
                    margin = forceMargin;
                }

                iClass = 'dragging';

                move(jsEvent);
            }
        }
    }

    function resize(chunk, jsEvent, start, axis, forceDate, forceMargin, snap) {
        if (!action) {
            action = validJsEvent(jsEvent) ? (
                start ? ACTION_RESIZE_START : ACTION_RESIZE_END
            ) : ACTION_NO_ACTION;

            if (complexAction()) {
                event = chunk.event;

                common(jsEvent, snap);

                if (forceMargin) {
                    margin = forceMargin;
                }

                iClass = axis === 'x' ? 'resizingX' : 'resizingY';

                // The slot the handle is taken at
                let pointerDate = date;

                ({date, minResize, extraDuration} = prepareResize(
                    event, resizingStart(), allDay, chunk.zeroDuration, snapDuration
                ));

                // The handle of a selected event sticks out of it: taken in the slot next to the event,
                // it is resized from that slot, so that the event does not jump by a slot
                let step = allDay ? createDuration({day: 1}) : snapDuration;
                if (step && +pointerDate === +addDuration(cloneDate(date), step, resizingStart() ? -1 : 1)) {
                    date = pointerDate;
                }

                if (forceDate) {
                    // Force date in popup
                    date = forceDate;
                }

                move(jsEvent);
            }
        }
    }

    function select(jsEvent, snap) {
        if (!action) {
            action = validJsEvent(jsEvent) ? (
                options.selectable && !state.features.includes('list') ? ACTION_SELECT : ACTION_CLICK
            ) : ACTION_NO_ACTION;

            if (complexAction()) {
                common(jsEvent, snap);

                iClass = 'selecting';

                selectStep = allDay ? createDuration({day: 1}) : snapDuration;

                // Create dummy source event
                event = {
                    allDay,
                    start: date,
                    end: addDuration(cloneDate(date), selectStep),
                    resourceIds: resource ? [resource.id] : []
                };

                move(jsEvent);
            }
        }
    }

    function noAction() {
        if (!action) {
            action = ACTION_NO_ACTION;
        }
    }

	function common(jsEvent, snap) {
        window.getSelection().removeAllRanges();

        fromX = toX = jsEvent.clientX;
        fromY = toY = jsEvent.clientY;

        snapDuration = snap?.duration;

        let dayEl = getElementWithPayload(toX, toY);
        ({allDay, date, resource} = getPayload(dayEl)(toX, toY));

        allDaySlot = state.mainEl !== ancestor(dayEl, 3);
        gridEl = ancestor(dayEl, 1);
        viewport = getViewport(state.mainEl, gridEl, allDaySlot);

        if (jsEvent.pointerType !== 'mouse') {
            immediate = !selecting() && event.id === state.interaction.selectedId;
            if (!immediate) {
                // For touch devices init long press delay
                timer = setTimeout(() => {
                    if (action) {
                        interacting = true;
                        if (!selecting()) {
                            state.interaction.selectedId = event.id;
                        }
                        move(jsEvent);
                    }
                }, (selecting() ? options.selectLongPressDelay : options.eventLongPressDelay) ?? options.longPressDelay);
            }
        }
    }

    function move(jsEvent) {
        if (
            interacting ||
            jsEvent && (jsEvent.pointerType === 'mouse' || immediate) && distance(fromX, fromY, toX, toY) >= (selecting() ? options.selectMinDistance : options.eventDragMinDistance)
        ) {
            interacting = true;
            unselect(jsEvent);

            if (!iEvent) {
                if (selecting()) {
                    iEvent = createSelectEvent(event, options.selectBackgroundColor);
                } else {
                    createIEvent(jsEvent, resizing() ? options.eventResizeStart : options.eventDragStart);
                }
            }

            let payload = findPayload(findDayEl());
            if (payload) {
                let newAllDay;
                ({allDay: newAllDay, date: newDate, resource: newResource} = payload);

                if (newAllDay === allDay) {
                    let candidate, constraintFn;
                    delta = createDuration((newDate - date) / 1000);
                    if (selecting()) {
                        candidate = selectCandidate(iEvent, event, delta, selectStep);
                        constraintFn = options.selectConstraint;
                    } else if (dragging()) {
                        candidate = dragCandidate(iEvent, event, delta, resource, newResource);
                        constraintFn = options.dragConstraint;
                    } else {
                        [candidate, delta] = resizeCandidate(
                            iEvent, event, delta, resizingStart(), minResize, extraDuration
                        );
                        constraintFn = options.resizeConstraint;
                    }
                    // Check constraint
                    refused = false;
                    if (constraintFn !== undefined) {
                        candidate = copyEventData(cloneEvent(event), candidate);
                        refused = constraintFn(
                            selecting()
                                ? createSelectCallbackInfo(candidate, jsEvent)
                                : createCallbackInfo(candidate, event, jsEvent)
                        ) === false;
                    }
                    // Update preview event, otherwise it stays at the last allowed position
                    if (!refused) {
                        updateIEvent(candidate);
                    }
                }
            }

            state.iClass = refused ? 'notAllowed' : iClass;
        }

        if (options.dragScroll) {
            animate(() => {
                if (viewport) {
                    scrollNearEdges(state.mainEl, viewport, toX, toY, allDaySlot);
                }
            });
        }
    }

    function handleScroll() {
        if (complexAction()) {
            viewport = getViewport(state.mainEl, gridEl, allDaySlot);
            move();
        }
    }

    function handlePointerMove(jsEvent) {
        if (complexAction() && jsEvent.isPrimary) {
            toX = jsEvent.clientX;
            toY = jsEvent.clientY;
            move(jsEvent);
        }
    }

    // The window gets pointerdown after the event that is touched has started its action
    function handlePointerDown(jsEvent) {
        if (state.interaction.selectedId !== undefined && !(complexAction() && !selecting() && event.id === state.interaction.selectedId)) {
            // Something else is touched
            state.interaction.selectedId = undefined;
        }
    }

    function handlePointerUp(jsEvent) {
        if (selected && options.unselectAuto && !(options.unselectCancel && jsEvent.target.closest(options.unselectCancel))) {
            unselect(jsEvent);
        }
        if (action && jsEvent.isPrimary) {
            if (interacting) {
                finish(jsEvent);
            } else {
                if (clicking() || selecting()) {
                    // Perform date click
                    if (isFunction(options.dateClick) && !noDateClick) {
                        toX = jsEvent.clientX;
                        toY = jsEvent.clientY;
                        let dayEl = getElementWithPayload(toX, toY);
                        if (dayEl) {
                            let {allDay, date, resource} = getPayload(dayEl)(toX, toY);
                            options.dateClick({
                                allDay,
                                date: toLocalDate(date),
                                dateStr: toISOString(date),
                                dayEl,
                                jsEvent,
                                view: toViewWithLocalDates(state.view),
                                resource
                            });
                        }
                    }
                }
            }
            reset();
        }

        noDateClick = false;
    }

    function handlePointerCancel(jsEvent) {
        if (action && jsEvent.isPrimary) {
            if (interacting) {
                // Cancel the action as if the position is refused
                refused = true;
                finish(jsEvent);
            }
            reset();
        }
    }

    function finish(jsEvent) {
        if (selecting()) {
            if (refused) {
                // Cancel selection
                destroyIEvent();
            } else {
                selected = true;
                if (isFunction(options.select)) {
                    let info = createSelectCallbackInfo(iEvent, jsEvent);
                    options.select(info);
                }
            }
        } else {
            event.display = display;

            let callback = resizing() ? options.eventResizeStop : options.eventDragStop;
            if (isFunction(callback)) {
                callback({
                    event: toEventWithLocalDates(event),
                    jsEvent,
                    view: toViewWithLocalDates(state.view)
                });
            }

            let oldEvent = cloneEvent(event);
            // Leave the event in place if the position is refused
            updateEvent(event, refused ? oldEvent : iEvent);

            destroyIEvent();

            callback = resizing() ? options.eventResize : options.eventDrop;
            if (!refused && isFunction(callback)) {
                let eventRef = event;
                let info = createCallbackInfo(event, oldEvent, jsEvent);
                callback(assign(info, {
                    revert() {
                        updateEvent(eventRef, oldEvent);
                    }
                }));
            }
        }
    }

    function reset() {
        interacting = refused = immediate = false;
        action = fromX = fromY = toX = toY = event = display = date = newDate = resource = newResource = delta =
            extraDuration = allDay = minResize = selectStep = margin = gridEl = viewport = snapDuration = undefined;
        state.iClass = undefined;

        if (timer) {
            clearTimeout(timer);
            timer = undefined;
        }
    }

    function findDayEl() {
        // Limit coordinates to viewport
        return getElementWithPayload(
            limit(toX, viewport.left, viewport.right),
            limit(toY, viewport.top, viewport.bottom)
        );
    }

    function findPayload(dayEl) {
        if (dayEl) {
            let payload = getPayload(dayEl)(toX, toY);
            if (payload.disabled) {
                if (!options.validRange.end || payload.date < options.validRange.end) {
                    return findPayload(dayEl.nextElementSibling);
                }
                if (!options.validRange.start || payload.date > options.validRange.start) {
                    return findPayload(dayEl.previousElementSibling);
                }
            } else {
                if (
                    (selecting() || resizing()) &&
                    payload.resource && !iEvent.resourceIds.includes(payload.resource.id) && !state.features.includes('timeline')
                ) {
                    if (toX > fromX) {
                        return findPayload(dayEl.previousElementSibling);
                    } else {
                        return findPayload(dayEl.nextElementSibling);
                    }
                }
                return payload;
            }
        }
        return null;
    }

    function createIEvent(jsEvent, callback) {
        if (isFunction(callback)) {
            callback({
                event: toEventWithLocalDates(event),
                jsEvent,
                view: toViewWithLocalDates(state.view)
            });
        }
        display = event.display;
        event.display = 'preview';
        iEvent = cloneEvent(event);
        if (margin !== undefined) {
            iEvent._margin = margin;
        }
        if (extraDuration) {
            addDuration(iEvent.end, extraDuration);
        }
        event.display = 'ghost';
        state.events.length = state.events.length;
    }

    function destroyIEvent() {
        iEvent = undefined;
        state.iEvents.delete('action');
    }

    function updateEvent(target, source) {
        copyEventData(target, source);
        // The dates were moved by wall time, so the offset of the new time can differ, like after a DST change
        for (let date of [target.start, target.end]) {
            setOffset(date, resolveOffset(date, state.offset));
        }
        state.events.length = state.events.length;
    }

    function updateIEvent(source) {
        iEvent = copyEventData(iEvent, source);
        state.iEvents.set('action', iEvent);
    }

    function createSelectCallbackInfo(event, jsEvent) {
        let {start, end} = toEventWithLocalDates(event);
        return {
            start,
            end,
            startStr: toISOString(event.start),
            endStr: toISOString(event.end),
            allDay,
            view: toViewWithLocalDates(state.view),
            resource,
            jsEvent
        };
    }

    function createCallbackInfo(event, oldEvent, jsEvent) {
        let info;
        if (resizing()) {
            info = resizingStart()
                ? {startDelta: delta, endDelta: createDuration(0)}
                : {startDelta: createDuration(0), endDelta: delta};
        } else {
            info = {
                delta,
                oldResource: resource !== newResource ? resource : undefined,
                newResource: resource !== newResource ? newResource : undefined
            };
        }
        assign(info, {
            event: toEventWithLocalDates(event),
            oldEvent: toEventWithLocalDates(oldEvent),
            view: toViewWithLocalDates(state.view),
            jsEvent
        });

        return info;
    }

    function dragging() {
        return action === ACTION_DRAG;
    }

    function resizing() {
        return action === ACTION_RESIZE_END || resizingStart();
    }

    function resizingStart() {
        return action === ACTION_RESIZE_START;
    }

    function clicking() {
        return action === ACTION_CLICK;
    }

    function selecting() {
        return action === ACTION_SELECT;
    }

    function complexAction() {
        return action && action < ACTION_CLICK;
    }

    function validJsEvent(jsEvent) {
        return jsEvent.isPrimary && (jsEvent.pointerType !== 'mouse' || jsEvent.buttons & 1);
    }

    function unselect(jsEvent) {
        if (selected) {
            selected = false;
            destroyIEvent();
            if (isFunction(options.unselect)) {
                options.unselect({
                    jsEvent,
                    view: toViewWithLocalDates(state.view)
                });
            }
        }
    }

    // Clear selection when view changes
    renderEffect(() => {
        state.view;
        untrack(() => unselect());
    });

    function noClick() {
        noDateClick = true;
    }

    function handleTouchStart(jsEvent) {
        if (complexAction()) {
            let target = jsEvent.target;
            let stops = [];
            let stop = () => runAll(stops);
            stops.push(listen(target, 'touchmove', createPreventDefaultHandler(() => interacting)));
            stops.push(listen(target, 'touchend', stop));
            stops.push(listen(target, 'touchcancel', stop));
        }
    }

    function createPreventDefaultHandler(condition) {
        return jsEvent => {
            if (condition()) {
                jsEvent.preventDefault();
            }
        };
    }

    onCleanup(listen(window, 'touchmove', noop, {passive: false}));
    let handlers = {
        pointerdown: handlePointerDown,
        pointermove: handlePointerMove,
        pointerup: handlePointerUp,
        pointercancel: handlePointerCancel,
        scroll: handleScroll,
        selectstart: createPreventDefaultHandler(complexAction),
        contextmenu: createPreventDefaultHandler(() => timer),
        touchstart: handleTouchStart
    };
    for (let type in handlers) {
        onCleanup(listen(window, type, handlers[type], {passive: type === 'touchstart'}));
    }

    return {draggable, drag, resize, select, noAction, handleScroll, unselect, noClick};
}
