import {untrack} from 'lowrender';
import {getPayload, length} from '#lib';
import {createDays} from '../timeline/lib.js';

export function grid(mainState, viewState) {
    return () => {
        // Dependencies
        let {viewDates, options: {highlightedDates, validRange}} = mainState;
        let {dayTimeLimits, viewResources} = viewState;

        let grid;

        untrack(() => {
            // A row per resource
            grid = viewResources.map((resource, i) => createDays(
                viewDates, i + 1, resource, validRange, highlightedDates, dayTimeLimits
            ));
        });

        return grid;
    };
}

export function nestedResources(mainState) {
    return () => {
        // Dependencies
        let {resources} = mainState;

        let nested;

        untrack(() => {
            nested = resources.some(resource => length(getPayload(resource).children));
        });

        return nested;
    };
}
