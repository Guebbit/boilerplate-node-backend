module.exports = {
    extends: ['@commitlint/config-conventional'],
    // Dependabot writes "build(deps): Bump …" and has no option for the verb's case.
    // https://commitlint.js.org/reference/configuration.html (ignores)
    ignores: [(message) => /^build\(deps(?:-dev)?\): Bump /.test(message)]
};
