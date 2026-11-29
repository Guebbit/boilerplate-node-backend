/**
 * @module
 * Which collected mail templates belong to which side of the shop line, so the core suite
 * (`tests/unit/infrastructure/adapters/mailer-templates.test.ts`) and the shop suite
 * (`tests/unit/infrastructure/adapters/mailer-templates-shop.test.ts`) each hold exactly their
 * own to the "every template has a fixture" census, and neither needs the other's builders.
 */
import { registeredTemplateNames } from '@infrastructure/adapters/mailer';
import { readAllModuleDescriptors, tierOf } from '../../scripts/docs/module-descriptor';
import { MODULES_ROOT } from '../../scripts/modules-on-disk';

/**
 * The collected template names owned by the `core` side (every module that is not `tier:shop`) or
 * the `shop` side. A name is `<module>.<template>`, so its owner is the part before the dot.
 * @param side - which half of the collection to answer
 */
export const templatesOf = (side: 'core' | 'shop'): string[] => {
    const tiers = Object.fromEntries(
        Object.entries(readAllModuleDescriptors(MODULES_ROOT)).map(([module, descriptor]) => [
            module,
            tierOf(descriptor)
        ])
    );
    return registeredTemplateNames().filter(
        (name) => (tiers[name.split('.', 1)[0]] === 'shop') === (side === 'shop')
    );
};
