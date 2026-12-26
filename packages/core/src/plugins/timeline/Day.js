import {when} from 'lowrender';
import {addDuration, cloneDate, floor, isRtl, rect, toTime} from '#lib';
import {BaseDay, prop} from '#components';
import {SlotLines} from '../time-grid/SlotLines.js';

export function Day({state, viewState, day, resourceFromPoint, noIeb}) {
    let date = prop(day, 'dayStart');
    let el = BaseDay({
        state,
        viewState,
        date,
        allDay: () => viewState.monthView,
        disabled: prop(day, 'disabled'),
        highlight: prop(day, 'highlight'),
        noIeb,
        resourceFromPoint,
        dateFromPoint(x) {
            if (viewState.monthView) {
                return date.value;
            }
            let dayRect = rect(el);
            let scaleX = dayRect.width / el.offsetWidth;
            let {snap} = viewState;
            return addDuration(
                cloneDate(day.value.start),
                snap.duration,
                floor((isRtl() ? dayRect.right - x : x - dayRect.left) / (state.options.slotWidth * snap.ratio * scaleX))
            );
        },
        content: () => when(() => !viewState.monthView, () => SlotLines({
            state, viewState, slots: () => viewState.daySlots[toTime(date.value)]
        }))
    });

    return el;
}
