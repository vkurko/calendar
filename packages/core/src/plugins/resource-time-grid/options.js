/**
 * ResourceTimeGrid + ResourceTimeline
 */
export function createResourceOptions(options) {
    if (!('resourceLabelContent' in options)) {
        options.filterResourcesWithEvents = false;
        options.resourceLabelContent = undefined;
        options.resourceLabelDidMount = undefined;
        options.theme.colGroup = 'ec-col-group';
    }
}
