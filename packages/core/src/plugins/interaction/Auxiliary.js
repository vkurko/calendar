import {effect, onCleanup, renderEffect, when} from 'lowrender';
import {handleScroll, setIClasses} from './effects.js';
import {createAction} from './Action.js';
import {createPointer} from './Pointer.js';

export function Auxiliary({state}) {
    let {interaction} = state;
    renderEffect(setIClasses(state));
    effect(handleScroll(state));
    interaction.action = createAction(state);

    return when(() => state.options.pointer, () => {
        interaction.pointer = createPointer(state);
        onCleanup(() => interaction.pointer = undefined);
    });
}
