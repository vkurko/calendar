import {test, expect, openPage, drag, center} from './fixtures.js';

// Dragging, resizing and selecting in every kind of grid: time slots, all-day cells, resources and timeline rows.
// Callbacks are logged in full, so that the dates, deltas and resources they receive are pinned down

async function createCalendar(page, plugins, options, flags = {}) {
    await openPage(page);
    await page.evaluate(([plugins, options, flags]) => {
        window.calls = [];
        let seconds = duration => duration && duration.days * 86400 + duration.seconds;
        let log = name => info => {
            let event = info.event;
            let call = {name, start: fmt(event?.start ?? info.start), end: fmt(event?.end ?? info.end)};
            let add = (key, value) => {
                if (value !== undefined) {
                    call[key] = value;
                }
            };
            add('allDay', event?.allDay ?? info.allDay);
            add('resourceIds', event?.resourceIds.join());
            add('oldStart', info.oldEvent && fmt(info.oldEvent.start));
            add('oldEnd', info.oldEvent && fmt(info.oldEvent.end));
            add('delta', seconds(info.delta));
            add('startDelta', seconds(info.startDelta));
            add('endDelta', seconds(info.endDelta));
            add('oldResource', info.oldResource?.id);
            add('newResource', info.newResource?.id);
            add('resource', info.resource?.id);
            calls.push(call);
            if (flags.revert && info.revert) {
                info.revert();
            }
        };
        let refuse = info => fmt(info.event?.start ?? info.start) < flags.refuseBefore
            || fmt(info.event?.end ?? info.end) > flags.refuseAfter ? false : undefined;
        window.ec = EventCalendar.createCalendar(
            document.getElementById('ec'),
            [...plugins.map(plugin => EventCalendar[plugin]), EventCalendar.Interaction],
            {
                date: '2026-11-03',
                editable: true,
                selectable: true,
                eventResizableFromStart: true,
                scrollTime: '08:00:00',
                resources: [{id: 'a', title: 'A'}, {id: 'b', title: 'B'}],
                eventDragStart: log('eventDragStart'),
                eventDragStop: log('eventDragStop'),
                eventDrop: log('eventDrop'),
                eventResizeStart: log('eventResizeStart'),
                eventResizeStop: log('eventResizeStop'),
                eventResize: log('eventResize'),
                select: log('select'),
                dateClick: info => calls.push({name: 'dateClick', date: fmt(info.date), allDay: info.allDay, resource: info.resource?.id}),
                dragConstraint: flags.refuseAfter ? refuse : undefined,
                resizeConstraint: flags.refuseAfter ? refuse : undefined,
                selectConstraint: flags.refuseAfter ? refuse : undefined,
                ...options
            }
        );
    }, [plugins, options, flags]);
    await expect(page.locator('.ec-day').first()).toBeVisible();
}

function getCalls(page) {
    return page.evaluate(() => calls);
}

function getEvent(page, id = '1') {
    return page.evaluate(id => {
        let event = ec.getEventById(id);
        return {start: fmt(event.start), end: fmt(event.end), resourceIds: event.resourceIds.join()};
    }, id);
}

function eventBox(page, title = 'Event') {
    return page.locator('.ec-event', {hasText: title}).boundingBox();
}

async function resizer(page, start = false, title = 'Event') {
    let event = page.locator('.ec-event', {hasText: title});
    return center(await event.locator(start ? '.ec-resizer.ec-start' : '.ec-resizer:not(.ec-start)').boundingBox());
}

// The box of the body cell of the given weekday, the first one when there are several
function dayBox(page, day, nth = 0) {
    return page.locator(`.ec-body .ec-day.ec-${day}`).nth(nth).boundingBox();
}

const TIMED = {id: '1', start: '2026-11-03T10:00:00', end: '2026-11-03T12:00:00', title: 'Event'};
const ALL_DAY = {id: '1', start: '2026-11-03', end: '2026-11-04', allDay: true, title: 'Event'};

