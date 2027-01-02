import {test, expect, openPage} from './fixtures.js';

const VIEWS = [
    ['dayGridMonth', 'DayGrid'],
    ['timeGridWeek', 'TimeGrid'],
    ['timeGridDay', 'TimeGrid'],
    ['listWeek', 'List'],
    ['resourceTimeGridWeek', 'ResourceTimeGrid'],
    ['resourceTimelineWeek', 'ResourceTimeline']
];

for (let [view, plugin] of VIEWS) {
    test(`${view} renders with default options`, async ({page}) => {
        await openPage(page);
        await page.evaluate(([view, plugin]) => {
            let {createCalendar} = EventCalendar;
            createCalendar(document.getElementById('ec'), [EventCalendar[plugin]], {
                view,
                resources: [{id: 1, title: 'Resource A'}],
                events: [{start: '2026-10-08T10:00:00', end: '2026-10-08T12:00:00', title: 'Event', resourceId: 1}]
            });
        }, [view, plugin]);

        await expect(page.locator('.ec-toolbar .ec-title')).not.toBeEmpty();
        await expect(page.locator('.ec-event')).toHaveCount(1);
    });
}

for (let [view, plugin] of [...VIEWS, ['resourceTimelineMonth', 'ResourceTimeline']]) {
    test(`${view} renders an event without end at the start of the day`, async ({page}) => {
        await openPage(page);
        await page.evaluate(([view, plugin]) => {
            let {createCalendar} = EventCalendar;
            createCalendar(document.getElementById('ec'), [EventCalendar[plugin]], {
                view,
                date: '2026-10-08',
                resources: [{id: 1, title: 'Resource A'}],
                events: [{start: '2026-10-08T00:00:00', title: 'Deadline', resourceId: 1}]
            });
        }, [view, plugin]);

        await expect(page.locator('.ec-event')).toHaveText(/Deadline/);
    });
}

for (let [view, plugin] of [['timeGridDay', 'TimeGrid'], ['resourceTimeGridDay', 'ResourceTimeGrid']]) {
    test(`${view} places events without end next to the events they start with`, async ({page}) => {
        await openPage(page);
        await page.evaluate(([view, plugin]) => {
            let {createCalendar} = EventCalendar;
            window.ec = createCalendar(document.getElementById('ec'), [EventCalendar[plugin]], {
                view,
                date: '2026-10-08',
                slotEventOverlap: false,
                resources: [{id: 1, title: 'Resource A'}],
                events: [
                    {start: '2026-10-08T10:00:00', title: 'Reminder 1', resourceId: 1},
                    {start: '2026-10-08T10:00:00', title: 'Reminder 2', resourceId: 1},
                    {start: '2026-10-08T10:00:00', end: '2026-10-08T11:00:00', title: 'Meeting', resourceId: 1},
                    {start: '2026-10-08T11:30:00', title: 'Reminder 3', resourceId: 1},
                    {start: '2026-10-08T12:00:00', end: '2026-10-08T13:00:00', title: 'Lunch', resourceId: 1}
                ]
            });
        }, [view, plugin]);

        let box = title => page.locator('.ec-event', {hasText: title}).boundingBox();
        let [first, second, meeting, third, lunch] = await Promise.all(
            ['Reminder 1', 'Reminder 2', 'Meeting', 'Reminder 3', 'Lunch'].map(box)
        );
        expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
        expect(meeting.x).toBeGreaterThanOrEqual(second.x + second.width);
        expect(third.x).toBe(lunch.x);

        // An event without end takes one slot, so with longer slots the last two events share the time
        await page.evaluate(() => ec.setOption('slotDuration', '01:00'));
        [third, lunch] = await Promise.all(['Reminder 3', 'Lunch'].map(box));
        expect(lunch.x).toBeGreaterThanOrEqual(third.x + third.width);
    });
}

test('flexibleSlotTimeLimits makes room for an event without end at midnight', async ({page}) => {
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, TimeGrid} = EventCalendar;
        createCalendar(document.getElementById('ec'), [TimeGrid], {
            view: 'timeGridDay',
            date: '2026-10-08',
            slotMinTime: '08:00',
            flexibleSlotTimeLimits: true,
            events: [{start: '2026-10-08T00:00:00', title: 'Deadline'}]
        });
    });

    await expect(page.locator('.ec-event')).toHaveText(/Deadline/);
});

