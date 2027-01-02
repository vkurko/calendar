import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {describe, expect, it} from 'vitest';

function typeErrors(file) {
    let program = ts.createProgram([fileURLToPath(new URL(file, import.meta.url))], {
        skipLibCheck: true,
        strict: true,
        types: []
    });
    return ts.getPreEmitDiagnostics(program).map(({messageText}) => ts.flattenDiagnosticMessageText(messageText, '\n'));
}

describe('DurationInput', () => {
    // The first run of the compiler can take longer than the default timeout
    it('allows all the units', () => {
        expect(typeErrors('./types/duration.ts')).toEqual([]);
    }, 30000);
});
