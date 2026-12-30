import {test, expect, openPage} from './fixtures.js';

test.use({hasTouch: true, viewport: {width: 800, height: 800}});

// On a touch screen a long press selects an event: it stays selected, shows its resize handles,
// and is dragged and resized with no delay until something else is touched

// Slots are 30 minutes and 24px high by default
const HOUR = 48;
const DELAY = 150;

async function createCalendar(page) {
    await openPage(page);
    await page.evaluate(delay => {
        let {createCalendar, TimeGrid, Interaction} = EventCalendar;
        window.calls = [];
        let log = name => info => calls.push(`${name} ${fmt(info.event.start).slice(11)}-${fmt(info.event.end).slice(11)}`);
        window.ec = createCalendar(document.getElementById('ec'), [TimeGrid, Interaction], {
            view: 'timeGridDay',
            date: '2026-11-03',
            height: '700px',
            scrollTime: '08:00:00',
            editable: true,
            eventResizableFromStart: true,
            longPressDelay: delay,
            events: [
                {id: '1', start: '2026-11-03T10:00:00', end: '2026-11-03T12:00:00', title: 'One'},
                {id: '2', start: '2026-11-03T14:00:00', end: '2026-11-03T15:00:00', title: 'Two'}
            ],
            eventDragStart: log('eventDragStart'),
            eventDrop: log('eventDrop'),
            eventResize: log('eventResize'),
            eventClick: log('eventClick')
        });
    }, DELAY);
    await expect(page.locator('.ec-event')).toHaveCount(2);
    return page.context().newCDPSession(page);
}

function touch(client, type, point) {
    return client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: point ? [{x: Math.round(point.x), y: Math.round(point.y)}] : []
    });
}

async function longPress(page, client, point) {
    await touch(client, 'touchStart', point);
    await page.waitForTimeout(DELAY + 100);
    await touch(client, 'touchEnd');
}

// Touch, move right away and lift
async function touchDrag(page, client, from, to) {
    await touch(client, 'touchStart', from);
    for (let i = 1; i <= 6; ++i) {
        await touch(client, 'touchMove', {x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6});
        await page.waitForTimeout(16);
    }
    await touch(client, 'touchEnd');
}

function event(page, title = 'One') {
    return page.locator('.ec-event', {hasText: title});
}

async function center(locator) {
    let box = await locator.boundingBox();
    return {x: box.x + box.width / 2, y: box.y + box.height / 2};
}

function getCalls(page) {
    return page.evaluate(() => calls);
}

test('a long press selects the event, and it stays selected', async ({page}) => {
    let client = await createCalendar(page);
    await expect(page.locator('.ec-selected')).toHaveCount(0);
    await longPress(page, client, await center(event(page)));

    await expect(event(page)).toHaveClass(/ec-selected/);
    await expect(event(page, 'Two')).not.toHaveClass(/ec-selected/);
    await expect(page.locator('.ec-ghost, .ec-preview')).toHaveCount(0);
    // The handles are shown
    let handle = await event(page).locator('.ec-resizer:not(.ec-start)').evaluate(el => getComputedStyle(el, '::after').content);
    expect(handle).not.toBe('none');
});

test('a short touch does not select the event', async ({page}) => {
    let client = await createCalendar(page);
    await page.touchscreen.tap(...Object.values(await center(event(page))));

    await expect(page.locator('.ec-selected')).toHaveCount(0);
    await expect.poll(() => getCalls(page)).toEqual(['eventClick 10:00-12:00']);
});

test('the selected event is dragged with no delay', async ({page}) => {
    let client = await createCalendar(page);
    let from = await center(event(page));
    await longPress(page, client, from);
    await page.evaluate(() => calls.length = 0);
    await touchDrag(page, client, from, {x: from.x, y: from.y + HOUR});

    expect(await getCalls(page)).toEqual(['eventDragStart 10:00-12:00', 'eventDrop 11:00-13:00']);
    await expect(event(page)).toHaveClass(/ec-selected/);
});

