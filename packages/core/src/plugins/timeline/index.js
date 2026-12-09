import {createTimelineOptions, createTimelineViews} from './options.js';
import {createSlotParsers} from '../time-grid/options.js';
import View from './View.svelte';

export default {
    createOptions(options) {
        createTimelineOptions(options);
        // Common options
        options.view = 'timelineWeek';
        createTimelineViews(options, 'timeline', () => View);
    },

    createParsers(parsers) {
        createSlotParsers(parsers);
    }
}
