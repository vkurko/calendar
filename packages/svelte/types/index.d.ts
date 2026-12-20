/// <reference lib="es6" />
/// <reference lib="dom" />
import type { Component, Snippet } from "svelte";
import type { Calendar } from "@event-calendar/core";

export * from "@event-calendar/core";

/** The snippets render the content of the options with the same names, inside the same elements */
export interface EventCalendarSnippets {
    allDayContent?: Snippet<[Calendar.AllDayContentArg]>;
    dayCellContent?: Snippet<[Calendar.DayCellContentArg]>;
    eventContent?: Snippet<[Calendar.EventContentInfo]>;
    moreLinkContent?: Snippet<[Calendar.MoreLinkInfo]>;
    noEventsContent?: Snippet<[]>;
    resourceLabelContent?: Snippet<[Calendar.ResourceLabelInfo]>;
    weekNumberContent?: Snippet<[Calendar.WeekNumberContentArg]>;
    /** A toolbar item, named after the item in the `headerToolbar` option with the first letter capitalized */
    [key: `customButton${Capitalize<string>}`]: Snippet<[]> | undefined;
}

export type EventCalendarProps =
    & Omit<Calendar.Options, keyof EventCalendarSnippets>
    & EventCalendarSnippets
    & {
        plugins: Calendar.Plugin[];
        /** The options as an object, the options passed as separate props take precedence */
        options?: Calendar.Options;
        /** Set on the element that wraps the calendar */
        class?: string;
        style?: string;
        id?: string;
        [key: `data-${string}`]: any;
        [key: `aria-${string}`]: any;
    };

/** The calendar. Its methods are available through `bind:this`. */
export const EventCalendar: Component<EventCalendarProps, Calendar>;
