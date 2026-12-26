// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import svelte from '@astrojs/svelte';
import starlightLlmsTxt from 'starlight-llms-txt';
import optionGroups from './src/options-sidebar.mjs';
import exampleGroups from './src/examples-sidebar.mjs';
import methods from './src/methods-sidebar.mjs';

// https://astro.build/config
export default defineConfig({
    // GitHub Pages project site
    site: 'https://vkurko.github.io',
    base: '/calendar',
    integrations: [starlight({
        title: 'EventCalendar',
        customCss: ['./src/styles/site.css'],
        plugins: [
            // The documentation as plain text for language models: /llms.txt, /llms-full.txt and /llms-small.txt
            starlightLlmsTxt({
                projectName: 'EventCalendar',
                description: 'Full-sized drag & drop JavaScript event calendar with resource & timeline views, ' +
                    'with components for React, Vue, Angular and Svelte.',
                customSets: [
                    {label: 'Options', paths: ['options', 'options/**'], description: 'every option of the calendar'},
                    {label: 'Methods', paths: ['methods', 'methods/**'], description: 'every method of the calendar'},
                ],
                promote: ['index*', 'usage', 'options', 'methods'],
                demote: ['examples', 'examples/**', 'changelog'],
                exclude: ['changelog', 'examples', 'examples/**'],
                // Lists and tables of the options stay readable
                minify: {whitespace: false},
                // The links of the headings, the headings of the live demos and the landing page are not documentation
                customSelectors: {all: ['.sl-anchor-link', 'h2#demo', '.landing']},
            }),
        ],
        social: [
            { icon: 'github', label: 'GitHub', href: 'https://github.com/vkurko/calendar' },
        ],
        sidebar: [
            { label: 'Getting started', slug: 'usage' },
            { label: 'Version 6 (beta)', slug: 'version-6' },
            {
                label: 'Examples',
                items: ['examples', ...exampleGroups],
            },
            {
                label: 'Options',
                collapsed: true,
                items: ['options', ...optionGroups],
            },
            { label: 'Methods', collapsed: true, items: ['methods', ...methods] },
            {
                label: 'Objects',
                items: [
                    { label: 'Content', slug: 'content' },
                    { label: 'Event', slug: 'event-object' },
                    { label: 'Duration', slug: 'duration-object' },
                    { label: 'Resource', slug: 'resource-object' },
                    { label: 'View', slug: 'view-object' },
                ],
            },
            { label: 'Theming', slug: 'theming' },
            { label: 'Browser support', slug: 'browser-support' },
            { label: 'Changelog', slug: 'changelog' },
        ],
    }), svelte()],
    vite: {
        resolve: {
            // The site renders the calendar from the source code of the packages
            alias: [
                {find: /^@event-calendar\/core$/, replacement: new URL('../packages/core/src/index.js', import.meta.url).pathname},
                {find: /^@event-calendar\/svelte$/, replacement: new URL('../packages/svelte/src/index.js', import.meta.url).pathname}
            ]
        }
    },
});
