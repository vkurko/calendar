import {
    addDuration, assign, assignChunkId, cloneDate, createContent, createEventChunk, DAY_IN_SECONDS, eventIntersects,
    length, subtractDay
} from '#lib';

export function createChunks(event, days, withId = true) {
    let chunks = [];
    for (let {gridColumn, gridRow, resource, dayStart, start, end, disabled} of days) {
        if (!disabled && eventIntersects(event, start, end, resource)) {
            let chunk = createEventChunk(event, start, end);
            // Chunk layout
            assign(chunk, {
                gridColumn,
                gridRow,
                resource,
                dayStart,
                top: (chunk.start - start) / 1000,
                height: (chunk.end - chunk.start) / 1000,
                maxHeight: (end - chunk.start) / 1000
            });
            if (withId) {
                assignChunkId(chunk);
            }
            chunks.push(chunk);
        }
    }
    return chunks;
}

export function groupChunks(chunks, slotDuration) {
    let groups = {};
    for (let chunk of chunks) {
        let {gridColumn} = chunk;
        let end = displayedEnd(chunk, slotDuration);
        let group = groups[gridColumn];
        let column = 0;
        if (group && chunk.start < group.end) {
            for (; column < length(group.columns); ++ column) {
                if (displayedEnd(group.columns[column].at(-1), slotDuration) <= chunk.start) {
                    break;
                }
            }
            if (end > group.end) {
                group.end = end;
            }
        } else {
            group = {
                columns: [],
                end
            };
        }
        if (length(group.columns) < column + 1) {
            group.columns.push([]);
        }
        group.columns[column].push(chunk);
        groups[gridColumn] = group;
        // Chunk layout
        chunk.group = group;
        chunk.groupColumn = column;
    }
}

/**
 * Get the end of the space the chunk takes on the screen: an event with no length is one slot high there
 */
function displayedEnd({end, zeroDuration}, slotDuration) {
    return zeroDuration ? addDuration(cloneDate(end), slotDuration) : end;
}

export function createAllDayContent(allDayContent, snippet) {
    let text = 'All-day';
    let allDay = createContent(allDayContent, () => ({text}), {html: text}, snippet);
    if (typeof allDay.content === 'string') {
        // The all-day text is rendered as HTML for backward compatibility
        allDay.content = {html: allDay.content};
    }

    return allDay;
}

export function setExtensions(mainState) {
    mainState.extensions.activeRange = (start, end) => {
        // Dependencies
        let {options: {slotMaxTime}} = mainState;
        if (slotMaxTime.days || slotMaxTime.seconds > DAY_IN_SECONDS) {
            addDuration(subtractDay(end), slotMaxTime);
            let start2 = subtractDay(cloneDate(end));
            if (start2 < start) {
                start = start2;
            }
        }
        return {start, end};
    };
}
