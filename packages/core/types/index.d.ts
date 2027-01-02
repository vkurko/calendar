/**
 * Type definitions for @event-calendar/core.
 *
 * Adapted from the DefinitelyTyped package @types/event-calendar__core, which is
 * distributed under the MIT license. Original type definitions were authored on
 * DefinitelyTyped by:
 *   - Michael Driscoll (https://github.com/syncsynchalt)
 *   - tmpie (https://github.com/tmpie)
 *   - Leo (https://github.com/heheleo)
 *
 * Source: https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/event-calendar__core
 * Copyright is respective of each contributor listed above.
 */
/// <reference lib="es6" />
/// <reference lib="dom" />
import type { Component, Snippet } from "svelte";

export function createCalendar(
    target: Element | Document | ShadowRoot,
    plugins?: Calendar.Plugin[],
    options?: Calendar.Options,
): Calendar;
export function destroyCalendar(calendar: Calendar): Promise<void>;

export const DayGrid: Calendar.Plugin;
export const Interaction: Calendar.Plugin;
export const List: Calendar.Plugin;
export const ResourceTimeGrid: Calendar.Plugin;
export const ResourceTimeline: Calendar.Plugin;
export const TimeGrid: Calendar.Plugin;
export const Timeline: Calendar.Plugin;

export const Calendar: Component<
    { plugins?: Calendar.Plugin[]; options?: Calendar.Options } & Calendar.Snippets
>;

export interface Calendar {
    getOption<K extends keyof Calendar.Options>(name: K): Calendar.Options[K];
    /** Sets the option, without a value the option is reset to its default */
    setOption<K extends keyof Calendar.Options>(name: K, value?: Calendar.Options[K]): Calendar;
    /** Sets several options at once, an option with the `undefined` value is reset to its default */
    setOptions(options: Calendar.Options): Calendar;
    addEvent(event: Calendar.Event | Calendar.EventInput): Calendar.Event | null;
    getEventById(id: number | string): Calendar.Event | null;
    getEvents(): Calendar.Event[];
    removeEventById(id: number | string): Calendar;
    updateEvent(event: Calendar.Event | Calendar.EventInput): Calendar.Event | null;
    refetchEvents(): Calendar;
    refetchResources(): Calendar;
    dateFromPoint(x: number, y: number): Calendar.DateClickInfo | null;
    getView(): Calendar.View;
    gotoDate(date?: Date | Calendar.isoDateString): Calendar;
    next(): Calendar;
    prev(): Calendar;
    unselect(): Calendar;
}

export namespace Calendar {
    type Plugin = object;

    type DomEvent = GlobalEventHandlersEventMap[keyof GlobalEventHandlersEventMap];

    interface ComponentProps extends Snippets {
        plugins: Plugin[];
        options: Options;
    }

    type Content = string | { html: string } | { domNodes: Node[] };

    /**
     * A function that renders the content into the given element by itself.
     * It can be returned by the functions that define content, and it can return a function to clean up
     * when the content is no longer needed.
     */
    type ContentFunction = (el: HTMLElement) => void | (() => void);

    /**
     * Svelte snippets that render the content of the corresponding options.
     * A snippet takes precedence over the option with the same name and is
     * rendered inside the same element the option content would be placed in.
     */
    interface Snippets {
        allDayContent?: Snippet<[AllDayContentArg]>;
        /** Renders a custom toolbar item, named after the item in the `headerToolbar` option with the first letter capitalized */
        [key: `customButton${Capitalize<string>}`]: Snippet<[]> | undefined;
        dayCellContent?: Snippet<[DayCellContentArg]>;
        eventContent?: Snippet<[EventContentInfo]>;
        moreLinkContent?: Snippet<[MoreLinkInfo]>;
        noEventsContent?: Snippet<[]>;
        resourceLabelContent?: Snippet<[ResourceLabelInfo]>;
        weekNumberContent?: Snippet<[WeekNumberContentArg]>;
    }

    type ButtonTextMapping = Record<string, string>;
    type Theme = Record<string, string | string[]>;

    interface CustomButton {
        text: Content;
        click: (e: MouseEvent) => void;
        active?: boolean;
    }

