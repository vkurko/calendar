import {computed} from 'lowrender';
import {assign, intl} from '#lib';
import {part, slotState} from '../time-grid/state.js';
import {daySlots, dayTimeLimits, eventChunks, extraHeads, grid, iEventChunks, monthView} from './derived.js';

/**
 * Timeline + ResourceTimeline
 * createGrid: the derived of the grid, which is an array of rows of days
 */
export function timelineState(state, viewState = slotState(state), createGrid = grid) {
    let chunks = computed(eventChunks(state, viewState));
    return assign(viewState, {
        dayTimeLimits: computed(dayTimeLimits(state)),  // flexible time limits per day
        daySlots: computed(daySlots(state, viewState)),
        extraHeads: computed(extraHeads(state, viewState)),
        intlMonthHeader: computed(intl(state, 'monthHeaderFormat')),
        monthView: computed(monthView(state)),
        chunks: part(chunks, 'chunks'),
        bgChunks: part(chunks, 'bgChunks'),
        units: part(chunks, 'units'),
        iChunks: computed(iEventChunks(state, viewState)),
        grid: computed(createGrid(state, viewState))
    });
}
