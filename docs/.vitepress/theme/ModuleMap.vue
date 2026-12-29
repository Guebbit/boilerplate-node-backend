<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { withBase } from 'vitepress';

/**
 * The click on the module map of `docs/modules/start.md`. The floors themselves are the slot:
 * plain HTML written by `scripts/docs/module-map.ts`, complete without this script.
 */

/** The picked module and its neighbours, read off its button's data attributes. */
interface Picked {
    name: string;
    uses: string[];
    usedBy: string[];
}

/** The element around the map; the buttons are found inside it. */
const root = ref<HTMLElement>();

/** Whether the script runs: until then the buttons are disabled and nothing invites a click. */
const ready = ref(false);

/** The module being looked at, if any. */
const picked = ref<Picked>();

/** Every module's button. */
const chips = (): HTMLButtonElement[] => [
    ...(root.value?.querySelectorAll<HTMLButtonElement>('button[data-module]') ?? [])
];

/** The module names in a space-separated data attribute. */
const names = (list = ''): string[] => list.split(' ').filter(Boolean);

/**
 * Picks a module, or clears the pick when it is already picked or no name is given. The slot is
 * static to Vue, so its buttons are marked by hand.
 */
const pick = (name?: string): void => {
    const all = chips();
    const chosen =
        name === picked.value?.name ? undefined : all.find((chip) => chip.dataset.module === name);
    const uses = names(chosen?.dataset.uses);
    const usedBy = names(chosen?.dataset.usedBy);
    picked.value = chosen && { name: name ?? '', uses, usedBy };
    for (const chip of all) {
        const module = chip.dataset.module ?? '';
        chip.classList.toggle('mm-me', chip === chosen);
        chip.classList.toggle('mm-uses', uses.includes(module));
        chip.classList.toggle('mm-by', usedBy.includes(module));
        chip.setAttribute('aria-pressed', String(chip === chosen));
    }
};

/**
 * Escape clears the pick. "Open its page" goes with it, so a focus that was on the link moves to
 * the button that was picked.
 */
const onEscape = (event: KeyboardEvent): void => {
    const chip = chips().find((each) => each.dataset.module === picked.value?.name);
    pick();
    if (event.target instanceof HTMLAnchorElement) chip?.focus();
};

/** One listener for every button. */
const onClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const chip = event.target.closest<HTMLButtonElement>('button[data-module]');
    if (chip) pick(chip.dataset.module);
};

onMounted(() => {
    for (const chip of chips()) {
        chip.disabled = false;
        chip.setAttribute('aria-pressed', 'false');
    }
    ready.value = true;
});
</script>

<template>
    <div
        ref="root"
        class="module-map"
        :class="{ 'mm-picked': picked }"
        @click="onClick"
        @keydown.esc="onEscape"
    >
        <div class="mm-panel">
            <p role="status">
                <template v-if="picked">
                    <strong>{{ picked.name }}</strong>
                    <span class="mm-count-uses">
                        ↓ uses {{ picked.uses.length
                        }}<span v-if="picked.uses.length" class="visually-hidden"
                            >: {{ picked.uses.join(', ') }}</span
                        >
                    </span>
                    <span class="mm-count-by">
                        ↑ used by {{ picked.usedBy.length
                        }}<span v-if="picked.usedBy.length" class="visually-hidden"
                            >: {{ picked.usedBy.join(', ') }}</span
                        >
                    </span>
                </template>
                <template v-else>
                    A module may use its own floor and the floors below it, never one above.
                    <template v-if="ready"
                        >Pick a module to see what it uses and what uses it.</template
                    >
                </template>
            </p>
            <a v-if="picked" :href="withBase(`/modules/${picked.name}.html`)">Open its page</a>
        </div>
        <slot />
    </div>
</template>