test.describe('timeGrid', () => {
    // Slots are 30 minutes and 24px high by default
    const HOUR = 48;
    const options = {view: 'timeGridWeek', events: [TIMED]};

    test('drag reports the callbacks in order with the delta', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options);
        let from = center(await eventBox(page));
        let tue = await dayBox(page, 'tue'), thu = await dayBox(page, 'thu');
        await drag(page, from, {x: from.x + thu.x - tue.x, y: from.y - HOUR / 2});

        expect(await getCalls(page)).toEqual([
            {name: 'eventDragStart', start: '2026-11-03T10:00', end: '2026-11-03T12:00', allDay: false, resourceIds: ''},
            {name: 'eventDragStop', start: '2026-11-03T10:00', end: '2026-11-03T12:00', allDay: false, resourceIds: ''},
            {
                name: 'eventDrop', start: '2026-11-05T09:30', end: '2026-11-05T11:30', allDay: false, resourceIds: '',
                oldStart: '2026-11-03T10:00', oldEnd: '2026-11-03T12:00', delta: 2 * 86400 - 1800
            }
        ]);
    });

    test('revert puts the event back', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options, {revert: true});
        let from = center(await eventBox(page));
        await drag(page, from, {x: from.x, y: from.y + HOUR});

        expect((await getCalls(page)).at(-1)).toMatchObject({name: 'eventDrop', start: '2026-11-03T11:00'});
        expect(await getEvent(page)).toMatchObject({start: '2026-11-03T10:00', end: '2026-11-03T12:00'});
    });

    test('resize of the end reports the deltas', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options);
        let from = await resizer(page);
        await drag(page, from, {x: from.x, y: from.y + HOUR * 1.5});

        expect(await getCalls(page)).toEqual([
            {name: 'eventResizeStart', start: '2026-11-03T10:00', end: '2026-11-03T12:00', allDay: false, resourceIds: ''},
            {name: 'eventResizeStop', start: '2026-11-03T10:00', end: '2026-11-03T12:00', allDay: false, resourceIds: ''},
            {
                name: 'eventResize', start: '2026-11-03T10:00', end: '2026-11-03T13:30', allDay: false, resourceIds: '',
                oldStart: '2026-11-03T10:00', oldEnd: '2026-11-03T12:00', startDelta: 0, endDelta: 5400
            }
        ]);
    });

    test('resize of the end stops one slot after the start', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options);
        let from = await resizer(page);
        await drag(page, from, {x: from.x, y: from.y - HOUR * 4});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T10:00', end: '2026-11-03T10:30', startDelta: 0, endDelta: -5400
        });
    });

    test('resize of the start stops one slot before the end', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options);
        let from = await resizer(page, true);
        await drag(page, from, {x: from.x, y: from.y + HOUR * 4});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T11:30', end: '2026-11-03T12:00', startDelta: 5400, endDelta: 0
        });
    });

    test('resize of the end to another day', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options);
        let from = await resizer(page);
        let tue = await dayBox(page, 'tue'), wed = await dayBox(page, 'wed');
        await drag(page, from, {x: from.x + wed.x - tue.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T10:00', end: '2026-11-04T12:00', endDelta: 86400
        });
    });

    test('resize of a zero duration event', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], {
            view: 'timeGridWeek',
            events: [{id: '1', start: '2026-11-03T10:00:00', end: '2026-11-03T10:00:00', title: 'Event'}]
        });
        let from = await resizer(page);
        await drag(page, from, {x: from.x, y: from.y + HOUR});

        // The event is rendered one slot long, and that slot is added to its end
        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T10:00', end: '2026-11-03T11:30', startDelta: 0, endDelta: 3600
        });
    });

    test('resize with snapDuration', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], {...options, snapDuration: '00:15:00'});
        let from = await resizer(page);
        await drag(page, from, {x: from.x, y: from.y + HOUR / 4});

        expect((await getCalls(page)).at(-1)).toMatchObject({name: 'eventResize', end: '2026-11-03T12:15', endDelta: 900});
    });

    test('resize refused by resizeConstraint stays at the last allowed end', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options, {refuseBefore: '2026-11-01', refuseAfter: '2026-11-03T13:00'});
        let from = await resizer(page);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x, from.y + HOUR * 3, {steps: 12});
        await expect(page.locator('.ec')).toHaveClass(/ec-not-allowed/);
        await page.mouse.up();

        expect((await getCalls(page)).map(call => call.name)).toEqual(['eventResizeStart', 'eventResizeStop']);
        expect(await getEvent(page)).toMatchObject({end: '2026-11-03T12:00'});
    });

    test('select upwards', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options);
        let event = await eventBox(page);
        let mon = await dayBox(page, 'mon');
        let x = mon.x + mon.width / 2;
        // From the 11:00 slot up to the 9:30 slot, the event starts at 10:00
        await drag(page, {x, y: event.y + HOUR + 6}, {x, y: event.y - HOUR / 2 + 6});

        expect(await getCalls(page)).toEqual([
            {name: 'select', start: '2026-11-02T09:30', end: '2026-11-02T11:30', allDay: false}
        ]);
    });

    test('select refused by selectConstraint stays at the last allowed range', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options, {refuseBefore: '2026-11-01', refuseAfter: '2026-11-02T11:00'});
        let event = await eventBox(page);
        let mon = await dayBox(page, 'mon');
        let x = mon.x + mon.width / 2;
        await page.mouse.move(x, event.y + 6);
        await page.mouse.down();
        await page.mouse.move(x, event.y + HOUR / 2 + 6, {steps: 4});
        await page.mouse.move(x, event.y + HOUR * 2 + 6, {steps: 8});
        await page.mouse.up();

        expect(await getCalls(page)).toEqual([]);
        await expect(page.locator('.ec-preview')).toHaveCount(0);
    });

    test('click on a slot reports dateClick', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], options);
        let event = await eventBox(page);
        let mon = await dayBox(page, 'mon');
        await page.mouse.click(mon.x + mon.width / 2, event.y + 6);

        expect(await getCalls(page)).toEqual([{name: 'dateClick', date: '2026-11-02T10:00', allDay: false}]);
    });

    test('drag near the edge scrolls the view', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], {...options, height: '400px'});
        let main = page.locator('.ec-main');
        let before = await main.evaluate(el => el.scrollTop);
        let box = await main.boundingBox();
        let from = center(await eventBox(page));
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x, box.y + box.height - 5, {steps: 10});
        await expect.poll(() => main.evaluate(el => el.scrollTop)).toBeGreaterThan(before + 100);
        await page.mouse.up();

        // The event is dropped at the slot scrolled to
        expect((await getEvent(page)).start > '2026-11-03T14:00').toBe(true);
    });

    test('drag in the all-day slot', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], {view: 'timeGridWeek', events: [ALL_DAY]});
        let from = center(await eventBox(page));
        let tue = await dayBox(page, 'tue'), fri = await dayBox(page, 'fri');
        await drag(page, from, {x: from.x + fri.x - tue.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toEqual({
            name: 'eventDrop', start: '2026-11-06T00:00', end: '2026-11-07T00:00', allDay: true, resourceIds: '',
            oldStart: '2026-11-03T00:00', oldEnd: '2026-11-04T00:00', delta: 3 * 86400
        });
    });

    test('an all-day event is not dropped into time slots', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], {view: 'timeGridWeek', events: [ALL_DAY]});
        let from = center(await eventBox(page));
        let wed = await dayBox(page, 'wed');
        await drag(page, from, {x: wed.x + wed.width / 2, y: wed.y + 200});

        expect(await getEvent(page)).toMatchObject({start: '2026-11-04T00:00', end: '2026-11-05T00:00'});
    });

    test('resize in the all-day slot', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], {view: 'timeGridWeek', events: [ALL_DAY]});
        let from = await resizer(page);
        let tue = await dayBox(page, 'tue'), thu = await dayBox(page, 'thu');
        await drag(page, from, {x: from.x + thu.x - tue.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T00:00', end: '2026-11-06T00:00', startDelta: 0, endDelta: 2 * 86400
        });
    });

    test('select in the all-day slot', async ({page}) => {
        await createCalendar(page, ['TimeGrid'], {view: 'timeGridWeek', events: []});
        let wed = center(await page.locator('.ec-all-day .ec-day.ec-wed').boundingBox());
        let fri = center(await page.locator('.ec-all-day .ec-day.ec-fri').boundingBox());
        await drag(page, fri, wed);

        expect(await getCalls(page)).toEqual([
            {name: 'select', start: '2026-11-04T00:00', end: '2026-11-07T00:00', allDay: true}
        ]);
    });
});