for (let [view, firstDay, hiddenDays, weeks] of [
    ['dayGridMonth', 0, [0, 6], ['W40', 'W41', 'W42', 'W43', 'W44']],
    ['dayGridMonth', 1, [1], ['W40', 'W41', 'W42', 'W43', 'W44']],
    ['dayGridWeek', 0, [0, 6], ['W41']]
]) {
    test(`${view} shows week numbers when the first day of the week is hidden (firstDay ${firstDay}, hiddenDays ${hiddenDays})`, async ({page}) => {
        await openPage(page);
        await page.evaluate(([view, firstDay, hiddenDays]) => {
            let {createCalendar, DayGrid} = EventCalendar;
            createCalendar(document.getElementById('ec'), [DayGrid], {
                view,
                date: '2026-10-08',
                firstDay,
                hiddenDays,
                weekNumbers: true
            });
        }, [view, firstDay, hiddenDays]);

        await expect(page.locator('.ec-week-number')).toHaveText(weeks);
    });
}

test('dayGridMonth skips weeks whose only days in the month are hidden', async ({page}) => {
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, DayGrid} = EventCalendar;
        // November 2025 starts on Saturday and ends on Sunday
        window.ec = createCalendar(document.getElementById('ec'), [DayGrid], {
            view: 'dayGridMonth',
            date: '2025-11-01',
            firstDay: 0
        });
    });

    let days = page.locator('.ec-day time');
    await expect(days).toHaveCount(42);
    await page.evaluate(() => ec.setOption('hiddenDays', [0, 6]));
    await expect(days.first()).toHaveAttribute('datetime', '2025-11-03');
    await expect(days.last()).toHaveAttribute('datetime', '2025-11-28');
    await expect(days).toHaveCount(20);

    // A partial last day is still in the range
    await page.evaluate(() => ec.setOption('duration', {months: 1, minutes: 1}));
    await expect(days.first()).toHaveAttribute('datetime', '2025-11-03');
    await expect(page.locator('.ec-day time[datetime="2025-12-01"]')).toBeVisible();
});

for (let [view, date, firstDay, button, title] of [
    ['timeGridWeek', '2026-10-11', 1, 'next', /^Oct 12 – 18, 2026$/],
    ['timeGridWeek', '2026-10-11', 0, 'prev', /^Oct 4 – 10, 2026$/],
    ['dayGridMonth', '2026-09-01', 1, 'prev', /^August 2026$/],
    ['dayGridMonth', '2025-10-31', 1, 'next', /^November 2025$/]
]) {
    test(`${view} does not skip a period with hidden weekends (${button} from ${date}, firstDay ${firstDay})`, async ({page}) => {
        await openPage(page);
        await page.evaluate(([view, date, firstDay]) => {
            let {createCalendar, DayGrid, TimeGrid} = EventCalendar;
            createCalendar(document.getElementById('ec'), [DayGrid, TimeGrid], {
                view,
                date,
                firstDay,
                hiddenDays: [0, 6],
                locale: 'en-US'
            });
        }, [view, date, firstDay]);

        await page.locator(`.ec-button.ec-${button}`).click();

        await expect(page.locator('.ec-title')).toHaveText(title);
    });
}

test('renders with empty toolbar sections', async ({page}) => {
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, DayGrid} = EventCalendar;
        createCalendar(document.getElementById('ec'), [DayGrid], {
            headerToolbar: {start: '', center: '', end: ''}
        });
    });

    await expect(page.locator('.ec-day').first()).toBeVisible();
});

test('can be destroyed right after creation', async ({page}) => {
    // https://github.com/vkurko/calendar/issues/684
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, destroyCalendar, TimeGrid} = EventCalendar;
        destroyCalendar(createCalendar(document.getElementById('ec'), [TimeGrid], {view: 'timeGridWeek'}));
        return new Promise(resolve => setTimeout(resolve, 100));
    });

    await expect(page.locator('#ec')).toBeEmpty();
});

