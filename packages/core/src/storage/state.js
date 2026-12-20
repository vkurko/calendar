import {computed, effect, onCleanup, renderEffect, signal, store, untrack} from 'lowrender';
import {cloneDate, identity, intl, intlRange, isArray, nowIn, setMidnight} from '#lib';
import {optionsState} from './options.js';
import {
    createLoadingInvoker, handleTimeZoneChange, loadEvents, loadResources, runDatesSet, runEventAllUpdated,
    runViewDidMount, setNowAndToday, switchView
} from './effects.js';
import {activeRange, currentRange, filteredEvents, offset, view, viewDates, viewTitle} from './derived.js';
import {mapProxy} from './proxy.js';

export function createState(plugins, userOptions) {
    let [options, setOption, setViewOptions] = untrack(() => optionsState(plugins, userOptions));
    // What never changes is inherited: a store watches only the properties of the object itself
    let state = store(Object.create({
        options,
        setOption,
        setViewOptions,
        auxComponents: [],
        iEvents: mapProxy(),
        fetchedRange: store({events: {}, resources: {}}),
        interaction: store({action: undefined, pointer: undefined, resizer: undefined, selectedId: undefined})
    }));

    Object.assign(state, {
        offset: computed(offset(state)),
        currentRange: computed(currentRange(state)),
        activeRange: computed(activeRange(state)),
        filteredEvents: computed(filteredEvents(state)),
        intlEventTime: computed(intlRange(state, 'eventTimeFormat', true)),
        intlDayHeader: computed(intl(state, 'dayHeaderFormat')),
        intlDayHeaderAL: computed(intl(state, 'dayHeaderAriaLabelFormat')),
        intlTitle: computed(intlRange(state, 'titleFormat')),
        viewDates: computed(viewDates(state)),
        viewTitle: computed(viewTitle(state)),
        view: computed(view(state)),
        viewComponent: signal(),
        extensions: signal({}),
        features: signal([]),
        scrollDate: signal(),
        mainEl: signal(),
        // Interaction
        iClasses: signal(identity),
        iClass: signal()
    });

    untrack(() => {
        let now = nowIn(state.offset);
        Object.assign(state, {
            events: signal(store(options.events)),
            resources: signal(store(isArray(options.resources) ? options.resources : [])),
            now: signal(now),
            today: signal(setMidnight(cloneDate(now)))
        });
    });

    for (let plugin of plugins) {
        plugin.initState?.(state);
    }

    let loading = createLoadingInvoker(state);
    renderEffect(switchView(state));
    renderEffect(handleTimeZoneChange(state));
    renderEffect(setNowAndToday(state));
    effect(loadEvents(state, loading));
    effect(loadResources(state, loading));
    effect(runDatesSet(state));
    effect(runEventAllUpdated(state));
    effect(runViewDidMount(state));

    return state;
}

/** Aborts when the current effect runs again or is removed */
export function getAbortSignal() {
    let controller = new AbortController();
    onCleanup(() => controller.abort());
    return controller.signal;
}
