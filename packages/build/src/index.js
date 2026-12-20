import {createCalendar, DayGrid, Interaction, List, ResourceTimeGrid, ResourceTimeline, TimeGrid, Timeline} from '@event-calendar/core';

export function create(target, options) {
    return createCalendar(target, [
        DayGrid,
        Interaction,
        List,
        ResourceTimeGrid,
        ResourceTimeline,
        TimeGrid,
        Timeline
    ], options);
}

export {destroyCalendar as destroy} from '@event-calendar/core';
