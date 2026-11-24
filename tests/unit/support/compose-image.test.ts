import { composeImage } from '@tests/compose-image';

describe('composeImage', () => {
    it('reads a service image from the base file, tag and digest together', () => {
        expect(composeImage('compose.yaml', 'cache')).toMatch(
            /^docker\.io\/library\/redis:[\w.-]+@sha256:[0-9a-f]{64}$/u
        );
    });

    it('reads a service that only the development overlay defines', () => {
        expect(composeImage('compose.override.yaml', 'queue')).toMatch(
            /^docker\.io\/library\/rabbitmq:[\w.-]*management[\w.-]*@sha256:[0-9a-f]{64}$/u
        );
    });

    it('throws for a service the file does not have', () => {
        expect(() => composeImage('compose.yaml', 'no-such-service')).toThrow(
            /no image for the service "no-such-service"/u
        );
    });
});
