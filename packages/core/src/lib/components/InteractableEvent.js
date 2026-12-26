import {untrack} from 'lowrender';
import {bgEvent, helperEvent} from '#lib';
import {BaseEvent} from './BaseEvent.js';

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
