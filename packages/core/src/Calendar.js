import {swap, tags} from 'lowrender';
import {Toolbar} from './Toolbar.js';

export function Calendar({state}) {
    let {options} = state;
    // They prepare the state that the view reads
    let aux = state.auxComponents.map(Component => Component({state}));

    return tags.div(
        {
            class: () => [
                options.theme.calendar,
                options.theme.view,
                state.iClass && options.theme[state.iClass],
                options.customScrollbars && options.theme.customScrollbars
            ],
            style: () => ({height: options.height}),
            role: () => state.features.includes('list') ? 'list' : 'table'
        },
        Toolbar({state}),
        swap(() => state.viewComponent, View => View({state})),
        aux
    );
}