test.describe('dayGrid', () => {
    const options = {view: 'dayGridMonth', events: [ALL_DAY]};

    async function cellStep(page) {
        let tue = await dayBox(page, 'tue'), wed = await dayBox(page, 'wed'), nextTue = await dayBox(page, 'tue', 1);
        return {x: wed.x - tue.x, y: nextTue.y - tue.y};
    }

    test('drag to another week', async ({page}) => {
        await createCalendar(page, ['DayGrid'], options);
        let from = center(await eventBox(page));
        let step = await cellStep(page);
        await drag(page, from, {x: from.x + 2 * step.x, y: from.y + step.y});

        expect((await getCalls(page)).at(-1)).toEqual({
            name: 'eventDrop', start: '2026-11-12T00:00', end: '2026-11-13T00:00', allDay: true, resourceIds: '',
            oldStart: '2026-11-03T00:00', oldEnd: '2026-11-04T00:00', delta: 9 * 86400
        });
    });

    test('drag keeps the time of a timed event', async ({page}) => {
        await createCalendar(page, ['DayGrid'], {view: 'dayGridMonth', events: [TIMED]});
        let from = center(await eventBox(page));
        let step = await cellStep(page);
        await drag(page, from, {x: from.x - step.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventDrop', start: '2026-11-02T10:00', end: '2026-11-02T12:00', delta: -86400
        });
    });

    test('resize of the end', async ({page}) => {
        await createCalendar(page, ['DayGrid'], options);
        let from = await resizer(page);
        let step = await cellStep(page);
        await drag(page, from, {x: from.x + 2 * step.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T00:00', end: '2026-11-06T00:00', startDelta: 0, endDelta: 2 * 86400
        });
    });

    test('resize of the start', async ({page}) => {
        await createCalendar(page, ['DayGrid'], options);
        let from = await resizer(page, true);
        let step = await cellStep(page);
        await drag(page, from, {x: from.x - step.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-02T00:00', end: '2026-11-04T00:00', startDelta: -86400, endDelta: 0
        });
    });

    test('resize of the end of a timed event keeps its time', async ({page}) => {
        await createCalendar(page, ['DayGrid'], {view: 'dayGridMonth', events: [TIMED]});
        let from = await resizer(page);
        let step = await cellStep(page);
        await drag(page, from, {x: from.x + step.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T10:00', end: '2026-11-04T12:00', endDelta: 86400
        });
    });

    test('resize of the end stops at the start day', async ({page}) => {
        await createCalendar(page, ['DayGrid'], {
            view: 'dayGridMonth',
            events: [{id: '1', start: '2026-11-03', end: '2026-11-06', allDay: true, title: 'Event'}]
        });
        let from = await resizer(page);
        let step = await cellStep(page);
        await drag(page, from, {x: from.x - 4 * step.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T00:00', end: '2026-11-04T00:00'
        });
    });

    test('select days', async ({page}) => {
        await createCalendar(page, ['DayGrid'], {view: 'dayGridMonth', events: []});
        let tue = center(await dayBox(page, 'tue')), thu = center(await dayBox(page, 'thu'));
        await drag(page, tue, thu);

        expect(await getCalls(page)).toEqual([
            {name: 'select', start: '2026-11-03T00:00', end: '2026-11-06T00:00', allDay: true}
        ]);
    });

    test('drag from the popup', async ({page}) => {
        await createCalendar(page, ['DayGrid'], {
            view: 'dayGridMonth',
            dayMaxEvents: true,
            height: '400px',
            events: [
                {id: '0', start: '2026-11-03', end: '2026-11-04', allDay: true, title: 'First'},
                {id: '1', start: '2026-11-02', end: '2026-11-04', allDay: true, title: 'Event'},
                {id: '2', start: '2026-11-03', end: '2026-11-04', allDay: true, title: 'Third'}
            ]
        });
        await page.locator('.ec-day-foot a').first().click();
        let from = center(await page.locator('.ec-popup .ec-event', {hasText: 'Event'}).boundingBox());
        let step = await cellStep(page);
        await drag(page, from, {x: from.x + 2 * step.x, y: from.y + 10});

        // The event is dragged by the day of the popup, not by its start
        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventDrop', start: '2026-11-04T00:00', end: '2026-11-06T00:00', delta: 2 * 86400
        });
    });
});

