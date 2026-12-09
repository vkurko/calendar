import {intl} from '#lib';
import {SlotState} from '../time-grid/state.svelte.js';
import {daySlots, dayTimeLimits, eventChunks, extraHeads, grid, iEventChunks, monthView} from './derived.js';

/**
 * Timeline + ResourceTimeline
 */
export class TimelineState extends SlotState() {
    constructor(mainState) {
        super(mainState);
        this.dayTimeLimits = $derived.by(dayTimeLimits(mainState));  // flexible time limits per day
        this.daySlots = $derived.by(daySlots(mainState, this));
        this.extraHeads = $derived.by(extraHeads(mainState, this));
        this.intlMonthHeader = $derived.by(intl(mainState, 'monthHeaderFormat'));
        this.monthView = $derived.by(monthView(mainState));
        let {chunks, bgChunks, units} = $derived.by(eventChunks(mainState, this));
        this.chunks = $derived(chunks);
        this.bgChunks = $derived(bgChunks);
        this.units = $derived(units);
        this.iChunks = $derived.by(iEventChunks(mainState, this));
    }
}

export default class ViewState extends TimelineState {
    constructor(mainState) {
        super(mainState);
        this.grid = $derived.by(grid(mainState, this));
    }
}
