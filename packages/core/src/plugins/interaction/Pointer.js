import {onCleanup} from 'lowrender';
import {addDuration, cloneDate, getElementWithPayload, getPayload, listen} from '#lib';

/** The preview of the slot under the mouse pointer */
export function createPointer(state) {
    let {iEvents, options} = state;
    let x = 0, y = 0;

    function move() {
        let dayEl = getElementWithPayload(x, y);
        if (dayEl && !iEvents.has('action')) {
            let {allDay, date, resource, disabled} = getPayload(dayEl)(x, y);
            if (!disabled) {
                iEvents.set('pointer', {
                    id: '{pointer}',
                    title: '',
                    display: 'pointer',
                    extendedProps: {},
                    backgroundColor: 'transparent',
                    classNames: [],
                    styles: [],
                    allDay,
                    start: date,
                    end: addDuration(cloneDate(date), options.slotDuration),
                    resourceIds: resource ? [resource.id] : []
                });
                return;
            }
        }
        iEvents.delete('pointer');
    }

    onCleanup(listen(window, 'pointermove', jsEvent => {
        if (jsEvent.isPrimary && jsEvent.pointerType === 'mouse') {
            x = jsEvent.clientX;
            y = jsEvent.clientY;
            move();
        }
    }));
    onCleanup(listen(window, 'scroll', move));
    onCleanup(() => iEvents.delete('pointer'));

    return {handleScroll: move};
}
