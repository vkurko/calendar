<script>
    import {getContext, onDestroy} from 'svelte';
    window.badges = (window.badges ?? 0) + 1;
    onDestroy(() => window.badges--);
</script>

<i class="badge">{getContext('label')}</i>
