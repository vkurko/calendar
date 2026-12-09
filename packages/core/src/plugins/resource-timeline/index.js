import {assign} from '#lib';
import {isHidden} from './lib.js';
import {createTimelineOptions, createTimelineViews} from '../timeline/options.js';
import {createSlotParsers} from '../time-grid/options.js';
import {createResourceOptions} from '../resource-time-grid/options.js';
import View from './View.svelte';

export default {
	createOptions(options) {
		createTimelineOptions(options);
		createResourceOptions(options);
		assign(options, {
			resourceExpand: undefined,  // ec option
			resourcesInitiallyExpanded: true,
			// Common options
			view: 'resourceTimelineWeek'
		});
		assign(options.buttonText, {
			expand: 'Expand',
			collapse: 'Collapse'
		});
		assign(options.icons, {
			collapse: {html: '&minus;'},
			expand: {html: '&plus;'}
		});
		assign(options.theme, {
			expander: 'ec-expander',
			rowHead: 'ec-row-head'
		});
		createTimelineViews(options, 'resourceTimeline', initViewComponent, 'ec-resource ');
	},

    createParsers(parsers) {
        createSlotParsers(parsers);
    }
}

function initViewComponent(mainState) {
	mainState.extensions.viewResources = resources => {
		let {resourcesInitiallyExpanded} = mainState.options;
		return resources.filter(resource => !isHidden(resource, resourcesInitiallyExpanded));
	};
	return View;
}
