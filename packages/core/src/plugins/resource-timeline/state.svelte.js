import {TimelineState} from '../timeline/state.svelte.js';
import {viewResources} from '../resource-time-grid/derived.js';
import {grid, nestedResources} from './derived.js';

export default class ViewState extends TimelineState {
    constructor(mainState) {
        super(mainState);
        this.viewResources = $derived.by(viewResources(mainState));
        this.nestedResources = $derived.by(nestedResources(mainState));
        this.grid = $derived.by(grid(mainState, this));
    }
}
