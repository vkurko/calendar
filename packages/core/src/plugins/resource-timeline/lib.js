import {getPayload} from '#lib';

export function isExpanded(resource, initiallyExpanded) {
    return resource.expanded ?? initiallyExpanded;
}

export function isHidden(resource, initiallyExpanded) {
    for (let parent = getPayload(resource).parent; parent; parent = getPayload(parent).parent) {
        if (!isExpanded(parent, initiallyExpanded)) {
            return true;
        }
    }
    return false;
}
