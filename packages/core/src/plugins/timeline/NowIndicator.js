import {computed, tags, when} from 'lowrender';
import {datesEqual, intersectionObserver, isRtl, length, toSeconds} from '#lib';
import {attach} from '#components';

let {div} = tags;

export function NowIndicator({state, viewState}) {
    let {options} = state;
    let day = computed(() => viewState.grid[0].find(day => datesEqual(day.dayStart, state.today)));
    let left = computed(() => {
        let {now} = state;
        let {start, end} = day.value ?? {};
        return !start || now < start || now > end
            ? null
            : (now - start) / 1000 / toSeconds(options.slotDuration) * options.slotWidth;
    });

    return when(() => left.value !== null, () => attach(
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
