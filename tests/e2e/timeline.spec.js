import {test, expect, openPage, drag, center} from './fixtures.js';

// https://github.com/vkurko/calendar/issues/699

// Slots are 30 minutes and 32px wide by default
const HOUR = 64;

async function createCalendar(page, options = {}) {
    await openPage(page);
    await page.evaluate(options => {
        let {createCalendar, Timeline, Interaction} = EventCalendar;
        window.calls = [];
        window.ec = createCalendar(document.getElementById('ec'), [Timeline, Interaction], {
            view: 'timelineDay',
            date: '2026-10-08',
            scrollTime: '09:00:00',
            editable: true,
            selectable: true,
            resources: [{id: '1', title: 'Resource A'}, {id: '2', title: 'Resource B'}],
            events: [
                {id: '1', start: '2026-10-08T10:00:00', end: '2026-10-08T12:00:00', title: 'One', resourceId: '2'},
                {id: '2', start: '2026-10-08T11:00:00', end: '2026-10-08T13:00:00', title: 'Two'}
            ],
            eventDrop: info => calls.push({
                name: 'eventDrop',
                start: fmt(info.event.start),
                resourceIds: info.event.resourceIds,
                oldResource: info.oldResource,
                newResource: info.newResource
            }),
            select: info => calls.push({name: 'select', start: fmt(info.start), resource: info.resource}),
            dateClick: info => calls.push({name: 'dateClick', resource: info.resource}),
            ...options
        });
    }, options);
}

for (let view of ['timelineDay', 'timelineWeek', 'timelineMonth', 'timelineYear']) {
    test(`${view} renders all events in a single row without a sidebar`, async ({page}) => {
        await createCalendar(page, {view});

        await expect(page.locator('.ec-event')).toHaveCount(2);
        await expect(page.locator('.ec-row')).toHaveCount(1);
        await expect(page.locator('.ec-sidebar')).toHaveCount(0);
        await expect(page.locator('.ec-main')).not.toHaveClass(/ec-resource/);
    });
}

test('stacks overlapping events in the row', async ({page}) => {
    await createCalendar(page);

    let one = await page.locator('.ec-event', {hasText: 'One'}).boundingBox();
    let two = await page.locator('.ec-event', {hasText: 'Two'}).boundingBox();
    expect(two.y).toBeGreaterThanOrEqual(one.y + one.height);
});

test('dragging an event keeps its resources', async ({page}) => {
    await createCalendar(page);

    let from = center(await page.locator('.ec-event', {hasText: 'One'}).boundingBox());
    await drag(page, from, {x: from.x + HOUR, y: from.y + 40});

    await expect.poll(() => page.evaluate(() => calls)).toEqual([{
        name: 'eventDrop',
        start: '2026-10-08T11:00',
        resourceIds: ['2']
    }]);
});

test('select and dateClick report no resource', async ({page}) => {
    await createCalendar(page);

    // The event starts at 10:00, so the slots of 9:00 to its left are free
    let event = await page.locator('.ec-event', {hasText: 'One'}).boundingBox();
    let x = event.x - HOUR + 8;
    let y = event.y + event.height / 2;
    await page.mouse.click(x, y);
    await drag(page, {x, y}, {x: x + HOUR / 2, y});

    let calls = await page.evaluate(() => calls);
    expect(calls.map(call => call.name)).toEqual(['dateClick', 'select']);
    expect(calls.every(call => call.resource === undefined)).toBe(true);
    expect(calls[1].start).toBe('2026-10-08T09:00');
});

test('switches between Timeline and ResourceTimeline views', async ({page}) => {
    await openPage(page);
    await page.evaluate(() => {
        let {createCalendar, Timeline, ResourceTimeline} = EventCalendar;
        window.ec = createCalendar(document.getElementById('ec'), [Timeline, ResourceTimeline], {
            view: 'timelineWeek',
            date: '2026-10-08',
            resources: [{id: '1', title: 'Resource A'}, {id: '2', title: 'Resource B'}],
            events: [
                {start: '2026-10-08T10:00:00', end: '2026-10-08T12:00:00', title: 'One', resourceId: '1'},
                {start: '2026-10-08T11:00:00', end: '2026-10-08T13:00:00', title: 'Two', resourceId: '2'}
            ]
        });
    });
    await expect(page.locator('.ec-row')).toHaveCount(1);
    await expect(page.locator('.ec-event')).toHaveCount(2);

    await page.evaluate(() => ec.setOption('view', 'resourceTimelineWeek'));
    await expect(page.locator('.ec-row')).toHaveCount(2);
    await expect(page.locator('.ec-row-head')).toHaveCount(2);
    await expect(page.locator('.ec-event')).toHaveCount(2);

    await page.evaluate(() => ec.setOption('view', 'timelineMonth'));
    await expect(page.locator('.ec-row')).toHaveCount(1);
    await expect(page.locator('.ec-sidebar')).toHaveCount(0);
    // The view component stays mounted, the width of the removed sidebar must not stay
    await expect(page.locator('.ec-main')).toHaveCSS('--ec-sidebar-width', '0px');
    await expect(page.locator('.ec-event')).toHaveCount(2);
});