for (let [view, plugin] of [
    ['resourceTimelineWeek', 'ResourceTimeline'],
    ['timeGridWeek', 'TimeGrid'],
    ['resourceTimeGridWeek', 'ResourceTimeGrid']
]) {
    test(`${view} stacks events set right after resources`, async ({page}) => {
        // https://github.com/vkurko/calendar/issues/687
        await openPage(page);
        await page.evaluate(([view, plugin]) => {
            let {createCalendar} = EventCalendar;
            let resources = [{id: 1, title: 'Resource A'}];
            window.ec = createCalendar(document.getElementById('ec'), [EventCalendar[plugin]], {
                view,
                resources,
                events: []
            });
            window.resources = resources;
        }, [view, plugin]);
        await expect(page.locator('.ec-day').first()).toBeVisible();
        // Data refresh in a later task: resources first, then events
        await page.evaluate(() => {
            ec.setOption('resources', resources);
            // All-day events, as the all-day slot is where timeGrid views stack them
            ec.setOption('events', [
                {start: '2026-10-08', end: '2026-10-08', allDay: true, title: 'One', resourceId: 1},
                {start: '2026-10-08', end: '2026-10-08', allDay: true, title: 'Two', resourceId: 1}
            ]);
        });

        let events = page.locator('.ec-event');
        await expect(events).toHaveCount(2);
        let [one, two] = [await events.nth(0).boundingBox(), await events.nth(1).boundingBox()];
        expect(two.y).toBeGreaterThanOrEqual(one.y + one.height);
    });
}

test('dayGridWeek stacks events set right after resources', async ({page}) => {
    // https://github.com/vkurko/calendar/issues/687
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, DayGrid} = EventCalendar;
        // The view must already show events, otherwise the bug does not occur
        window.ec = createCalendar(document.getElementById('ec'), [DayGrid], {
            view: 'dayGridWeek',
            events: [
                {start: '2026-10-07T08:00', end: '2026-10-07T09:00', title: 'Before A'},
                {start: '2026-10-08T09:00', end: '2026-10-08T10:00', title: 'Before B'}
            ]
        });
    });
    await expect(page.locator('.ec-event')).toHaveCount(2);
    await page.evaluate(() => {
        ec.setOption('resources', [{id: 1, title: 'Resource A'}, {id: 2, title: 'Resource B'}]);
        ec.setOption('events', [
            {start: '2026-10-08T09:00', end: '2026-10-08T11:00', title: 'One', resourceId: 1},
            {start: '2026-10-08T10:00', end: '2026-10-08T12:00', title: 'Two', resourceId: 1},
            {start: '2026-10-08T13:00', end: '2026-10-08T14:00', title: 'Three', resourceId: 2}
        ]);
    });

    let events = page.locator('.ec-event');
    await expect(events).toHaveCount(3);
    let boxes = await Promise.all([0, 1, 2].map(i => events.nth(i).boundingBox()));
    expect(boxes[1].y).toBeGreaterThanOrEqual(boxes[0].y + boxes[0].height);
    expect(boxes[2].y).toBeGreaterThanOrEqual(boxes[1].y + boxes[1].height);
});

test('resourceTimelineMonth keeps other events out of the span of a layout group', async ({page}) => {
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, ResourceTimeline} = EventCalendar;
        let event = (title, start, end, order, layoutGroup) => ({
            title, start, end, resourceId: 1, layoutGroup, extendedProps: {order}
        });
        createCalendar(document.getElementById('ec'), [ResourceTimeline], {
            view: 'resourceTimelineMonth',
            resources: [{id: 1, title: 'Resource A'}],
            eventOrder: 'order',
            eventOrderStrict: true,
            events: [
                event('A start', '2026-10-01', '2026-10-02', 1, 'a'),
                event('Job A', '2026-10-12', '2026-10-17', 2, 'a'),
                event('Step A', '2026-10-13', '2026-10-15', 3, 'a'),
                event('A end', '2026-10-26', '2026-10-27', 4, 'a'),
                event('Job B', '2026-10-04', '2026-10-09', 5),
                event('Job D', '2026-10-28', '2026-10-30', 6)
            ]
        });
    });

    let top = async title => (await page.locator('.ec-event', {hasText: title}).boundingBox()).y;
    await expect(page.locator('.ec-event')).toHaveCount(6);
    let jobA = await top('Job A');
    expect(await top('A start')).toBe(jobA);
    expect(await top('A end')).toBe(jobA);
    expect(await top('Step A')).toBeGreaterThan(jobA);
    // Job B falls between the events of group A, so it goes below the group
    expect(await top('Job B')).toBeGreaterThan(await top('Step A'));
    // Job D is outside the span of group A
    expect(await top('Job D')).toBe(jobA);
});

