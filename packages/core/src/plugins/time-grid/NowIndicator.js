import {computed, tags, when} from 'lowrender';
import {findNowDay, intersectionObserver, isRtl, toSeconds} from '#lib';
import {attach} from '#components';

let {div} = tags;

/** days, span: functions */
export function NowIndicator({state, viewState, days, span = () => 1}) {
    let {options} = state;
    let day = computed(() => findNowDay(days(), state.now, state.today));
    let top = computed(
        () => (state.now - day.value.start) / 1000 / toSeconds(options.slotDuration) * options.slotHeight
    );

    return when(() => !!day.value, () => attach(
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
