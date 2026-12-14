---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Static_Code_Shape_Quality_Auditing
---

```mermaid
graph LR
    K8s_Drill_Traffic_Generator_Worker_Outbox_Runtime_Loop["K8s Drill Traffic Generator & Worker/Outbox Runtime Loop"]
    K8s_Drill_Pod_Exit_Verification_Outbox_Announce_Path["K8s Drill Pod-Exit Verification & Outbox Announce Path"]
    Static_Code_Shape_Quality_Audit_Tooling["Static Code-Shape & Quality Audit Tooling"]
    K8s_Drill_Traffic_Generator_Worker_Outbox_Runtime_Loop -- "Drill traffic drives the transactional announce path under rolling restart" --> K8s_Drill_Pod_Exit_Verification_Outbox_Announce_Path
    Static_Code_Shape_Quality_Audit_Tooling -- "Build-time audit enforces architectural invariants on the outbox relay loop" --> K8s_Drill_Traffic_Generator_Worker_Outbox_Runtime_Loop
    Static_Code_Shape_Quality_Audit_Tooling -- "Build-time audit enforces invariants on the announce path and permission-rule evaluation" --> K8s_Drill_Pod_Exit_Verification_Outbox_Announce_Path
```

## Details

The repository's static-analysis and code-shape audit tooling: custom ESLint rules enforcing architectural invariants (persistence behind repository, no hardcoded user text, controller chains must catch), shallow-candidate detection for code-shape audits, rate-limit budget generation, the mutation baseline/report type model and baseline checker, and k8s drill traffic/exit checks.

### K8s Drill Traffic Generator & Worker/Outbox Runtime Loop
The drill's steady-traffic generation loop (startTraffic.loop) that drives concurrent requests against the edge during a rolling restart, the worker-process graceful stop path (worker-process.stop / createStop), the outbox dispatch loop (claim, dispatch, relayOne, markPublished, markFailed, enqueueOutboxEvent, isDomainEventName), and permission-set resolution (setsByName). This group represents the in-flight side of the drill: generating load, draining the worker, and the outbox relay that must keep publishing during the restart.

**Related Classes/Methods**:

- `k8s.drill.startTraffic.loop`:171-180
- `src.kernel.outbox.claim`:226-254
- `src.kernel.permissions.setsByName`

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.startTraffic.loop` (L171-L180) - Class
  - `k8s.drill.startTraffic.loop.then() callback` (L178-L178) - Function
- `src/app/worker-process.ts`
  - `src.app.worker-process.stop` (L104-L110) - Class
  - `src.app.worker-process.stop.createStop() callback` (L105-L105) - Function
- `src/kernel/outbox.ts`
  - `src.kernel.outbox.enqueueOutboxEvent` (L161-L173) - Class
  - `src.kernel.outbox.enqueueOutboxEvent.then() callback` (L173-L173) - Function
  - `src.kernel.outbox.claim` (L226-L254) - Class
  - `src.kernel.outbox.claim.then() callback` (L253-L253) - Function
  - `src.kernel.outbox.isDomainEventName` (L257-L258) - Class
  - `src.kernel.outbox.isDomainEventName.DOMAIN_EVENT_NAMES.some() callback` (L258-L258) - Function
  - `src.kernel.outbox.dispatch` (L270-L288) - Class
  - `src.kernel.outbox.dispatch.then() callback` (L286-L286) - Function
  - `src.kernel.outbox.markPublished` (L305-L319) - Class
  - `src.kernel.outbox.markPublished.then() callback` (L315-L319) - Function
  - `src.kernel.outbox.markFailed` (L329-L372) - Class
  - `src.kernel.outbox.markFailed.then() callback` (L352-L371) - Function
  - `src.kernel.outbox.markFailed.then() callback.then() callback` (L370-L370) - Function
  - `src.kernel.outbox.relayOne` (L375-L383) - Class
  - `src.kernel.outbox.relayOne.then() callback` (L376-L383) - Function
  - `src.kernel.outbox.relayOne.then() callback.then() callback` (L378-L381) - Function
  - `src.kernel.outbox.relayOutbox.outcomes` (L419-L419) - Class
  - `src.kernel.outbox.relayOutbox.outcomes.heads.map() callback` (L419-L419) - Function
  - `src.kernel.outbox.relayOutbox.outcomes.every() callback` (L422-L422) - Function
- `src/kernel/permissions.ts`
  - `src.kernel.permissions.setsByName` (L329-L329) - Class
  - `src.kernel.permissions.setsByName.PERMISSION_SETS.map() callback` (L329-L329) - Function

### K8s Drill Pod-Exit Verification & Outbox Announce Path
The drill's verification of old-pod behavior during a rolling restart — checkOldPods.badExit inspects exit codes, forced-exit log lines, and endpoint-drain timing — together with the outbox announce path (announceInTransaction, announceWithin) that must complete within a transaction, permission rule evaluation (holdsEveryDeclaredRule), the zonedStartOfDay time primitive, and operator-identity resolution. This group represents the assertion side of the drill plus the transactional outbox announce and rule-holding checks.

**Related Classes/Methods**:

- `k8s.drill.checkOldPods.badExit`
- `src.kernel.outbox.announceInTransaction`:517-524
- `src.kernel.permissions.holdsEveryDeclaredRule`:695-706
- `src.domain-primitives.time.zonedStartOfDay`:144-166

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.checkOldPods.badExit` (L265-L265) - Class
  - `k8s.drill.checkOldPods.badExit.map() callback` (L265-L265) - Function
  - `k8s.drill.checkOldPods.badExit.rows.filter() callback` (L265-L265) - Function