test('resourceTimelineDay keeps events not overlapping in time on the same line with eventOrderStrict, also past midnight', async ({page}) => {
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, ResourceTimeline} = EventCalendar;
        createCalendar(document.getElementById('ec'), [ResourceTimeline], {
            view: 'resourceTimelineDay',
            resources: [{id: 1, title: 'Resource A'}],
            eventOrderStrict: true,
            scrollTime: '08:00',
            // A night shift, the day goes on till 6:00 of the next one
            slotMinTime: '06:00',
            slotMaxTime: '30:00',
            events: [
                {title: 'Morning', start: '2026-10-08T09:00', end: '2026-10-08T10:00', resourceId: 1},
                {title: 'Afternoon', start: '2026-10-08T14:00', end: '2026-10-08T15:00', resourceId: 1},
                {title: 'Overlap', start: '2026-10-08T09:30', end: '2026-10-08T11:00', resourceId: 1},
                {title: 'Night', start: '2026-10-08T23:00', end: '2026-10-09T02:00', resourceId: 1},
                {title: 'Small hours', start: '2026-10-09T01:00', end: '2026-10-09T03:00', resourceId: 1}
            ]
        });
    });

    let top = async title => (await page.locator('.ec-event', {hasText: title}).boundingBox()).y;
    await expect(page.locator('.ec-event')).toHaveCount(5);
    let morning = await top('Morning');
    expect(await top('Afternoon')).toBe(morning);
    expect(await top('Overlap')).toBeGreaterThan(morning);
    expect(await top('Night')).toBe(morning);
    expect(await top('Small hours')).toBe(await top('Overlap'));
});

test('filterEventsWithResources works with the resources loaded by a function', async ({page}) => {
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, TimeGrid} = EventCalendar;
        createCalendar(document.getElementById('ec'), [TimeGrid], {
            view: 'timeGridWeek',
            filterEventsWithResources: true,
            resources: () => [{id: 1, title: 'Resource A'}],
            events: [
                {start: '2026-10-08T10:00:00', end: '2026-10-08T12:00:00', title: 'Shown', resourceId: 1},
                {start: '2026-10-08T13:00:00', end: '2026-10-08T14:00:00', title: 'Hidden', resourceId: 2}
            ]
        });
    });

    await expect(page.locator('.ec-event')).toHaveCount(1);
    await expect(page.locator('.ec-event-title')).toHaveText('Shown');
});

for (let [view, options, events] of [
    // The only event is on a Saturday, which is hidden
    ['listMonth', {hiddenDays: [0, 6]}, [{start: '2026-10-10T10:00:00', end: '2026-10-10T12:00:00', title: 'Event'}]],
    // The only event is on a Monday, which is before validRange
    ['listWeek', {validRange: {start: '2026-10-07'}}, [{start: '2026-10-05T10:00:00', end: '2026-10-05T12:00:00', title: 'Event'}]]
]) {
    test(`${view} shows noEventsContent when no event is on a day it lists (${Object.keys(options)})`, async ({page}) => {
        await openPage(page);
        await page.evaluate(([view, options, events]) => {
            let {createCalendar, List} = EventCalendar;
            createCalendar(document.getElementById('ec'), [List], {view, date: '2026-10-08', ...options, events});
        }, [view, options, events]);

        await expect(page.locator('.ec-no-events')).toHaveText('No events');
    });
}

test('listMonth with hidden days lists the events of the days it shows', async ({page}) => {
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, List} = EventCalendar;
        createCalendar(document.getElementById('ec'), [List], {
            view: 'listMonth',
            date: '2026-10-08',
            hiddenDays: [0, 6],
            events: [
                {start: '2026-10-10T10:00:00', end: '2026-10-10T12:00:00', title: 'Saturday'},
                // From Friday to Monday, through the hidden weekend
                {start: '2026-10-09T18:00:00', end: '2026-10-12T09:00:00', title: 'Weekend'}
            ]
        });
    });

    await expect(page.locator('.ec-event-title')).toHaveText(['Weekend', 'Weekend']);
    await expect(page.locator('.ec-no-events')).toHaveCount(0);
});
