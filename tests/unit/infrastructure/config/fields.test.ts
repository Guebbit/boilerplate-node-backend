/**
 * `src/infrastructure/config/fields.ts` — the builders a configuration slice is written with.
 *
 * Every builder is exercised on the inputs that were once a silent fallback: a unit suffix, a
 * misspelt switch, a value outside the set. The subject is that these are now refused, and that
 * a blank or unset value still takes the default.
 */
import {
    choice,
    countries,
    country,
    csv,
    currency,
    decimal,
    email,
    flag,
    int,
    ints,
    keyRing,
    locale,
    locales,
    secret,
    text,
    timeZone,
    versionedKeyRing
} from '@infrastructure/config/fields';

describe('int', () => {
    const field = int({ default: 30, min: 1 });

    it('reads a whole number, zero-padded included', () => {
        expect(field.schema.parse('900')).toBe(900);
        expect(field.schema.parse('0900')).toBe(900);
    });

    it('takes the default when unset or blank', () => {
        expect(field.schema.parse(undefined)).toBe(30);
        expect(field.schema.parse('   ')).toBe(30);
    });

    it.each(['5mb', '0x10', '1e3', '1.5', 'abc'])('refuses %s', (raw) => {
        expect(field.schema.safeParse(raw).success).toBe(false);
    });

    it('refuses a value below its minimum, above its maximum', () => {
        expect(field.schema.safeParse('0').success).toBe(false);
        expect(int({ max: 5 }).schema.safeParse('6').success).toBe(false);
    });

    it('has no default when none is given', () => {
        expect(int().schema.parse(undefined)).toBeUndefined();
    });
});

describe('decimal', () => {
    const field = decimal({ default: 0.22, min: 0, max: 1 });

    it('reads a decimal', () => {
        expect(field.schema.parse('0.1')).toBe(0.1);
        expect(field.schema.parse('1')).toBe(1);
    });

    it.each(['.5', '1e-1', 'x', '2', '-0.1'])('refuses %s', (raw) => {
        expect(field.schema.safeParse(raw).success).toBe(false);
    });

    it('takes the default when unset', () => {
        expect(field.schema.parse(undefined)).toBe(0.22);
    });
});

describe('decimal with lessThan', () => {
    const field = decimal({ default: 1, min: 0, lessThan: 1 });

    it('accepts a value strictly below the bound', () => {
        expect(field.schema.parse('0.99')).toBe(0.99);
    });

    it.each(['1', '1.5'])('refuses %s', (raw) => {
        expect(field.schema.safeParse(raw).success).toBe(false);
    });

    it('does not re-check a default the author gave', () => {
        expect(field.schema.parse(undefined)).toBe(1);
    });
});

describe('flag', () => {
    const field = flag({ default: false });

    it.each([
        ['1', true],
        ['TRUE', true],
        [' yes ', true],
        ['on', true],
        ['0', false],
        ['False', false],
        ['no', false],
        ['off', false]
    ])('reads %s', (raw, expected) => {
        expect(field.schema.parse(raw)).toBe(expected);
    });

    it('refuses a word that is neither, instead of guessing', () => {
        expect(field.schema.safeParse('maybe').success).toBe(false);
    });

    it('takes the default when unset', () => {
        expect(field.schema.parse(undefined)).toBe(false);
        expect(flag({ default: true }).schema.parse(undefined)).toBe(true);
    });
});

describe('choice', () => {
    it('trims and lower-cases', () => {
        expect(choice(['smtp', 'log'], { default: 'smtp' }).schema.parse('  LOG ')).toBe('log');
    });

    it('refuses a value outside the set, naming the set', () => {
        const result = choice(['smtp', 'log'], { default: 'smtp' }).schema.safeParse('sms');
        expect(result.success ? '' : result.error.issues[0]?.message).toBe('one of smtp, log');
    });

    it('asks a function for the set on every parse, for a registry filled after import', () => {
        const names: string[] = ['fake'];
        const field = choice(() => names, { default: 'fake' });
        expect(field.schema.safeParse('stripe').success).toBe(false);

        names.push('stripe');

        expect(field.schema.parse('stripe')).toBe('stripe');
    });

    it('takes the default when blank', () => {
        expect(choice(['a', 'b'], { default: 'b' }).schema.parse('')).toBe('b');
    });
});

describe('email', () => {
    it('reads an address, trimmed', () => {
        expect(email().schema.parse('  shop@example.com ')).toBe('shop@example.com');
    });

    it('refuses a value that is not an address, rather than reading it as unset', () => {
        expect(() => email().schema.parse('not-an-address')).toThrow(/email address/);
    });

    it('reads a blank value as unset', () => {
        expect(email().schema.parse('  ')).toBeUndefined();
    });
});

describe('text and secret', () => {
    it('trims and treats blank as unset', () => {
        expect(text().schema.parse('  hello ')).toBe('hello');
        expect(text().schema.parse('  ')).toBeUndefined();
    });

    it('normalises case when asked', () => {
        expect(text({ case: 'lower' }).schema.parse('IT')).toBe('it');
    });

    it('marks a secret sensitive and carries its presence rule', () => {
        const field = secret({ minLength: 32, placeholder: 'change-me', productionOnly: true });

        expect(field.sensitive).toBe(true);
        expect(field.presence).toEqual({
            minLength: 32,
            placeholder: 'change-me',
            productionOnly: true
        });
    });
});

