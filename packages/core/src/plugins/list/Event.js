import {tags} from 'lowrender';
import {BaseEvent} from '#components';

let {div} = tags;

export function Event({state, chunk}) {
    return BaseEvent({
        state,
        chunk,
        // The color is shown in the tag
        styles: () => ({}),
        onpointerdown: jsEvent => state.interaction.action?.noAction?.(jsEvent),
        body: (defaultBody, bgColor) => [
            div({class: () => state.options.theme.eventTag, style: () => ({'background-color': bgColor.value})}),
            defaultBody
        ]
    });
}