    /** An arbitrary widget placed in the toolbar instead of a button */
    interface CustomItem {
        content: Content | (() => Content | ContentFunction);
    }

    interface CustomButtons {
        [key: string]: CustomButton | CustomItem;
    }

    /** Options that apply only to a specific view */
    interface ViewOptions extends Omit<Options, 'views'> {
        /** The standard view to inherit options from, used when creating a custom view */
        type?: string;
    }

    interface Icons {
        [key: string]: Content;
    }

    interface View {
        type: string;
        title: string;
        currentStart: Date;
        currentEnd: Date;
        activeStart: Date;
        activeEnd: Date;
    }

    interface ResourceInput {
        id: number | string;
        title?: Content;
        eventBackgroundColor?: string;
        eventTextColor?: string;
        expanded?: boolean;
        extendedProps?: Record<string, unknown>;
        children?: ResourceInput[];
    }

    interface Resource {
        id: string;
        title: Content;
        eventBackgroundColor: string | undefined;
        eventTextColor: string | undefined;
        expanded: boolean | undefined;
        extendedProps: Record<string, unknown>;
    }

    type durationHMS = string;
    type durationInSeconds = number;
    type DurationInput = durationHMS | durationInSeconds | {
        year?: number;
        years?: number;
        month?: number;
        months?: number;
        week?: number;
        weeks?: number;
        day?: number;
        days?: number;
        hour?: number;
        hours?: number;
        minute?: number;
        minutes?: number;
        second?: number;
        seconds?: number;
    };

    interface Duration {
        years: number;
        months: number;
        days: number;
        seconds: number;
        inWeeks: boolean;
    }

    interface DateClickInfo {
        date: Date;
        dateStr: string;
        allDay: boolean;
        dayEl: HTMLElement;
        jsEvent: DomEvent;
        view: View;
        resource?: Resource;
    }

    interface DatesSetInfo {
        start: Date;
        end: Date;
        startStr: string;
        endStr: string;
        view: View;
    }

    interface AllDayContentArg {
        text: string;
    }

    interface DayCellContentArg {
        allDay: boolean;
        date: Date;
        isToday: boolean;
        /** Only in resource views */
        resource?: Resource;
    }

    interface WeekNumberContentArg {
        date: Date;
        week: number;
    }

    interface EventClassNamesInfo {
        event: Event;
        view: View;
    }

    interface EventClickInfo {
        el: HTMLElement;
        event: Event;
        jsEvent: DomEvent;
        view: View;
    }

    interface EventContentInfo {
        event: Event;
        timeText: string;
        view: View;
    }

    interface EventDidMountInfo {
        el: HTMLElement;
        event: Event;
        timeText: string;
        view: View;
    }

    interface ResourceDidMountInfo {
        el: HTMLElement;
        resource: Resource;
        date?: Date;
    }

    interface EventDragInfo {
        event: Event;
        jsEvent: DomEvent;
        view: View;
    }

    interface EventDropInfo {
        event: Event;
        oldEvent: Event;
        oldResource?: Resource;
        newResource?: Resource;
        delta: Duration;
        revert: () => void;
        jsEvent: DomEvent;
        view: View;
    }

    interface EventFilterInfo {
        event: Event;
        index: number;
        events: Event[];
        view: View;
    }

    interface EventResizeInfo {
        event: Event;
        oldEvent: Event;
        endDelta: Duration;
        revert: () => void;
        jsEvent: DomEvent;
        view: View;
    }

    interface EventDuringResizeInfo {
        event: Event;
        jsEvent: DomEvent;
        view: View;
    }

    interface MouseEnterInfo {
        el: HTMLElement;
        event: Event;
        jsEvent: DomEvent;
        view: View;
    }

    interface MoreLinkInfo {
        num: number;
        text: string;
    }

    interface NoEventsClickInfo {
        jsEvent: DomEvent;
        view: View;
    }

    interface UnselectInfo {
        jsEvent: DomEvent;
        view: View;
    }

    interface ResourceExpandInfo {
        resource: Resource;
        jsEvent: DomEvent;
        view: View;
    }

    interface ResourceLabelInfo {
        resource: Resource;
        date?: Date;
    }

    interface SelectInfo {
        start: Date;
        end: Date;
        startStr: string;
        endStr: string;
        allDay: boolean;
        jsEvent: DomEvent;
        view: View;
        resource: Resource;
    }

