/**
 * @module
 * Reading `GET /notifications/stream`, the endless SSE response, as far as a test needs: the
 * contract test and the isolation sweep both open it this way.
 */
import type { IncomingMessage } from 'node:http';
import { api } from '@tests/http';
import { setCookie } from '@tests/cookies';
import { createUser, PLAIN_PASSWORD } from '@modules/users/tests/factories';

/**
 * Reads an endless SSE response until a frame naming `event` arrives, then hangs up. `onOpen` runs
 * once the headers are in, which is the moment the stream is registered — so a notification
 * written from it is one the stream must deliver.
 */
export const untilEvent =
    (event: string, onOpen: () => Promise<unknown>) =>
    (response: unknown, callback: (error: Error | null, body: string) => void) => {
        // supertest hands its raw response over as `unknown`; it is the node stream.
        const stream = response as IncomingMessage;
        let text = '';
        let settled = false;
        const finish = () => {
            if (settled) return;
            settled = true;
            callback(null, text);
        };
        stream.on('data', (chunk: Buffer) => {
            text += chunk.toString();
            if (text.includes(`event: ${event}`) && text.endsWith('\n\n')) stream.destroy();
        });
        stream.on('close', finish);
        stream.on('end', finish);
        // A rejected opener ends the response the way a dropped connection would, with the error.
        onOpen().catch((error: unknown) => {
            if (settled) return;
            settled = true;
            callback(error instanceof Error ? error : new Error(String(error)), text);
        });
    };

/** The `jwt` session cookie a real login sets — the only credential `EventSource` can carry. */
export const sessionCookie = async (identity: { email: string; username: string }) => {
    const user = await createUser(identity, 'customer');
    const login = await api()
        .post('/account/login')
        .send({ email: user.email, password: PLAIN_PASSWORD });
    return {
        user,
        cookie: `__Host-session=${/^__Host-session=([^;]+)/.exec(setCookie(login, '__Host-session') ?? '')?.[1] ?? ''}`
    };
};