- `src/domain-primitives/time.ts`
  - `src.domain-primitives.time.zonedStartOfDay` (L144-L166) - Class
  - `src.domain-primitives.time.zonedStartOfDay.toSorted() callback` (L163-L163) - Function
  - `src.domain-primitives.time.zonedStartOfDay.find() callback` (L164-L164) - Function
- `src/kernel/outbox.ts`
  - `src.kernel.outbox.announceWithin` (L496-L504) - Class
  - `src.kernel.outbox.announceWithin.then() callback` (L501-L504) - Function
  - `src.kernel.outbox.announceWithin.then() callback.then() callback` (L503-L503) - Function
  - `src.kernel.outbox.announceInTransaction` (L517-L524) - Class
  - `src.kernel.outbox.announceInTransaction.withTransaction() callback` (L521-L521) - Function
  - `src.kernel.outbox.announceInTransaction.then() callback` (L521-L524) - Function
- `src/kernel/permissions.ts`
  - `src.kernel.permissions.holdsEveryDeclaredRule` (L695-L706) - Class
  - `src.kernel.permissions.holdsEveryDeclaredRule.declared.every() callback` (L705-L705) - Function
- `src/modules/notes/services/transition.ts`
  - `src.modules.notes.services.transition.writeMove` (L92-L119) - Class
  - `src.modules.notes.services.transition.writeMove.announceInTransaction() callback` (L106-L114) - Function
  - `src.modules.notes.services.transition.writeMove.then() callback` (L115-L118) - Function
- `src/modules/site/services/operator-identity.ts`
  - `src.modules.site.services.operator-identity.operatorIdentityIfSet` (L69-L72) - Class
  - `src.modules.site.services.operator-identity.operatorIdentityIfSet.REQUIRED.every() callback` (L71-L71) - Function
  - `src.modules.site.services.operator-identity.requireOperator` (L79-L88) - Class
  - `src.modules.site.services.operator-identity.requireOperator.<function>` (L81-L88) - Function
  - `src.modules.site.services.operator-identity.requireOperator.<function>.REQUIRED.filter() callback` (L85-L85) - Function
  - `src.modules.site.services.operator-identity.requireOperator.<function>.map() callback` (L86-L86) - Function

### Static Code-Shape & Quality Audit Tooling
The core of the subsystem — the static-analysis and code-shape audit tooling. It comprises the custom ESLint rules enforcing architectural invariants (noPersistenceImports, noHardcodedUserText, controller-chain-must-catch), the shallow-candidate detector built on the TypeScript checker, the rate-limit budget table generator, and the per-file mutation-testing ratchet (the MutationBaseline / MutationReport / FileComparison type model plus the check-baseline CLI and sharded run-shards / mutate-scope Stryker orchestration). This is the largest group (26 leaf clusters, 92 symbols, 20 files) and is the primary quality gate surface of the subsystem.

**Related Classes/Methods**:

- `scripts.eslint.no-persistence-imports.noPersistenceImports`:59-122
- `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText`:32-84

**Source Files:**

- `scripts/audit/code-shape/scripts/shallow-candidates.ts`
  - `scripts.audit.code-shape.scripts.shallow-candidates.forwardTarget.own.declared.parameters.map() callback` (L409-L412) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.forwardTarget.own` (L409-L413) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.optionalNeverPassed` (L431-L442) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.optionalNeverPassed.declared.parameters.filter() callback` (L436-L439) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.optionalNeverPassed.map() callback` (L441-L441) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.publishedFiles.queue` (L564-L564) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.publishedFiles.queue.filter() callback` (L564-L564) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.smallAndRare.functions.filter() callback` (L786-L786) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.lazyFiles.files.filter() callback` (L794-L797) - Function
