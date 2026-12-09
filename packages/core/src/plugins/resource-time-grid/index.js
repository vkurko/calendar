import {createTimeGridOptions, createSlotOptions, createSlotParsers, createTimeGridViews} from '../time-grid/options.js';
import {createResourceOptions} from './options.js';
import View from './View.svelte';

export default {
    createOptions(options) {
        createTimeGridOptions(options);
        createSlotOptions(options);
        createResourceOptions(options);
        options.datesAboveResources = false;
        // Common options
        options.view = 'resourceTimeGridWeek';
        createTimeGridViews(options, 'resourceTimeGrid', View, 'ec-resource ');
    },

    createParsers(parsers) {
        createSlotParsers(parsers);
    }
}
