<script>
    import {getContext} from 'svelte';
    import {uid} from '#lib';
    import ViewState from './state.svelte.js';
    import View from '../timeline/View.svelte';
    import Label from '../resource-time-grid/Label.svelte';
    import Expander from './Expander.svelte';

    let mainState = getContext('state');
    let viewState = new ViewState(mainState);

    let {options: {theme}} = $derived(mainState);
    let {nestedResources, viewResources} = $derived(viewState);
</script>

<View {viewState}>
    {#snippet sidebar()}
        {#each viewResources as resource (uid(resource))}
            <div class="{theme.rowHead}" role="rowheader">
                {#if nestedResources}
                    <Expander {resource} />
                {/if}
                <Label {resource}/>
            </div>
        {/each}
    {/snippet}
</View>