test('an event that is not selected is not dragged without a long press', async ({page}) => {
    let client = await createCalendar(page);
    let from = await center(event(page));
    await touchDrag(page, client, from, {x: from.x, y: from.y + HOUR});

    expect((await getCalls(page)).filter(call => call.startsWith('eventDr'))).toEqual([]);
});

test('the selected event is resized by its handles with no delay', async ({page}) => {
    let client = await createCalendar(page);
    await longPress(page, client, await center(event(page)));
    await page.evaluate(() => calls.length = 0);

    let end = await center(event(page).locator('.ec-resizer:not(.ec-start)'));
    await touchDrag(page, client, end, {x: end.x, y: end.y + HOUR});
    expect(await getCalls(page)).toEqual(['eventResize 10:00-13:00']);
    await expect(event(page)).toHaveClass(/ec-selected/);

    let start = await center(event(page).locator('.ec-resizer.ec-start'));
    await touchDrag(page, client, start, {x: start.x, y: start.y - HOUR / 2});
    expect(await getCalls(page)).toEqual(['eventResize 10:00-13:00', 'eventResize 09:30-13:00']);
});

test('a tap on the selected event keeps it selected and moves nothing', async ({page}) => {
    let client = await createCalendar(page);
    let point = await center(event(page));
    await longPress(page, client, point);
    await page.evaluate(() => calls.length = 0);
    await page.touchscreen.tap(point.x, point.y);

    await expect(event(page)).toHaveClass(/ec-selected/);
    expect((await getCalls(page)).filter(call => !call.startsWith('eventClick'))).toEqual([]);
});

test('a touch elsewhere unselects the event', async ({page}) => {
    let client = await createCalendar(page);
    let point = await center(event(page));
    await longPress(page, client, point);
    await expect(event(page)).toHaveClass(/ec-selected/);
    await page.touchscreen.tap(point.x, point.y + 6 * HOUR);

    await expect(page.locator('.ec-selected')).toHaveCount(0);
});

test('a long press on another event selects it instead', async ({page}) => {
    let client = await createCalendar(page);
    await longPress(page, client, await center(event(page)));
    await longPress(page, client, await center(event(page, 'Two')));

    await expect(event(page, 'Two')).toHaveClass(/ec-selected/);
    await expect(event(page)).not.toHaveClass(/ec-selected/);
});

test('the mouse does not select events', async ({page}) => {
    await createCalendar(page);
    let from = await center(event(page));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.waitForTimeout(DELAY + 100);
    await page.mouse.move(from.x, from.y + HOUR, {steps: 5});
    await page.mouse.up();

    expect((await getCalls(page)).at(-1)).toBe('eventDrop 11:00-13:00');
    await expect(page.locator('.ec-selected')).toHaveCount(0);
});

// https://github.com/vkurko/calendar/issues/708
test('the selected event is above the events it overlaps', async ({page}) => {
    let client = await createCalendar(page);
    await page.evaluate(() => {
        ec.addEvent({id: '3', start: '2026-11-03T10:30:00', end: '2026-11-03T12:30:00', title: 'Three'});
    });
    await expect(page.locator('.ec-event')).toHaveCount(3);
    let box = await event(page).boundingBox();
    let other = await event(page, 'Three').boundingBox();
    // A point that belongs to both events
    let point = {x: other.x + 10, y: other.y + 20};
    expect(point.x).toBeLessThan(box.x + box.width);
    let titleAt = () => page.evaluate(
        ({x, y}) => document.elementFromPoint(x, y).closest('.ec-event').querySelector('.ec-event-title').textContent, point
    );
    expect(await titleAt()).toBe('Three');

    await longPress(page, client, {x: box.x + 20, y: box.y + 60});
    await expect(event(page)).toHaveClass(/ec-selected/);
    expect(await titleAt()).toBe('One');
});
