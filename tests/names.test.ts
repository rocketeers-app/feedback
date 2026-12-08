import { beforeEach, describe, expect, it } from 'vitest';
import { en as english } from '../src/locales/en';
import { nl as dutch } from '../src/locales/nl';
import { wordsOf } from '../src/messages';
import { nameFor, nameOf, spotName, targetOf } from '../src/names';

const en = wordsOf(english);
const nl = wordsOf(dutch);

const named = (selector: string, words = en): string => {
    const element = document.querySelector(selector);

    if (!element) {
        throw new Error(`No ${selector}.`);
    }

    const { kind, text } = nameOf(targetOf(element));

    return nameFor(kind, text, words);
};

beforeEach(() => {
    document.body.innerHTML = `
        <button id="save">Save</button>
        <button id="icon" aria-label="Refresh the list"><svg><g><path id="path" d="M0 0"/></g></svg></button>
        <a id="link" href="/orders"><span id="inner">All orders</span></a>
        <a id="plain">Not a link</a>
        <label for="email">Email address</label><input id="email" placeholder="you@example.com">
        <label>Name <input id="wrapped"></label>
        <input id="search" placeholder="Search servers">
        <input id="submit" type="submit" value="Sign in">
        <input id="agree" type="checkbox"><label for="agree">I agree</label>
        <select id="region"><option>Falkenstein</option><option>Helsinki</option></select>
        <img id="logo" alt="Company logo" src="data:,">
        <img id="bare" src="data:,">
        <h2 id="title">Servers</h2>
        <table><tr><th id="head">Status</th></tr><tr><td id="cell"><span id="badge">Healthy</span></td></tr></table>
        <ul><li id="item">First thing</li></ul>
        <p id="text">Waiting for payment since Monday and nobody has looked at it yet</p>
        <div id="empty"></div>
        <section id="block"><h3>Billing</h3>${'<p>Line</p>'.repeat(14)}</section>
        <div id="lump">${'<span>Bit</span>'.repeat(14)}</div>
        <div role="dialog" id="dialog" aria-labelledby="dialog-title"><h2 id="dialog-title">Rename the environment</h2></div>
        <nav id="nav"><a href="/">Home</a></nav>
    `;
});

describe('friendly names', () => {
    it('names buttons, links and what is inside them after what they say', () => {
        expect(named('#save')).toBe('Button “Save”');
        expect(named('#icon')).toBe('Button “Refresh the list”');
        expect(named('#path')).toBe('Button “Refresh the list”');
        expect(named('#inner')).toBe('Link “All orders”');
        expect(named('#submit')).toBe('Button “Sign in”');
    });

    it('names fields after their label, else their placeholder', () => {
        expect(named('#email')).toBe('Field “Email address”');
        expect(named('#wrapped')).toBe('Field “Name”');
        expect(named('#search')).toBe('Field “Search servers”');
        expect(named('#agree')).toBe('Checkbox “I agree”');
        expect(named('#region')).toBe('Dropdown “Falkenstein”');
        expect(named('label[for="email"]')).toBe('Field “Email address”');
    });

    it('names images, headings, tables and lists', () => {
        expect(named('#logo')).toBe('Image “Company logo”');
        expect(named('#bare')).toBe('Image');
        expect(named('#title')).toBe('Heading “Servers”');
        expect(named('#head')).toBe('Table cell “Status”');
        expect(named('#item')).toBe('List item “First thing”');
        expect(named('#dialog')).toBe('Window “Rename the environment”');
        expect(named('#nav')).toBe('Navigation');
    });

    it('quotes plain text, cut short, and names large blocks after their heading', () => {
        expect(named('#badge')).toBe('“Healthy”');
        expect(named('#plain')).toBe('“Not a link”');
        expect(named('#text')).toBe('“Waiting for payment since Monday and no…”');
        expect(named('#block')).toBe('Section “Billing”');
        expect(named('#lump')).toBe('This part of the page');
        expect(named('#empty')).toBe('This part of the page');
    });

    it('speaks Dutch', () => {
        expect(named('#save', nl)).toBe('Knop “Save”');
        expect(named('#email', nl)).toBe('Invoerveld “Email address”');
        expect(named('#empty', nl)).toBe('Dit deel van de pagina');
        expect(nameFor('page', '', nl)).toBe('Deze pagina');
    });

    it('counts the other elements of a spot', () => {
        expect(spotName({ kind: 'button', name: 'Save', elements: [{}] }, en)).toBe('Button “Save”');
        expect(spotName({ kind: 'button', name: 'Save', elements: [{}, {}, {}] }, en)).toBe('Button “Save” and 2 more');
        expect(spotName({ kind: 'button', name: 'Save', elements: [{}, {}] }, nl)).toBe('Knop “Save” en nog 1');
    });
});

describe('targetOf', () => {
    it('takes the whole picture for a part of an SVG and the control for what is inside it', () => {
        expect(targetOf(document.querySelector('#path') as Element).id).toBe('icon');
        expect(targetOf(document.querySelector('#inner') as Element).id).toBe('link');
        expect(targetOf(document.querySelector('#badge') as Element).id).toBe('badge');
    });
});
