import {test, expect, openPage} from './fixtures.js';

// https://github.com/vkurko/calendar/issues/706

/**
 * Create a calendar at the given time with an event that starts at that time,
 * and return the indicators and the event in the given view
 */
async function createCalendar(page, now, options) {
    await page.clock.setFixedTime(new Date(`${now}+02:00`));
    await openPage(page);
    await page.evaluate(({now, options}) => {
        let {createCalendar, ResourceTimeGrid, ResourceTimeline, TimeGrid} = EventCalendar;
        createCalendar(document.getElementById('ec'), [TimeGrid, ResourceTimeGrid, ResourceTimeline], {
            date: '2026-10-08',
            duration: {days: 2},
            nowIndicator: true,
            resources: [{id: '1', title: 'Resource A'}],
            events: [{start: now, end: '2026-10-09T04:00:00', resourceId: '1', title: 'Now'}],
            slotMinTime: '06:00',
            slotMaxTime: '30:00',
            ...options
        });
    }, {now, options});

    return [page.locator('.ec-now-indicator'), page.locator('.ec-event')];
}

for (let view of ['timeGridDay', 'resourceTimeGridDay', 'resourceTimelineDay']) {
    test(`${view} shows the current time in the day before when its slots go past midnight`, async ({page}) => {
        let [indicator, event] = await createCalendar(page, '2026-10-09T01:00:00', {view});

        await expect(indicator).toHaveCount(1);
        await expect(event).toHaveCount(1);
        let line = await indicator.boundingBox();
        let box = await event.boundingBox();
        // The line is at the start of the event that starts now
        if (view === 'resourceTimelineDay') {
            expect(Math.abs(line.x - box.x)).toBeLessThan(3);
        } else {
            expect(Math.abs(line.y - box.y)).toBeLessThan(3);
            expect(Math.abs(line.x - box.x)).toBeLessThan(3);
        }
    });
}

test('shows the current time after midnight when only the day before is visible', async ({page}) => {
    let [indicator] = await createCalendar(page, '2026-10-09T01:00:00', {view: 'timeGridDay', duration: {days: 1}});

    await expect(indicator).toHaveCount(1);
});

test('shows the current time once, in today, when both days contain it', async ({page}) => {
    let [indicator] = await createCalendar(page, '2026-10-09T01:00:00', {view: 'timeGridDay', slotMinTime: '00:00'});

    await expect(indicator).toHaveCount(1);
    let line = await indicator.boundingBox();
    let today = await page.locator('.ec-body .ec-day.ec-today').last().boundingBox();
    expect(Math.abs(line.x - today.x)).toBeLessThan(3);
});

test('does not show the current time when no day contains it', async ({page}) => {
    let [indicator] = await createCalendar(page, '2026-10-09T01:00:00', {view: 'timeGridDay', slotMaxTime: '24:00'});

    await expect(page.locator('.ec-day').first()).toBeVisible();
    await expect(indicator).toHaveCount(0);
});
