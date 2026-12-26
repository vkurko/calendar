import {computed, each, tags, when} from 'lowrender';
import {assign, uid} from '#lib';
import {slotState} from '../time-grid/state.js';
import {timelineState} from '../timeline/state.js';
import TimelineView from '../timeline/View.js';
import {viewResources} from '../resource-time-grid/derived.js';
import {Label} from '../resource-time-grid/Label.js';
import {grid, nestedResources} from './derived.js';
import {Expander} from './Expander.js';

let {div} = tags;

export default function View({state}) {
    let {options} = state;
    let viewState = assign(slotState(state), {
        viewResources: computed(viewResources(state)),
        nestedResources: computed(nestedResources(state))
    });
    timelineState(state, viewState, grid);

    return TimelineView({
        state,
        viewState,
        sidebar: () => each(() => viewState.viewResources, uid, resource => div(
            {class: () => options.theme.rowHead, role: 'rowheader'},
            when(() => viewState.nestedResources, () => Expander({state, resource})),
            Label({state, resource})
        ))
    });
}