describe('csv and key rings', () => {
    it('splits, trims and drops blank members', () => {
        expect(csv().schema.parse(' a, b ,, c,')).toEqual(['a', 'b', 'c']);
    });

    it('is the empty list when unset', () => {
        expect(csv().schema.parse(undefined)).toEqual([]);
    });

    it('takes its default when unset', () => {
        const field = csv({ default: ['a', 'b'] });
        expect(field.schema.parse(undefined)).toEqual(['a', 'b']);
        expect(field.schema.parse('c')).toEqual(['c']);
    });

    it('normalises each member when asked', () => {
        expect(csv({ case: 'lower' }).schema.parse('IT, DE')).toEqual(['it', 'de']);
    });

    it('reads a key ring newest first and marks it sensitive', () => {
        const field = keyRing();

        expect(field.schema.parse('new,old')).toEqual(['new', 'old']);
        expect(field.sensitive).toBe(true);
    });

    it('reads the keys newest first, and a written prefix changes nothing', () => {
        const ring = versionedKeyRing().schema.parse('v2:new,old');

        expect(ring.map((entry) => entry.key)).toEqual(['new', 'old']);
        expect(ring).toEqual(versionedKeyRing().schema.parse('new,old'));
    });
});

describe('timeZone', () => {
    const field = timeZone({ required: { minLength: 1 } });

    it('stores the canonical spelling of a zone name', () => {
        expect(field.schema.parse('europe/rome')).toBe('Europe/Rome');
        expect(field.schema.parse(' UTC ')).toBe('UTC');
    });

    it.each(['+01:00', '-0500', 'Mars/Olympus', 'Rome'])('refuses %s', (raw) => {
        expect(field.schema.safeParse(raw).success).toBe(false);
    });

    it('is unset when blank, and takes a default when it has one', () => {
        expect(field.schema.parse('  ')).toBeUndefined();
        expect(timeZone({ default: 'UTC' }).schema.parse(undefined)).toBe('UTC');
    });
});

describe('currency', () => {
    it('stores the upper-case code, whatever the case it was written in', () => {
        expect(currency().schema.parse('eur')).toBe('EUR');
        expect(currency().schema.parse(' JPY ')).toBe('JPY');
    });

    it('accepts a current code Node does not list', () => {
        expect(currency().schema.parse('ved')).toBe('VED');
    });

    it.each(['EURO', 'E1R', 'XYZ', 'HRK', 'ANG', '€'])('refuses %s', (raw) => {
        expect(currency().schema.safeParse(raw).success).toBe(false);
    });

    it('is unset when blank, and takes a default when it has one', () => {
        expect(currency().schema.parse('  ')).toBeUndefined();
        expect(currency({ default: 'EUR' }).schema.parse(undefined)).toBe('EUR');
    });
});

describe('country', () => {
    it('upper-cases and trims a two-letter code', () => {
        expect(country().schema.parse('it')).toBe('IT');
        expect(country().schema.parse(' it ')).toBe('IT');
    });

    it.each(['Italy', 'I1', 'ITA', 'I'])('refuses %s: not two letters', (raw) => {
        expect(country().schema.safeParse(raw).success).toBe(false);
    });

    it('reads a blank value as unset', () => {
        expect(country().schema.parse('  ')).toBeUndefined();
    });
});

describe('countries', () => {
    it('upper-cases and trims every member', () => {
        expect(countries().schema.parse('it, fr')).toEqual(['IT', 'FR']);
    });

    it('refuses the list when one member is not two letters', () => {
        expect(countries().schema.safeParse('it,ITA').success).toBe(false);
    });

    it('reads an unset value as the empty list', () => {
        expect(countries().schema.parse(undefined)).toEqual([]);
    });
});

describe('ints', () => {
    const field = ints({ default: [3, 6] });

    it('reads every member as a number', () => {
        expect(field.schema.parse(' 3, 6 ')).toEqual([3, 6]);
    });

    it('takes the default when unset or blank', () => {
        expect(field.schema.parse(undefined)).toEqual([3, 6]);
        expect(field.schema.parse('  ')).toEqual([3, 6]);
    });

    it('reads 0 alone as the empty list', () => {
        expect(field.schema.parse('0')).toEqual([]);
    });

    it.each(['6,3', '3,3', '3,x', '0,3', '-1', '1.5'])('refuses %s', (raw) => {
        expect(field.schema.safeParse(raw).success).toBe(false);
    });
});

describe('locale', () => {
    it('stores the canonical spelling of a tag', () => {
        expect(locale().schema.parse(' pt-br ')).toBe('pt-BR');
    });

    it.each(['en-a', 'en_US', 'e'])('refuses %s: not a BCP 47 tag', (raw) => {
        expect(locale().schema.safeParse(raw).success).toBe(false);
    });

    it('reads a blank value as unset', () => {
        expect(locale().schema.parse('  ')).toBeUndefined();
    });
});

describe('locales', () => {
    it('canonicalises and trims every member', () => {
        expect(locales().schema.parse('en, pt-br,ZH-hant-tw')).toEqual([
            'en',
            'pt-BR',
            'zh-Hant-TW'
        ]);
    });

    it('refuses the list when one member is malformed', () => {
        expect(locales().schema.safeParse('en,en_US').success).toBe(false);
    });

    it('reads an unset value as the empty list', () => {
        expect(locales().schema.parse(undefined)).toEqual([]);
    });
});
