import {test, expect, openPage} from './fixtures.js';

// https://github.com/vkurko/calendar/issues/707

// Three events a day in the first half of July, each in both resources
const EVENTS = Array.from({length: 45}, (_, i) => {
    let day = String(1 + i % 15).padStart(2, '0');
    let hour = 10 + Math.floor(i / 15) * 2;
    return {
        id: i,
        resourceIds: [1, 2],
        start: `2026-07-${day}T${hour}:00:00`,
        end: `2026-07-${day}T${hour + 1}:00:00`,
        title: `Event ${i}`
    };
});

// An event at 01:00 is shown in two days when the slots go past midnight
const NIGHT = {id: 'night', resourceIds: [1, 2], start: '2026-07-06T01:00:00', end: '2026-07-06T02:00:00', title: 'Night'};

const VIEWS = [
    ['timeGridDay', {}, '2026-07-02', 42],
    ['timeGridDay', {slotMaxTime: '30:00', events: [NIGHT]}, '2026-07-02', 2],
    ['resourceTimeGridDay', {}, '2026-07-02', 84],
    ['resourceTimeGridDay', {datesAboveResources: true}, '2026-07-02', 84],
    ['resourceTimelineDay', {}, '2026-07-02', 84],
    ['dayGridDay', {duration: {weeks: 3}}, '2026-07-08', 33]
];

for (let [view, options, date, count] of VIEWS) {
    let {events, ...rest} = options;
    test(`${view} ${JSON.stringify(rest)} keeps the elements of events when its range moves`, async ({page}) => {
        await openPage(page);
        await page.evaluate(options => {
            let {createCalendar, DayGrid, ResourceTimeGrid, ResourceTimeline, TimeGrid} = EventCalendar;
            window.create = date => createCalendar(
                document.getElementById('ec'), [DayGrid, TimeGrid, ResourceTimeGrid, ResourceTimeline], {...options, date}
            );
            window.ec = create('2026-07-01');
        }, {view, duration: {days: 15}, resources: [{id: 1, title: 'A'}, {id: 2, title: 'B'}], events: EVENTS, ...options});
        await expect(page.locator('.ec-event').first()).toBeVisible();
        let before = await page.evaluateHandle(() => new Set(document.querySelectorAll('.ec-event')));

        await page.evaluate(date => {
            ec.setOption('date', date);
        }, date);
        await expect(page.locator('.ec-event')).toHaveCount(count);
        expect(await before.evaluate(
            before => [...document.querySelectorAll('.ec-event')].filter(el => before.has(el)).length
        )).toBe(count);

        // The events are at the same places as in a calendar created with the new date
        let places = () => page.evaluate(async () => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            return [...document.querySelectorAll('.ec-event')].map(el => {
                let {x, y, width, height} = el.getBoundingClientRect();
                return [el.textContent, x, y, width, height].map(v => typeof v === 'number' ? Math.round(v) : v).join();
            }).sort();
        });
        let moved = await places();
        await page.evaluate(date => {
            EventCalendar.destroyCalendar(ec);
            window.ec = create(date);
        }, date);
        await expect(page.locator('.ec-event')).toHaveCount(count);
        expect(moved).toEqual(await places());
    });
}
