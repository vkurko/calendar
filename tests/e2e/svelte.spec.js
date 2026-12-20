// The Svelte component of the calendar: reactive options, snippets, methods
import {expect, test} from '@playwright/test';

test('Svelte component renders snippets and follows the options', async ({page}) => {
    let errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-10-08T12:00:00+02:00'));
    await page.goto('/tests/e2e/svelte.html');
    await page.waitForFunction(() => window.ready);

    // Snippets with arguments, components and context inside them
    await expect(page.locator('.ec-event .snippet')).toHaveText(['One / 9:00 – 11:00 AM / 0', 'Two / 9:00 – 11:00 AM / 0']);
    await expect(page.locator('.ec-event .badge')).toHaveText(['from context', 'from context']);
    await expect(page.locator('.ec-event-title')).toHaveCount(0);

    // State read in a snippet updates in place, the elements stay
    await page.evaluate(() => window.first = document.querySelector('.snippet'));
    await page.locator('.ec-toolbar .my').click();
    await expect(page.locator('.ec-toolbar .my')).toHaveText('Clicked 1');
    await expect(page.locator('.ec-event .snippet').first()).toHaveText('One / 9:00 – 11:00 AM / 1');
    expect(await page.evaluate(() => window.first === document.querySelector('.snippet'))).toBe(true);

    // Options are reactive
    await page.evaluate(() => app.options.events = [...app.options.events, {id: 3, start: '2026-10-07T09:00', end: '2026-10-07T10:00', title: 'Three'}]);
    await expect(page.locator('.ec-event .snippet')).toHaveCount(3);
    await page.evaluate(() => app.options.view = 'listWeek');
    await expect(page.locator('.ec-list .ec-event .snippet')).toHaveText([/^Three/, /^One/, /^Two/]);
    await page.evaluate(() => app.options.view = 'timeGridWeek');

    // Methods
    expect(await page.evaluate(() => app.calendar.getEvents().length)).toBe(3);
    expect(await page.evaluate(() => app.calendar.next() === app.calendar)).toBe(true);
    await expect(page.locator('.ec-event')).toHaveCount(0);
    expect(await page.evaluate(() => window.badges)).toBe(0);
    await page.evaluate(() => app.calendar.prev());
    await expect(page.locator('.ec-event .badge')).toHaveCount(3);

    // A snippet can be taken away and given back
    await page.evaluate(() => app.toggleButton());
    await expect(page.locator('.ec-toolbar .my')).toHaveCount(0);
    await page.evaluate(() => app.toggleButton());
    await expect(page.locator('.ec-toolbar .my')).toHaveText('Clicked 1');

    // Drag keeps working with the content rendered by Svelte
    let box = await page.locator('.ec-event', {hasText: 'One'}).boundingBox();
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 10, box.y + 60, {steps: 5});
    await page.mouse.up();
    expect(await page.evaluate(() => app.calendar.getEventById(1).start.getHours())).toBe(10);
    await expect(page.locator('.ec-event .snippet', {hasText: 'One'})).toHaveText('One / 10:00 AM – 12:00 PM / 1');

    // Options passed as separate props, and the attributes of the element that wraps the calendar
    expect(await page.evaluate(() => document.querySelector('#app > .wrap[data-test=yes] > .ec') !== null)).toBe(true);
    expect(await page.evaluate(() => app.calendar.getOption('editable'))).toBe(true);
    await page.evaluate(() => app.setEditable(false));
    await expect.poll(() => page.evaluate(() => app.calendar.getOption('editable'))).toBe(false);

    // Everything is removed
    await page.evaluate(() => destroy());
    expect(await page.evaluate(() => [window.badges, document.getElementById('app').childNodes.length])).toEqual([0, 0]);
    expect(errors).toEqual([]);
});
