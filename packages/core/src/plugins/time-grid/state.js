import {computed, signal, store} from 'lowrender';
import {intl} from '#lib';
import {eventChunks, grid, iEventChunks, slotLabelPeriodicity, slots, slotTimeLimits, snap} from './derived.js';

/** A part of a computed object */
export function part(all, name) {
    return computed(() => all.value[name]);
}

/** TimeGrid + ResourceTimeGrid + Timeline + ResourceTimeline */
export function slotState(state, viewState = store({})) {
    return Object.assign(viewState, {
        intlSlotLabel: computed(intl(state, 'slotLabelFormat')),
        slotLabelPeriodicity: computed(slotLabelPeriodicity(state)),
        sidebarWidth: signal(0),
        snap: computed(snap(state))
    });
}

/**
 * TimeGrid + ResourceTimeGrid
 * createGrid: the derived of the grid, which is an array of groups of days
 */
export function timeGridState(state, viewState, createGrid = grid) {
    let chunks = computed(eventChunks(state, viewState));
    let iChunks = computed(iEventChunks(state, viewState));
    return Object.assign(viewState, {
        slotTimeLimits: computed(slotTimeLimits(state)),  // flexible limits
        slots: computed(slots(state, viewState)),
        grid: computed(createGrid(state, viewState)),
        chunks: part(chunks, 'chunks'),
        bgChunks: part(chunks, 'bgChunks'),
        allDayChunks: part(chunks, 'allDayChunks'),
        allDayBgChunks: part(chunks, 'allDayBgChunks'),
        iChunks: part(iChunks, 'iChunks'),
        allDayIChunks: part(iChunks, 'allDayIChunks')
    });
}
