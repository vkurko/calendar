import {defineEcConfig} from '@astrojs/starlight/expressive-code';
import pkg from '../package.json' with {type: 'json'};

const PLACEHOLDER = '%VERSION%';

export default defineEcConfig({
    plugins: [{
        // The code examples contain a placeholder instead of the version, so the pages do not change with every release
        name: 'version',
        hooks: {
            preprocessCode({codeBlock}) {
                for (let line of codeBlock.getLines()) {
                    let start = line.text.indexOf(PLACEHOLDER);
                    if (start >= 0) {
                        line.editText(start, start + PLACEHOLDER.length, pkg.version);
                    }
                }
            }
        }
    }]
});
