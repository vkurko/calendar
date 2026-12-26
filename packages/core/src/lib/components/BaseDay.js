import {computed, tags} from 'lowrender';
import {contentFrom, createContent, datesEqual, identity, setPayload, toLocalDate} from '#lib';
import {attach, read} from './lib.js';

let {div} = tags;

/**
 * date, resource, disabled, highlight: signals; allDay, noIeb, noBeb: values or functions
 * classes: classNames => classNames, can read signals
 * content: dayCell => elements, instead of the dayCellContent option rendered into the day
 */
export function BaseDay({
    state, viewState, date, allDay = false, resource, disabled, highlight, noIeb, noBeb, role = 'cell',
    classes = identity, dateFromPoint, resourceFromPoint, content, defaultContent
}) {
    let {options} = state;
    let isToday = computed(() => datesEqual(date.value, state.today));
    let dayCell = computed(() => createContent(
        options.dayCellContent,
        () => ({allDay: read(allDay), date: toLocalDate(date.value), isToday: isToday.value, resource: resource?.value}),
        defaultContent
    ));

    let el = div({
        class: () => {
            let {theme} = options;
            return classes([
                theme.day,
                theme.weekdays?.[date.value.getUTCDay()],
                isToday.value && theme.today,
                highlight?.value && theme.highlight,
                disabled?.value && theme.disabled,
                read(noIeb) && theme.noIeb,
                read(noBeb) && theme.noBeb
            ]);
        },
        role,
        onpointerdown(jsEvent) {
            if (!disabled?.value) {
                // timeGrid has snap, others don't
                state.interaction.action?.select(jsEvent, viewState?.snap);
            }
        }
    }, content?.(dayCell));
    if (!content) {
        attach(el, () => contentFrom(dayCell.value.content));
    }
    setPayload(el, (x, y) => ({
        allDay: read(allDay),
        date: dateFromPoint ? dateFromPoint(x, y) : date.value,
        resource: resourceFromPoint ? resourceFromPoint(x, y) : resource?.value,
        dayEl: el,
        disabled: disabled?.value
    }));

    return el;
}
