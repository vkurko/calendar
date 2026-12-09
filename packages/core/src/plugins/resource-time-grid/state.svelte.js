import {SlotState, TimeGridState} from '../time-grid/state.svelte.js';
import {grid, viewResources} from './derived.js';

export default class ViewState extends TimeGridState(SlotState()) {
    constructor(mainState) {
        super(mainState);
        this.viewResources = $derived.by(viewResources(mainState));
        this.grid = $derived.by(grid(mainState, this));
    }
}
