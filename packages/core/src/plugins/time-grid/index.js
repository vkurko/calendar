import {createTimeGridOptions, createSlotOptions, createSlotParsers, createTimeGridViews} from './options.js';
import View from './View.svelte';

export default {
    createOptions(options) {
        createSlotOptions(options);
        createTimeGridOptions(options);
        // Common options
        options.view = 'timeGridWeek';
        createTimeGridViews(options, 'timeGrid', View);
        options.views.timeGridDay.titleFormat = {year: 'numeric', month: 'long', day: 'numeric'};
    },

    createParsers(parsers) {
        createSlotParsers(parsers);
    }
}
