import {computed, tags, when} from 'lowrender';
import {datesEqual, intersectionObserver, isRtl, toSeconds} from '#lib';
import {attach} from '#components';

let {div} = tags;

/** days, span: functions */
export function NowIndicator({state, viewState, days, span = () => 1}) {
    let {options} = state;
    let day = computed(() => days().find(day => datesEqual(day.dayStart, state.today)));
    let top = computed(() => {
        let {now} = state;
        let {start, end} = day.value ?? {};
        return !start || now < start || now > end
            ? null
            : (now - start) / 1000 / toSeconds(options.slotDuration) * options.slotHeight;
    });

    return when(() => top.value !== null, () => attach(
        div({
            class: () => options.theme.nowIndicator,
            style: () => ({
                'grid-column': `${day.value.gridColumn + 1} / span ${span()}`,
                'inset-block-start': `${top.value}px`
            })
        }),
        () => {
            let margin = `${viewState.sidebarWidth + 5.5}px`;
            return intersectionObserver(
                (el, entry) => el.classList.toggle(options.theme.hidden, !entry.isIntersecting),
                {
                    root: state.mainEl,
                    rootMargin: isRtl() ? `0px -${margin} 0px 0px` : `0px 0px 0px -${margin}`,
                    threshold: 0.0
                }
            );
        }
    ));
}
