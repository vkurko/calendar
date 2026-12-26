import {computed, each, signal, tags, when} from 'lowrender';
import {contentFrom, getPayload, isFunction, toViewWithLocalDates} from '#lib';
import {attach} from '#components';
import {isExpanded} from './lib.js';

let {button, span} = tags;

export function Expander({state, resource}) {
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