    interface EventInput {
        id?: number | string;
        allDay?: boolean;
        start: Date | isoDateTimeString;
        end: Date | isoDateTimeString;
        title?: Content;
        editable?: boolean;
        startEditable?: boolean;
        durationEditable?: boolean;
        resourceIds?: string | number | Array<string | number>;
        resourceId?: string | number | Array<string | number>;
        display?: "auto" | "background";
        layoutGroup?: string | number;
        backgroundColor?: string;
        textColor?: string;
        color?: string;
        classNames?: string | string[];
        className?: string | string[];
        styles?: string | string[];
        style?: string | string[];
        extendedProps?: Record<string, unknown>;
    }

    interface Event {
        id: number | string;
        start: Date;
        end: Date;
        resourceIds: Array<number | string>;
        allDay: boolean;
        title: Content;
        editable: boolean | undefined;
        startEditable: boolean | undefined;
        durationEditable: boolean | undefined;
        display: "auto" | "background" | "ghost" | "preview" | "pointer";
        layoutGroup: string | undefined;
        backgroundColor: string | undefined;
        textColor: string | undefined;
        classNames: string[];
        styles: string[];
        extendedProps: Record<string, unknown>;
    }

    interface FetchInfo {
        start: Date;
        end: Date;
        startStr: string;
        endStr: string;
        timeZone: string;
    }

    type EventSourceFunc = (
        info: FetchInfo,
        success: (events: Array<Event | EventInput>) => void,
        failure: (errorInfo: object) => void,
    ) => void;
    type EventSourceFuncPromise = (info: FetchInfo) => Promise<Array<Event | EventInput>>;
    type EventSource = {
        url: string;
        method?: string;
        extraParams?: object | (() => object);
    } | {
        events: EventSourceFunc | EventSourceFuncPromise;
    };

    type ResourceSourceFunc = (
        info: Partial<FetchInfo>,
        success: (resources: ResourceInput[]) => void,
        failure: (errorInfo: object) => void,
    ) => void;
    type ResourceSourceFuncPromise = (info: Partial<FetchInfo>) => Promise<ResourceInput[]>;
    type ResourceSource = {
        url: string;
        method?: string;
        extraParams?: object | (() => object);
    };

    type cssLength = string;
    type dayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;
    type isoDateString = string;
    type isoDateTimeString = string;

