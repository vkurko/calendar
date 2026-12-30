import {computed, tags, when} from 'lowrender';
import {findNowDay, intersectionObserver, isRtl, length, toSeconds} from '#lib';
import {attach} from '#components';

let {div} = tags;

export function NowIndicator({state, viewState}) {
    let {options} = state;
    let day = computed(() => findNowDay(viewState.grid[0], state.now, state.today));
    let left = computed(
        () => (state.now - day.value.start) / 1000 / toSeconds(options.slotDuration) * options.slotWidth
    );

    return when(() => !!day.value, () => attach(
        div({
            class: () => options.theme.nowIndicator,
            style: () => ({
                'grid-column': day.value.gridColumn + 1,
                'grid-row': `2 / span ${length(viewState.grid)}`,
                'inset-inline-start': `${left.value}px`
            })
        }),
        () => {
            let margin = `${viewState.sidebarWidth + 1}px`;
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
