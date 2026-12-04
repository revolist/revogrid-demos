<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { calendarField } from '../../../shared/ui-calendar-field';
const props = defineProps<{
  label: string;
  value: string;
  max: string;
  disabled: boolean;
}>();
const emit = defineEmits<{ change: [value: string] }>();
const host = ref<HTMLElement>();
let field: ReturnType<typeof calendarField> | undefined;
const sync = () => {
  if (!field) return;
  field.value = props.value;
  field.max = props.max;
  field.disabled = props.disabled;
};
const change = () => {
  if (field) emit('change', field.value);
};
onMounted(() => {
  field = calendarField(props.label, props.value);
  sync();
  field.addEventListener('change', change);
  host.value?.append(field);
});
watch(() => [props.value, props.max, props.disabled], sync);
onBeforeUnmount(() => {
  field?.removeEventListener('change', change);
  field?.remove();
});
</script>
<template><span ref="host"></span></template>
