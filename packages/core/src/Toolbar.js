import {computed, effect, renderEffect, signal, swap, tags, tick, untrack} from 'lowrender';
import {cloneDate, contentFrom, createContent, keys, nextDate, outsideRange, prevDate} from '#lib';

let {button, div, h2, i, nav} = tags;

export function Toolbar({state}) {
    let {options} = state;
    let sections = computed(() => {
        let sections = {};
        for (let key of ['start', 'center', 'end']) {
            sections[key] = options.headerToolbar[key]?.split(' ').filter(Boolean)
                .map(group => group.split(',').filter(Boolean)) ?? [];
        }
        return sections;
    });

    return nav({class: () => options.theme.toolbar},
        swap(() => sections.value, sections => keys(sections).map(key =>
            div({class: `ec-${key}`}, sections[key].map(buttons => buttons.length > 1
                ? div({class: () => options.theme.buttonGroup}, Buttons({state, buttons}))
                : Buttons({state, buttons})
            ))
        ))
    );
}

function Buttons({state, buttons}) {
    let {options} = state;
    let prevDisabled = signal(false);
    let nextDisabled = signal(false);
    let todayDisabled = signal(false);

    function test(fn) {
        let currentDate = options.date;
        fn();
        let result = state.viewDates.every(date => outsideRange(date, options.validRange));
        state.setOption('date', currentDate);
        return result;
    }

    function move(fn) {
        let {date, dateIncrement, duration, hiddenDays} = options;
        state.setOption('date', fn(cloneDate(date), dateIncrement ?? duration, hiddenDays));
    }

    let prev = () => move(prevDate);
    let next = () => move(nextDate);
    let setToday = () => state.setOption('date', cloneDate(state.today));

    let running = false;
    renderEffect(() => {
        // Dependencies
        state.viewDates;
        options.validRange;

        untrack(() => {
            let {validRange} = options;
            if (!running) {
                running = true;
                if (buttons.includes('prev')) {
                    prevDisabled.value = !!validRange.start && test(prev);
                }
                if (buttons.includes('next')) {
                    nextDisabled.value = !!validRange.end && test(next);
                }
                if (buttons.includes('today')) {
                    let {currentRange, today} = state;
                    todayDisabled.value = today >= currentRange.start && today < currentRange.end ||
                        !!(validRange.start || validRange.end) && test(setToday);
                }
                tick().then(() => running = false);
            }
        });
    });

    function ArrowButton(name, onclick, disabled) {
        let text = () => options.buttonText[name];
        return button(
            {class: () => `${options.theme.button} ec-${name}`, 'aria-label': text, title: text, onclick, disabled},
            i({class: () => `${options.theme.icon} ec-${name}`})
        );
    }

    function CustomContent(name) {
        let content = computed(() => createContent(options.customButtons[name]?.content));
        let el = div({class: `ec-${name}`});
        effect(() => contentFrom(content.value.content)(el));
        return el;
    }

    function CustomButton(name) {
        let custom = () => options.customButtons[name];
        let el = button({
            class: () => [options.theme.button, `ec-${name}`, custom().active && options.theme.active],
            onclick: jsEvent => custom().click?.(jsEvent)
        });
        effect(() => contentFrom(custom().text)(el));
        return el;
    }

    function ViewButton(name) {
        return button({
            class: () => [options.theme.button, `ec-${name}`, options.view === name && options.theme.active],
            onclick: () => state.setOption('view', name)
        }, () => options.buttonText[name]);
    }

    return buttons.map(name => {
        switch (name) {
            case 'title': {
                let el = h2({class: () => options.theme.title});
                effect(() => contentFrom(state.viewTitle)(el));
                return el;
            }
            case 'prev':
                return ArrowButton(name, prev, () => prevDisabled.value);
            case 'next':
                return ArrowButton(name, next, () => nextDisabled.value);
            case 'today':
                return button({
                    class: () => `${options.theme.button} ec-${name}`,
                    onclick: setToday,
                    disabled: () => todayDisabled.value
                }, () => options.buttonText[name]);
            default:
                return swap(
                    () => {
                        let custom = options.customButtons[name];
                        return custom?.content != null ? CustomContent : custom ? CustomButton : ViewButton;
                    },
                    Button => Button(name)
                );
        }
    });
}