- `scripts/docs/generate-rate-limit-budgets.ts`
  - `scripts.docs.generate-rate-limit-budgets.rows` (L37-L42) - Class
  - `scripts.docs.generate-rate-limit-budgets.rows.enabledModules.flatMap() callback` (L38-L39) - Function
  - `scripts.docs.generate-rate-limit-budgets.rows.enabledModules.flatMap() callback.map() callback` (L39-L39) - Function
  - `scripts.docs.generate-rate-limit-budgets.rows.INFRASTRUCTURE_RATE_LIMITS.map() callback` (L41-L41) - Function
- `scripts/eslint/controller-chain-must-catch.ts`
  - `scripts.eslint.controller-chain-must-catch.controllerChainMustCatch.create.CallExpression.parents` (L146-L148) - Class
  - `scripts.eslint.controller-chain-must-catch.controllerChainMustCatch.create.CallExpression.parents.map() callback` (L147-L147) - Function
- `scripts/eslint/no-hardcoded-user-text.ts`
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText` (L32-L84) - Class
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText.create` (L44-L83) - Method
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText.create.CallExpression` (L46-L81) - Method
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText.create.CallExpression.errors` (L51-L54) - Class
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText.create.CallExpression.errors.node.arguments.find() callback` (L52-L53) - Function
- `scripts/eslint/no-persistence-imports.ts`
  - `scripts.eslint.no-persistence-imports.RuleOptions` (L20-L25) - Interface
  - `scripts.eslint.no-persistence-imports.noPersistenceImports` (L59-L122) - Class
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create` (L91-L121) - Method
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create.ImportDeclaration` (L97-L119) - Method
- `scripts/mutation/baseline.ts`
  - `scripts.mutation.baseline.MutationReport` (L41-L44) - Interface
  - `scripts.mutation.baseline.MutationBaseline` (L47-L52) - Interface
  - `scripts.mutation.baseline.FileComparison` (L58-L67) - Interface
  - `scripts.mutation.baseline.scoresFromReport.killed` (L97-L97) - Class
  - `scripts.mutation.baseline.scoresFromReport.killed.scored.filter() callback` (L97-L97) - Function
  - `scripts.mutation.baseline.formatRegressions.lines` (L287-L290) - Class
  - `scripts.mutation.baseline.formatRegressions.lines.regressed.map() callback` (L288-L289) - Function
- `scripts/mutation/check-baseline.ts`
  - `scripts.mutation.check-baseline.printProgress` (L105-L118) - Class
  - `scripts.mutation.check-baseline.printProgress.comparisons.filter() callback` (L113-L113) - Function
  - `scripts.mutation.check-baseline.map() callback` (L162-L162) - Function
  - `scripts.mutation.check-baseline.counts.held.comparisons.filter() callback` (L177-L177) - Function
  - `scripts.mutation.check-baseline.counts.improved.comparisons.filter() callback` (L178-L178) - Function
  - `scripts.mutation.check-baseline.counts.added.comparisons.filter() callback` (L179-L179) - Function
  - `scripts.mutation.check-baseline.counts.removed.comparisons.filter() callback` (L180-L180) - Function
  - `scripts.mutation.check-baseline.comparisons.filter() callback` (L186-L186) - Function
- `scripts/mutation/ci/cli.ts`
  - `scripts.mutation.ci.cli.readFinished.shards` (L158-L160) - Class
  - `scripts.mutation.ci.cli.readFinished.shards.plans.flatMap() callback` (L159-L159) - Function
  - `scripts.mutation.ci.cli.readFinished.shards.plans.flatMap() callback.each.map() callback` (L159-L159) - Function
  - `scripts.mutation.ci.cli.weakest` (L202-L204) - Class
  - `scripts.mutation.ci.cli.merge.weakest.toSorted() callback` (L203-L203) - Function
- `scripts/mutation/ci/merge.ts`
  - `scripts.mutation.ci.merge.mergeReports.files` (L207-L222) - Class
  - `scripts.mutation.ci.merge.mergeReports.files.filter() callback` (L209-L209) - Function
  - `scripts.mutation.ci.merge.mergeReports.files.map() callback` (L210-L221) - Function
  - `scripts.mutation.ci.merge.mergeReports.files.map() callback.mutants.map() callback` (L214-L219) - Function
  - `scripts.mutation.ci.merge.formatSummary.mutantCount` (L311-L311) - Class
  - `scripts.mutation.ci.merge.formatSummary.mutantCount.reduce() callback` (L311-L311) - Function
  - `scripts.mutation.ci.merge.tally` (L355-L369) - Class
  - `scripts.mutation.ci.merge.tally.flatMap() callback` (L359-L359) - Function
  - `scripts.mutation.ci.merge.tally.count` (L362-L363) - Class
  - `scripts.mutation.ci.merge.tally.count.statuses.reduce() callback` (L363-L363) - Function
- `scripts/mutation/ci/waves.ts`
  - `scripts.mutation.ci.waves.ScopeFile` (L43-L50) - Interface
  - `scripts.mutation.ci.waves.Unit` (L53-L56) - Interface
- `scripts/mutation/github-artifacts.ts`
  - `scripts.mutation.github-artifacts.newestReport.named` (L52-L52) - Class
  - `scripts.mutation.github-artifacts.newestReport.named.artifacts.filter() callback` (L52-L52) - Function
- `scripts/mutation/local-policy.ts`
  - `scripts.mutation.local-policy.selectShards.outstanding` (L49-L49) - Class
  - `scripts.mutation.local-policy.selectShards.outstanding.asked.filter() callback` (L49-L49) - Function
  - `scripts.mutation.local-policy.selectShards.outstanding.asked.filter() callback.done.every() callback` (L49-L49) - Function
- `scripts/mutation/mutate-scope.ts`
  - `scripts.mutation.mutate-scope.StrykerConfig` (L21-L24) - Interface
  - `scripts.mutation.mutate-scope.isMutable.exclude` (L45-L47) - Class
  - `scripts.mutation.mutate-scope.isMutable.exclude.patterns.filter() callback` (L46-L46) - Function
  - `scripts.mutation.mutate-scope.isMutable.exclude.map() callback` (L47-L47) - Function
  - `scripts.mutation.mutate-scope.isMutable.exclude.every() callback` (L52-L52) - Function
- `scripts/mutation/pull-report.ts`
  - `scripts.mutation.pull-report.missingMessage.newest` (L110-L114) - Class
  - `scripts.mutation.pull-report.missingMessage.newest.named.map() callback` (L112-L112) - Function
- `scripts/mutation/run-shards.ts`
  - `scripts.mutation.run-shards.completed` (L77-L77) - Class
  - `scripts.mutation.run-shards.completed.filter() callback` (L77-L77) - Function
  - `scripts.mutation.run-shards.completed.shards.map() callback` (L77-L77) - Function
  - `scripts.mutation.run-shards.runShard.written` (L136-L136) - Class
  - `scripts.mutation.run-shards.runShard.written.catch() callback` (L136-L136) - Function
  - `scripts.mutation.run-shards.then() callback` (L219-L219) - Function
- `scripts/mutation/stryker-run.ts`
  - `scripts.mutation.stryker-run.StrykerOutcome` (L81-L86) - Interface
  - `scripts.mutation.stryker-run.runStryker.passedConcurrency` (L106-L106) - Class
  - `scripts.mutation.stryker-run.runStryker.passedConcurrency.args.some() callback` (L106-L106) - Function
- `scripts/pairing/audit-twin.ts`
  - `scripts.pairing.audit-twin.AuditTwinProblem` (L22-L27) - Interface
  - `scripts.pairing.audit-twin.comparableText` (L35-L39) - Class
  - `scripts.pairing.audit-twin.comparableText.filter() callback` (L38-L38) - Function
  - `scripts.pairing.audit-twin.compareAuditTwin` (L48-L61) - Class
  - `scripts.pairing.audit-twin.compareAuditTwin.AUDIT_TWIN_FILES.flatMap() callback` (L52-L61) - Function
  - `scripts.pairing.audit-twin.formatAuditTwinProblems` (L70-L79) - Class
  - `scripts.pairing.audit-twin.formatAuditTwinProblems.problems.map() callback` (L77-L77) - Function
- `scripts/pairing/spec-identity.ts`
  - `scripts.pairing.spec-identity.SharedFile` (L33-L38) - Interface
  - `scripts.pairing.spec-identity.SpecComparison` (L129-L140) - Interface
  - `scripts.pairing.spec-identity.sharedFileProblems` (L194-L195) - Class
  - `scripts.pairing.spec-identity.sharedFileProblems.comparisons.filter() callback` (L195-L195) - Function
- `scripts/pairing/sync-to-frontend.ts`
  - `scripts.pairing.sync-to-frontend.of` (L149-L149) - Class
  - `scripts.pairing.sync-to-frontend.of.outcomes.filter() callback` (L149-L149) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.resolveRateLimits` (L885-L886) - Class
  - `src.kernel.registry.resolveRateLimits.appModules.flatMap() callback` (L886-L886) - Function
