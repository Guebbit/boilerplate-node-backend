/**
 * `registerDoubles` and the generated list of module doubles it calls first.
 *
 * `scenario-registry.test.ts` only checks the text the generator writes. This is the other half:
 * what `registerDoubles` does with that list, with the list replaced by one fake module's double.
 *
 * The suite's own setup has already loaded the real `register.ts`, so the modules are loaded again
 * here, after the generated list is replaced.
 */
import type { MailTransportAdapter } from '@infrastructure/adapters/mail-transports';

/** The order things were registered in, by what registered them. */
let calls: string[] = [];

/** The module doubles' spy, and what the fake module's double does when it is set. */
const registerModuleDoubles = jest.fn<undefined, []>();

/**
 * Loads `register.ts` afresh with the generated list replaced, and with every mail transport
 * registration noted in `calls`.
 */
const loadDoubles = async () => {
    jest.resetModules();
    calls = [];
    registerModuleDoubles.mockReset().mockImplementation(() => {
        calls.push('module doubles');
        return undefined;
    });
    jest.doMock('@scenarios/support/doubles/modules.generated', () => ({
        __esModule: true,
        registerModuleDoubles
    }));
    jest.doMock('@infrastructure/adapters/mail-transports', () => {
        const actual = jest.requireActual<
            typeof import('@infrastructure/adapters/mail-transports')
        >('@infrastructure/adapters/mail-transports');
        return {
            ...actual,
            __esModule: true,
            registerMailTransport: (name: string, transport: MailTransportAdapter) => {
                calls.push(`mail ${name}`);
                actual.registerMailTransport(name, transport);
            }
        };
    });
    const [{ registerDoubles }, mailTransports, { setEnvironment }] = await Promise.all([
        import('@scenarios/support/doubles/register'),
        import('@infrastructure/adapters/mail-transports'),
        import('@tests/environment')
    ]);
    return { registerDoubles, mailTransports, setEnvironment };
};

describe('registerDoubles', () => {
    it('calls the module doubles once, before the mail transports', async () => {
        const { registerDoubles } = await loadDoubles();

        registerDoubles();

        expect(registerModuleDoubles).toHaveBeenCalledTimes(1);
        expect(calls.indexOf('module doubles')).toBe(0);
        expect(calls).toEqual(expect.arrayContaining(['mail log', 'mail outbox']));
    });

    it('puts what a module’s double registers where the application resolves it', async () => {
        const { registerDoubles, mailTransports, setEnvironment } = await loadDoubles();
        const transport: MailTransportAdapter = {
            delivers: () => false,
            send: () => Promise.resolve(undefined)
        };
        registerModuleDoubles.mockImplementation(() => {
            mailTransports.registerMailTransport('fake-module', transport);
            return undefined;
        });
        setEnvironment({ NODE_MAIL_TRANSPORT: 'fake-module' });

        registerDoubles();

        expect(mailTransports.resolveMailTransport()).toBe(transport);
    });
});
