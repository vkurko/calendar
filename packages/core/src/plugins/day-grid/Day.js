import {computed, tags, when} from 'lowrender';
import {
    contentFrom, createContent, createWeekNumberContent, getWeekNumber, getWeekNumberDay, keyEnter, length,
    stopPropagation, toISOString, toTime
} from '#lib';
import {attach, BaseDay, prop} from '#components';

let {a, div, span, time} = tags;

export function Day({state, viewState, day, noIeb, noBeb}) {
    let {options} = state;
    let date = prop(day, 'dayStart');
    let datetime = () => toISOString(date.value, 10);

    // Week numbers
    let showWeekNumber = computed(() =>
        options.weekNumbers && date.value.getUTCDay() === getWeekNumberDay(options.firstDay, options.hiddenDays)
    );
    let weekNumber = computed(() => createWeekNumberContent(
        getWeekNumber(date.value, options.firstDay), date.value, options.weekNumberContent
    ));

    // More link
    let hiddenChunks = computed(() => viewState.hiddenChunks.get(toTime(date.value)));
    let moreLink = computed(() => {
        let num = length(hiddenChunks.value);
        let text = '+' + num + ' more';
        return createContent(options.moreLinkContent, () => ({num, text}), text);
    });
    let showMore = () => viewState.popupDay = day.value;

    return BaseDay({
        state,
        viewState,
        date,
        allDay: true,
        disabled: prop(day, 'disabled'),
        highlight: prop(day, 'highlight'),
        noIeb,
        noBeb,
        classes: classNames => [
            ...classNames, date.value.getUTCMonth() !== options.date.getUTCMonth() && options.theme.otherMonth
        ],
        defaultContent: () => viewState.intlDayCell.format(date.value),
        content: dayCell => [
            div({class: () => options.theme.dayHead},
                attach(time({datetime}), () => contentFrom(dayCell.value.content)),
                when(() => showWeekNumber.value, () => attach(
                    span({class: () => options.theme.weekNumber}), () => contentFrom(weekNumber.value.content)
                ))
            ),
            div({class: () => options.theme.dayFoot},
                when(() => hiddenChunks.value, () => attach(
                    a({
                        role: 'button',
                        tabindex: 0,
                        'aria-haspopup': 'dialog',
                        onclick: stopPropagation(showMore),
                        onkeydown: keyEnter(showMore),
                        onpointerdown: stopPropagation()
                    }),
                    () => contentFrom(moreLink.value.content)
                ))
            )
        ]
    });
}
