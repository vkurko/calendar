import {effect, onCleanup, tags} from 'lowrender';
import {isFunction} from '#lib';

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
