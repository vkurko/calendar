import {computed, each, signal, tags, when} from 'lowrender';
import {contentFrom, getPayload, isFunction, toViewWithLocalDates, uid} from '#lib';
import {attach} from '#components';
import {slotState} from '../time-grid/state.js';
import {timelineState} from '../timeline/state.js';
import TimelineView from '../timeline/View.js';
import {viewResources} from '../resource-time-grid/derived.js';
import {Label} from '../resource-time-grid/Label.js';
import {grid, nestedResources} from './derived.js';
import {isExpanded} from './lib.js';

let {button, div, span} = tags;

export default function View({state}) {
    let {options} = state;
    let viewState = Object.assign(slotState(state), {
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

function Expander({state, resource}) {
    let {options} = state;
    // The resource is changed in place
    let changed = signal(0);
    let expanded = computed(() => (changed.value, isExpanded(resource.value, options.resourcesInitiallyExpanded)));
    let name = () => expanded.value ? 'collapse' : 'expand';
    let title = () => options.buttonText[name()];
    let cls = () => options.theme.expander;

    return [
        each(() => Array(getPayload(resource.value).level), (item, index) => index, () => span({class: cls})),
        span({class: cls},
            when(() => getPayload(resource.value).children?.length, () => attach(
                button({
                    class: () => options.theme.button,
                    'aria-label': title,
                    title,
                    onclick(jsEvent) {
                        resource.value.expanded = !expanded.value;
                        changed.value++;
                        state.resources.length = state.resources.length;
                        if (isFunction(options.resourceExpand)) {
                            options.resourceExpand({
                                resource: resource.value, jsEvent, view: toViewWithLocalDates(state.view)
                            });
                        }
                    }
                }),
                () => contentFrom(options.icons[name()])
            ))
        )
    ];
}
