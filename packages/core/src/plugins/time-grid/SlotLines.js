import {swap, tags} from 'lowrender';

let {div} = tags;

/** A group of slots per slot label with a solid line, dotted lines between the slots inside the group */
export function SlotLines({state, viewState, slots}) {
    return div({class: () => state.options.theme.lines, 'aria-hidden': 'true'},
        swap(() => ({slots: slots(), periodicity: viewState.slotLabelPeriodicity}), ({slots, periodicity}) =>
            slots.map(slot => div(
                {style: {'--ec-slot-label-periodicity': slot[2]}},
                Array.from({length: (slot[2] ?? periodicity) - 1}, () => div())
            ))
        )
    );
}
