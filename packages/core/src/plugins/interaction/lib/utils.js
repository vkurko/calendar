import {isRtl, max, min, rect} from '#lib';

let busy = false;
export function animate(fn) {
    if (!busy) {
        busy = true;
        window.requestAnimationFrame(() => {
            fn();
            busy = false;
        });
    }
}

export function limit(value, minLimit, maxLimit) {
    return max(minLimit, min(maxLimit, value));
}

export function distance(fromX, fromY, toX, toY) {
    return Math.sqrt(Math.pow(toX - fromX, 2) + Math.pow(toY - fromY, 2));
}

/**
 * Get the visible part of the grid the action goes in, the pointer is tracked within it
 * @param mainEl
 * @param gridEl
 * @param allDaySlot  whether the grid is the all-day slot, which doesn't scroll vertically
 */
export function getViewport(mainEl, gridEl, allDaySlot) {
    let mainRect = rect(mainEl);
    let gridRect = rect(gridEl);
    let scaleX = mainRect.width / mainEl.offsetWidth;
    let scaleY = mainRect.height / mainEl.offsetHeight;
    let rtl = isRtl();
    return {
        left: max(0, rtl
            ? mainRect.right - mainEl.clientWidth * scaleX
            : gridRect.left + mainEl.scrollLeft * scaleX
        ),
        right: min(document.documentElement.clientWidth, rtl
            ? gridRect.right + mainEl.scrollLeft * scaleX
            : mainRect.left + mainEl.clientWidth * scaleX
        ) - 2,
        top: max(0, gridRect.top + (!allDaySlot ? mainEl.scrollTop : 0) * scaleY),
        bottom: min(document.documentElement.clientHeight, !allDaySlot
            ? mainRect.top + mainEl.clientHeight * scaleY
            : gridRect.bottom
        ) - 2
    };
}

/**
 * Scroll the view and the window when the pointer is near the edges of the viewport
 */
export function scrollNearEdges(mainEl, viewport, x, y, allDaySlot) {
    let threshold = 24;
    // The closer to the edge, the faster the scrolling, up to 8px per frame
    let back = (value, edge) => max(-8, (value - edge - threshold) / 3);
    let forth = (value, edge) => min(8, (value - edge + threshold) / 3);
    if (!allDaySlot) {
        if (y < viewport.top + threshold) {
            mainEl.scrollTop += back(y, viewport.top);
        }
        if (y > viewport.bottom - threshold) {
            mainEl.scrollTop += forth(y, viewport.bottom);
        }
    }
    if (x < viewport.left + threshold) {
        mainEl.scrollLeft += back(x, viewport.left);
    }
    if (x > viewport.right - threshold) {
        mainEl.scrollLeft += forth(x, viewport.right);
    }
    if (y < threshold) {
        window.scrollBy(0, back(y, 0));
    }
    if (y > window.innerHeight - threshold) {
        window.scrollBy(0, forth(y, window.innerHeight));
    }
}
