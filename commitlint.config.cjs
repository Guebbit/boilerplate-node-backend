module.exports = {
    extends: ['@commitlint/config-conventional'],
    // Dependabot writes "build(deps): Bump …" or "bump …", with no option for the verb, and lines over 100 characters.
    // https://commitlint.js.org/reference/configuration.html (ignores)
    ignores: [(message) => /^build\(deps(?:-dev)?\): [Bb]ump /.test(message)]
};
