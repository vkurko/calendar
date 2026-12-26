import {addDuration, cloneDate, floor, rect} from '#lib';
import {BaseDay, prop} from '#components';

export function Day({state, viewState, day, allDay, noIeb, noBeb}) {
    let el = BaseDay({
        state,
        viewState,
        date: prop(day, 'dayStart'),
        allDay,
        resource: prop(day, 'resource'),
        disabled: prop(day, 'disabled'),
        highlight: prop(day, 'highlight'),
        noIeb,
        noBeb,
        dateFromPoint: allDay ? undefined : (x, y) => {
            let dayRect = rect(el);
            let scaleY = dayRect.height / el.offsetHeight;
            let {snap} = viewState;
            return addDuration(
                cloneDate(day.value.start),
                snap.duration,
                floor((y - dayRect.top) / (state.options.slotHeight * snap.ratio * scaleY))
            );
        }
    });

    return el;
}
