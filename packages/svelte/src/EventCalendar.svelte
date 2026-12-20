<script>
    // The snippets given to the component render the content of the calendar:
    // eventContent, dayCellContent and the others, and customButton<Name> for the toolbar items
    import {getAllContexts, mount, onDestroy, unmount, untrack} from 'svelte';
    import {createCalendar, destroyCalendar} from '@event-calendar/core';
    import Content from './Content.svelte';

    // Options whose content is rendered by the snippets with the same names
    const CONTENT = (
        'allDayContent dayCellContent eventContent moreLinkContent noEventsContent resourceLabelContent weekNumberContent'
    ).split(' ');

    let {plugins = [], options = {}, class: className, style, id, ...rest} = $props();

    let el;
    let calendar;
    let context = getAllContexts();
    let stable = {};
    let current = {};

    /**
     * The content option for a snippet: the calendar gives the element, the snippet is rendered into it.
     * The function stays the same while the snippet is given, a new snippet is rendered in place by Svelte
     */
    function content(name) {
        return stable[name] ??= arg => el => {
            // The element can still hold the content rendered by the calendar
            el.textContent = '';
            let component = mount(Content, {
                target: el,
                props: {
                    get snippet() {
                        return rest[name];
                    },
                    arg
                },
                context
            });
            return () => unmount(component);
        };
    }

    /** Data and ARIA attributes are passed to the element, everything else is the options of the calendar */
    function attributes() {
        let result = {};
        for (let name in rest) {
            if (name.includes('-')) {
                result[name] = rest[name];
            }
        }
        return result;
    }

    function toOptions() {
        // The options passed as separate props take precedence
        let result = {...options};
        let buttons = {};
        for (let name in rest) {
            let [, button] = name.match(/^customButton(.+)/) ?? [];
            if (button) {
                if (rest[name]) {
                    buttons[button[0].toLowerCase() + button.slice(1)] = content(name);
                }
            } else if (CONTENT.includes(name)) {
                if (rest[name]) {
                    result[name] = content(name);
                }
            } else if (!name.includes('-')) {
                result[name] = rest[name];
            }
        }
        if (Object.keys(buttons).length) {
            let {customButtons} = result;
            let add = customButtons => {
                customButtons = {...customButtons};
                for (let name in buttons) {
                    customButtons[name] = {...customButtons[name], content: buttons[name]};
                }
                return customButtons;
            };
            result.customButtons = typeof customButtons === 'function' ? def => add(customButtons(def)) : add(customButtons);
        }
        return result;
    }

    $effect.pre(() => {
        // Depends on each option and on the set of snippets
        let next = toOptions();
        untrack(() => {
            if (calendar) {
                for (let name in {...current, ...next}) {
                    if (next[name] !== current[name] && !(name === 'customButtons' && same(next[name], current[name]))) {
                        calendar.setOption(name, next[name]);
                    }
                }
            }
            current = next;
        });
    });

    $effect(() => {
        calendar = createCalendar(el, plugins, untrack(() => current));
    });

    onDestroy(() => calendar && destroyCalendar(calendar));

    /** Whether the toolbar items are the same, they are created again each time because of the snippets */
    function same(a, b) {
        if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) {
            return false;
        }
        let names = Object.keys(a);
        return names.length === Object.keys(b).length && names.every(name => {
            let keys = Object.keys(a[name]);
            return b[name] && keys.length === Object.keys(b[name]).length && keys.every(key => a[name][key] === b[name][key]);
        });
    }

    export function setOption(name, value) {
        calendar.setOption(name, value);
        return this;
    }
    export function setOptions(options) {
        calendar.setOptions(options);
        return this;
    }
    export function refetchEvents() {
        calendar.refetchEvents();
        return this;
    }
    export function refetchResources() {
        calendar.refetchResources();
        return this;
    }
    export function removeEventById(id) {
        calendar.removeEventById(id);
        return this;
    }
    export function unselect() {
        calendar.unselect();
        return this;
    }
    export function gotoDate(date) {
        calendar.gotoDate(date);
        return this;
    }
    export function next() {
        calendar.next();
        return this;
    }
    export function prev() {
        calendar.prev();
        return this;
    }
    export const getOption = name => calendar.getOption(name);
    export const getEvents = () => calendar.getEvents();
    export const getEventById = id => calendar.getEventById(id);
    export const addEvent = event => calendar.addEvent(event);
    export const updateEvent = event => calendar.updateEvent(event);
    export const getView = () => calendar.getView();
    export const dateFromPoint = (x, y) => calendar.dateFromPoint(x, y);
</script>

<div bind:this={el} class={className} {style} {id} {...attributes()}></div>
