import {computed, effect, signal, tags, tick, untrack} from 'lowrender';
import {contentFrom, createContent, isFunction, toLocalDate} from '#lib';
import {attach} from '#components';

/** resource, date: signals; setLabel: gets the text of the label when there is no date */
export function Label({state, resource, date, setLabel}) {
    let {options} = state;
    let info = () => ({resource: resource.value, date: date ? toLocalDate(date.value) : undefined});
    let content = computed(() => createContent(options.resourceLabelContent, info, () => resource.value.title));
    let ariaLabel = signal();
    let el = attach(
        tags.span({'aria-label': () => ariaLabel.value}),
        () => contentFrom(content.value.content)
    );

    effect(() => {
        // Everything the rendered content depends on
        content.value;
        resource.value;
        date?.value;
        untrack(() => {
            // Accessing innerText after tick significantly improves performance
            if (date) {
                tick().then(() => ariaLabel.value = state.intlDayHeaderAL.format(date.value) + ', ' + el.innerText);
            } else if (setLabel) {
                ariaLabel.value = undefined;
                tick().then(() => setLabel(el.innerText));
            }
        });
    });
    effect(() => untrack(() => {
        if (isFunction(options.resourceLabelDidMount)) {
            options.resourceLabelDidMount({...info(), el});
        }
    }));

    return el;
}
