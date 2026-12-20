import './styles/index.css';
import {mount, swap, tags} from 'lowrender';
import {
    cloneDate, createDate, createEvents, getElementWithPayload, getPayload, isDate, keys, nextDate, prevDate,
    setMidnight, todayIn, toEventWithLocalDates, toLocalDate, toViewWithLocalDates
} from '#lib';
import {createState} from './storage/state.js';
import {Toolbar} from './Toolbar.js';

export {default as List} from './plugins/list/index.js';
export {default as TimeGrid} from './plugins/time-grid/index.js';
export {default as Interaction} from './plugins/interaction/index.js';
export {default as DayGrid} from './plugins/day-grid/index.js';
export {default as Timeline} from './plugins/timeline/index.js';
export {default as ResourceTimeGrid} from './plugins/resource-time-grid/index.js';
export {default as ResourceTimeline} from './plugins/resource-timeline/index.js';

let unmount = new WeakMap();

export function createCalendar(target, plugins, options) {
    let state;
    let remove = mount(target, () => {
        state = createState(plugins, options);
        return Calendar({state});
    });
    let calendar = createMethods(state);
    unmount.set(calendar, remove);
    return calendar;
}

export function destroyCalendar(calendar) {
    unmount.get(calendar)?.();
    unmount.delete(calendar);
}

function Calendar({state}) {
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

function createMethods(state) {
    let {options} = state;
    let parse = event => createEvents([event], state.offset)[0];
    let find = id => state.events.findIndex(event => event.id === String(id));

    function move(fn) {
        let {date, dateIncrement, duration, hiddenDays} = options;
        state.setOption('date', fn(cloneDate(date), dateIncrement ?? duration, hiddenDays));
    }

    return {
        setOption(name, value) {
            if (name === 'date' && value === undefined) {
                // Today in the time zone of the calendar, which the parser of the option does not know
                state.setOption(name, todayIn(state.offset));
            } else {
                state.setOption(name, value, false);
            }
            return this;
        },
        setOptions(options) {
            for (let name of keys(options)) {
                this.setOption(name, options[name]);
            }
            return this;
        },
        getOption(name) {
            let value = options[name];
            return isDate(value) ? toLocalDate(value) : value;
        },
        refetchResources() {
            state.fetchedRange.resources = {};
            return this;
        },
        refetchEvents() {
            state.fetchedRange.events = {};
            return this;
        },
        getEvents: () => state.events.map(toEventWithLocalDates),
        getEventById(id) {
            let event = state.events[find(id)];
            return event ? toEventWithLocalDates(event) : null;
        },
        addEvent(event) {
            event = parse(event);
            if (!event) {
                return null;
            }
            state.events.push(event);
            return toEventWithLocalDates(event);
        },
        updateEvent(event) {
            let index = find(event.id);
            event = index >= 0 && parse(event);
            if (!event) {
                return null;
            }
            state.events[index] = event;
            return toEventWithLocalDates(event);
        },
        removeEventById(id) {
            let index = find(id);
            if (index >= 0) {
                state.events.splice(index, 1);
            }
            return this;
        },
        getView: () => toViewWithLocalDates(state.view),
        unselect() {
            state.interaction.action?.unselect();
            return this;
        },
        dateFromPoint(x, y) {
            let dayEl = getElementWithPayload(x, y);
            if (dayEl) {
                let info = getPayload(dayEl)(x, y);
                info.date = toLocalDate(info.date);
                return info;
            }
            return null;
        },
        gotoDate(date) {
            date = date === undefined ? todayIn(state.offset) : setMidnight(createDate(date));
            state.setOption('date', cloneDate(date));
            state.scrollDate = date;
            return this;
        },
        next() {
            move(nextDate);
            return this;
        },
        prev() {
            move(prevDate);
            return this;
        }
    };
}