    interface Options {
        allDayContent?: Content | ((arg: AllDayContentArg) => Content | ContentFunction);
        allDaySlot?: boolean;
        buttonText?: ButtonTextMapping | ((text: ButtonTextMapping) => ButtonTextMapping);
        columnWidth?: cssLength;
        customButtons?: CustomButtons | ((customButtons: CustomButtons) => CustomButtons);
        customScrollbars?: boolean;
        date?: Date | string | undefined;
        dateClick?: (info: DateClickInfo) => void;
        dateIncrement?: DurationInput;
        datesAboveResources?: boolean;
        datesSet?: (info: DatesSetInfo) => void;
        dayCellContent?: Content | ((arg: DayCellContentArg) => Content | ContentFunction);
        dayCellFormat?: Intl.DateTimeFormatOptions | ((d: Date) => Content);
        dayHeaderAriaLabelFormat?: Intl.DateTimeFormatOptions | ((d: Date) => Content);
        dayHeaderFormat?: Intl.DateTimeFormatOptions | ((d: Date) => Content);
        dayMaxEvents?: boolean;
        dayPopoverFormat?: Intl.DateTimeFormatOptions | ((d: Date) => Content);
        displayEventEnd?: boolean;
        dragConstraint?: (info: EventDropInfo) => boolean;
        dragScroll?: boolean;
        duration?: DurationInput;
        editable?: boolean;
        events?: Array<Event | EventInput>;
        eventAllUpdated?: (info: { view: View }) => void;
        eventBackgroundColor?: string;
        eventClassNames?: string | string[] | ((info: EventClassNamesInfo) => string | string[]);
        eventClick?: (info: EventClickInfo) => void;
        eventColor?: string;
        eventContent?: Content | ((info: EventContentInfo) => Content | ContentFunction | undefined);
        eventDidMount?: (info: EventDidMountInfo) => void;
        eventDragMinDistance?: number;
        eventDragStart?: (info: EventDragInfo) => void;
        eventDragStop?: (info: EventDragInfo) => void;
        eventDrop?: (info: EventDropInfo) => void;
        eventDurationEditable?: boolean;
        eventFilter?: (info: EventFilterInfo) => boolean;
        eventGap?: number;
        eventLongPressDelay?: number;
        eventMouseEnter?: (info: MouseEnterInfo) => void;
        eventMouseLeave?: (info: MouseEnterInfo) => void;
        eventOrder?: (a: Event, b: Event) => number;
        eventOrderStrict?: boolean;
        eventResizableFromStart?: boolean;
        eventResize?: (info: EventResizeInfo) => void;
        eventResizeStart?: (info: EventDuringResizeInfo) => void;
        eventResizeStop?: (info: EventDuringResizeInfo) => void;
        eventSources?: EventSource[];
        eventStartEditable?: boolean;
        eventTimeFormat?: Intl.DateTimeFormatOptions | ((start: Date, end: Date | null) => Content);
        eventTextColor?: string;
        filterEventsWithResources?: boolean;
        filterResourcesWithEvents?: boolean;
        firstDay?: dayOfWeek;
        flexibleSlotTimeLimits?: boolean | { eventFilter: (e: Event) => boolean };
        headerToolbar?: {
            start: string;
            center: string;
            end: string;
        };
        height?: string;
        hiddenDays?: dayOfWeek[];
        highlightedDates?: Array<isoDateString | Date>;
        icons?: Icons | ((icons: Icons) => Icons);
        lazyFetching?: boolean;
        listDayFormat?: Intl.DateTimeFormatOptions | ((d: Date) => Content);
        listDaySideFormat?: Intl.DateTimeFormatOptions | ((d: Date) => Content);
        loading?: (isLoading: boolean) => void;
        locale?: string;
        longPressDelay?: number;
        monthHeaderFormat?: Intl.DateTimeFormatOptions | ((date: Date) => Content);
        moreLinkContent?: Content | ((info: MoreLinkInfo) => Content | ContentFunction);
        noEventsClick?: (info: NoEventsClickInfo) => void;
        noEventsContent?: Content | (() => Content | ContentFunction);
        nowIndicator?: boolean;
        pointer?: boolean;
        refetchResourcesOnNavigate?: boolean;
        resizeConstraint?: (info: EventResizeInfo) => boolean;
        resourceExpand?: (info: ResourceExpandInfo) => void;
        resources?: ResourceInput[] | ResourceSource | ResourceSourceFunc | ResourceSourceFuncPromise;
        resourcesInitiallyExpanded?: boolean;
        resourceLabelContent?: Content | ((info: ResourceLabelInfo) => Content | ContentFunction);
        resourceLabelDidMount?: (info: ResourceDidMountInfo) => void;
        select?: (info: SelectInfo) => void;
        selectable?: boolean;
        selectConstraint?: (info: SelectInfo) => boolean;
        selectBackgroundColor?: string;
        selectLongPressDelay?: number;
        selectMinDistance?: number;
        scrollTime?: DurationInput;
        slotDuration?: DurationInput;
        slotEventOverlap?: boolean;
        slotHeight?: number;
        slotLabelFormat?: Intl.DateTimeFormatOptions | ((time: Date) => Content);
        slotLabelInterval?: DurationInput;
        slotMaxTime?: DurationInput;
        slotMinTime?: DurationInput;
        slotWidth?: number;
        snapDuration?: DurationInput;
        theme?: Theme | ((theme: Theme) => Theme);
        timeZone?: string;
        titleFormat?: Intl.DateTimeFormatOptions | ((start: Date, end: Date) => Content);
        unselect?: (info: UnselectInfo) => void;
        unselectAuto?: boolean;
        unselectCancel?: string;
        validRange?: { start?: Date | isoDateString; end?: Date | isoDateString };
        view?: string;
        viewDidMount?: (info: { view: View }) => void;
        views?: Record<string, ViewOptions>;
        weekNumberContent?: Content | ((arg: WeekNumberContentArg) => Content | ContentFunction);
        weekNumbers?: boolean;
    }
}
