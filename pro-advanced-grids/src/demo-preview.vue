<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, useSlots } from 'vue';
import { mountAdvancedGrid, type WorkbenchHeaderSlots } from './demo-entry';

const props = defineProps<{
  exampleId: string;
  headerSlots?: boolean;
  headerTitle?: string;
  showSummary?: boolean;
}>();
const emit = defineEmits<{ headerSlotsReady: [slots: WorkbenchHeaderSlots] }>();
const slots = useSlots();
const host = ref<HTMLElement>();
const headerTargets = shallowRef<WorkbenchHeaderSlots>();
let dispose: (() => void) | undefined;

onMounted(() => {
  if (!host.value) return;
  const useHeaderSlots =
    props.headerSlots ||
    slots['header-title-suffix'] ||
    slots['header-actions'];
  dispose = mountAdvancedGrid(
    host.value,
    props.exampleId,
    useHeaderSlots ||
      props.headerTitle !== undefined ||
      props.showSummary !== undefined
      ? {
          title: props.headerTitle,
          showSummary: props.showSummary,
          onHeaderSlotsReady: (targets) => {
            headerTargets.value = targets;
            emit('headerSlotsReady', targets);
          },
        }
      : undefined,
  );
});
onUnmounted(() => dispose?.());
</script>

<template>
  <div ref="host" class="workbench-host"></div>
  <Teleport
    v-if="headerTargets && slots['header-title-suffix']"
    :to="headerTargets.titleSuffix"
  >
    <slot name="header-title-suffix" />
  </Teleport>
  <Teleport
    v-if="headerTargets && slots['header-actions']"
    :to="headerTargets.actions"
  >
    <slot name="header-actions" />
  </Teleport>
</template>