test('the start resizer of an event with no time is not covered by its title', async ({page}) => {
    for (let [plugin, view] of [['DayGrid', 'dayGridMonth'], ['TimeGrid', 'timeGridWeek'], ['ResourceTimeline', 'resourceTimelineMonth']]) {
        await createCalendar(page, [plugin], {view, events: [{...ALL_DAY, resourceIds: ['a']}]});
        let box = await page.locator('.ec-event .ec-resizer.ec-start').boundingBox();
        let covered = await page.evaluate(({x, y, width, height}) => {
            let y0 = y + height / 2;
            return [1, width / 2, width - 1].map(dx => document.elementFromPoint(x + dx, y0).className);
        }, box);
        expect(covered, view).toEqual(Array(3).fill('ec-resizer ec-start'));
    }
});

test.describe('resourceTimeGrid', () => {
    const HOUR = 48;
    const options = {view: 'resourceTimeGridDay', events: [{...TIMED, resourceIds: ['a']}]};

    test('drag to another resource', async ({page}) => {
        await createCalendar(page, ['ResourceTimeGrid'], options);
        let from = center(await eventBox(page));
        let a = await dayBox(page, 'tue'), b = await dayBox(page, 'tue', 1);
        await drag(page, from, {x: from.x + b.x - a.x, y: from.y + HOUR});

        expect((await getCalls(page)).at(-1)).toEqual({
            name: 'eventDrop', start: '2026-11-03T11:00', end: '2026-11-03T13:00', allDay: false, resourceIds: 'b',
            oldStart: '2026-11-03T10:00', oldEnd: '2026-11-03T12:00', delta: 3600, oldResource: 'a', newResource: 'b'
        });
    });

    test('drag within the resource reports no resources', async ({page}) => {
        await createCalendar(page, ['ResourceTimeGrid'], options);
        let from = center(await eventBox(page));
        await drag(page, from, {x: from.x, y: from.y + HOUR});

        expect((await getCalls(page)).at(-1)).toEqual({
            name: 'eventDrop', start: '2026-11-03T11:00', end: '2026-11-03T13:00', allDay: false, resourceIds: 'a',
            oldStart: '2026-11-03T10:00', oldEnd: '2026-11-03T12:00', delta: 3600
        });
    });

    test('drag of an event with two resources replaces the one it is dragged from', async ({page}) => {
        await createCalendar(page, ['ResourceTimeGrid'], {
            view: 'resourceTimeGridDay',
            resources: [{id: 'a', title: 'A'}, {id: 'b', title: 'B'}, {id: 'c', title: 'C'}],
            events: [{...TIMED, resourceIds: ['a', 'b']}]
        });
        let from = center(await page.locator('.ec-event').first().boundingBox());
        let a = await dayBox(page, 'tue'), c = await dayBox(page, 'tue', 2);
        await drag(page, from, {x: from.x + c.x - a.x, y: from.y});

        expect(await getEvent(page)).toMatchObject({resourceIds: 'b,c'});
    });

    test('resize stays in the column of the resource', async ({page}) => {
        await createCalendar(page, ['ResourceTimeGrid'], options);
        let from = await resizer(page);
        let a = await dayBox(page, 'tue'), b = await dayBox(page, 'tue', 1);
        await drag(page, from, {x: from.x + b.x - a.x, y: from.y + HOUR});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', end: '2026-11-03T13:00', resourceIds: 'a', endDelta: 3600
        });
    });

    test('select stays in the column of the resource', async ({page}) => {
        await createCalendar(page, ['ResourceTimeGrid'], options);
        let event = await eventBox(page);
        let a = await dayBox(page, 'tue'), b = await dayBox(page, 'tue', 1);
        let x = b.x + b.width / 2;
        await drag(page, {x, y: event.y + 6}, {x: x - (b.x - a.x), y: event.y + HOUR + 6});

        expect(await getCalls(page)).toEqual([
            {name: 'select', start: '2026-11-03T10:00', end: '2026-11-03T11:30', allDay: false, resource: 'b'}
        ]);
    });
});

