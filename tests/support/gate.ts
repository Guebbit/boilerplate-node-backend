/**
 * @module
 * A promise a test settles by hand, to hold one step of a request while another request lands.
 */

/** A promise someone else settles. */
export const gate = () => {
    const opener = { open: () => undefined };
    const promise = new Promise<undefined>((resolve) => {
        opener.open = () => {
            resolve(undefined);
        };
    });
    return { promise, open: () => opener.open() };
};

/**
 * A gate for one call: `after` wraps a real function so its answer is handed back only once
 * `release` is called (`reached` says the real function has finished), and `before` holds the call
 * itself (`reached` says it was made).
 */
export const gated = () => {
    const released = gate();
    const reached = gate();
    return {
        reached: reached.promise,
        release: released.open,
        before:
            <TArgs extends unknown[], TResult>(real: (...args: TArgs) => Promise<TResult>) =>
            (...args: TArgs): Promise<TResult> => {
                reached.open();
                return released.promise.then(() => real(...args));
            },
        after:
            <TArgs extends unknown[], TResult>(real: (...args: TArgs) => Promise<TResult>) =>
            (...args: TArgs): Promise<TResult> =>
                real(...args).then((result) => {
                    reached.open();
                    return released.promise.then(() => result);
                })
    };
};
