import { describe, expect, it } from 'vitest';
import { CONTEXT_LIMITS, contextOf } from '../src/context';

describe('contextOf', () => {
    it('keeps text, numbers and yes or no as text, and leaves out what is empty', () => {
        expect(contextOf({ component: ' orders/index ', page: 2, beta: true, none: null, blank: '  ', gone: undefined })).toEqual({
            component: 'orders/index',
            page: '2',
            beta: 'true',
        });
    });

    it('asks a function every time and counts one that throws as saying nothing', () => {
        let team = 'acme';
        const source = () => ({ team });

        expect(contextOf(source)).toEqual({ team: 'acme' });
        team = 'globex';
        expect(contextOf(source)).toEqual({ team: 'globex' });
        expect(
            contextOf(() => {
                throw new Error('No page.');
            }),
        ).toEqual({});
    });

    it('cuts it to what the server takes', () => {
        const many = Object.fromEntries(Array.from({ length: 15 }, (_, index) => [`key${index}`, 'x'.repeat(300)]));
        const context = contextOf({ ...many, 'not a key!': 'x', [`${'k'.repeat(60)}`]: 'long' });

        expect(Object.keys(context)).toHaveLength(CONTEXT_LIMITS.keys);
        expect(Object.values(context).every((value) => value.length === CONTEXT_LIMITS.value)).toBe(true);
        expect(context['not a key!']).toBeUndefined();
    });

    it('says nothing for anything that is not an object of values', () => {
        expect(contextOf(undefined)).toEqual({});
        expect(contextOf(null)).toEqual({});
        expect(contextOf(['a'] as never)).toEqual({});
    });
});