test.describe('resourceTimeline', () => {
    // Slots are 30 minutes and 32px wide by default
    const HOUR = 64;
    const options = {view: 'resourceTimelineDay', events: [{...TIMED, resourceIds: ['a']}]};

    async function rowStep(page) {
        let rows = page.locator('.ec-events .ec-row');
        return (await rows.nth(1).boundingBox()).y - (await rows.nth(0).boundingBox()).y;
    }

    test('drag to another resource and time', async ({page}) => {
        await createCalendar(page, ['ResourceTimeline'], options);
        let from = center(await eventBox(page));
        await drag(page, from, {x: from.x + HOUR, y: from.y + await rowStep(page)});

        expect((await getCalls(page)).at(-1)).toEqual({
            name: 'eventDrop', start: '2026-11-03T11:00', end: '2026-11-03T13:00', allDay: false, resourceIds: 'b',
            oldStart: '2026-11-03T10:00', oldEnd: '2026-11-03T12:00', delta: 3600, oldResource: 'a', newResource: 'b'
        });
    });

    test('resize of the end', async ({page}) => {
        await createCalendar(page, ['ResourceTimeline'], options);
        let from = await resizer(page);
        await drag(page, from, {x: from.x + HOUR, y: from.y + await rowStep(page)});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T10:00', end: '2026-11-03T13:00', resourceIds: 'a', endDelta: 3600
        });
    });

    test('resize of the start', async ({page}) => {
        await createCalendar(page, ['ResourceTimeline'], options);
        let from = await resizer(page, true);
        await drag(page, from, {x: from.x - HOUR / 2, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T09:30', end: '2026-11-03T12:00', startDelta: -1800, endDelta: 0
        });
    });

    test('select in a row', async ({page}) => {
        await createCalendar(page, ['ResourceTimeline'], options);
        let event = await eventBox(page);
        let y = event.y + event.height / 2 + await rowStep(page);
        await drag(page, {x: event.x + 8, y}, {x: event.x + 8 + HOUR, y});

        expect(await getCalls(page)).toEqual([
            {name: 'select', start: '2026-11-03T10:00', end: '2026-11-03T11:30', allDay: false, resource: 'b'}
        ]);
    });

    test('drag in a month view keeps the time', async ({page}) => {
        await createCalendar(page, ['ResourceTimeline'], {...options, view: 'resourceTimelineMonth'});
        let from = center(await eventBox(page));
        let tue = await dayBox(page, 'tue'), wed = await dayBox(page, 'wed');
        await drag(page, from, {x: from.x + 2 * (wed.x - tue.x), y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventDrop', start: '2026-11-05T10:00', end: '2026-11-05T12:00', delta: 2 * 86400
        });
    });

    test('resize of the end in a month view', async ({page}) => {
        await createCalendar(page, ['ResourceTimeline'], {...options, view: 'resourceTimelineMonth'});
        let from = await resizer(page);
        let tue = await dayBox(page, 'tue'), wed = await dayBox(page, 'wed');
        await drag(page, from, {x: from.x + wed.x - tue.x, y: from.y});

        expect((await getCalls(page)).at(-1)).toMatchObject({
            name: 'eventResize', start: '2026-11-03T10:00', end: '2026-11-04T12:00', endDelta: 86400
        });
    });
});
