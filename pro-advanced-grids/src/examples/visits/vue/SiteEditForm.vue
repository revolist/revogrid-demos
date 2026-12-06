<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { computed, ref } from 'vue';
import { Checkbox, DialogActionFooter, Dropdown, RadioGroup } from '@revolist/ui/vue';
import { facilityManagers } from '../data/facility-fixtures';
import {
  services,
  kitchenError,
  type Kitchen,
  type Service,
} from '../visit-model';
import { serviceKeys } from '../visit-projection';
import { visitDate } from '../visit-display';
import { createSiteDraft, siteDraftValue } from '../visit-site-editor';
import SiteDateField from './SiteDateField.vue';
const props = defineProps<{
  site?: Kitchen;
  sites: Kitchen[];
  nextId: number;
}>();
const emit = defineEmits<{ save: [site: Kitchen]; cancel: []; remove: [] }>();
const draft = ref(createSiteDraft(props.site));
const error = ref('');
const managers = [
  { value: '', label: 'Pick a manager' },
  ...facilityManagers.map((value) => ({ value, label: value })),
];
const volumeOptions = [
  { value: 'high', label: 'High activity' },
  { value: 'moderate', label: 'Moderate activity' },
];
const selected = computed(() => new Set(draft.value.services));
function toggle(key: Service, checked: boolean) {
  draft.value.services = checked
    ? [...draft.value.services, key]
    : draft.value.services.filter((value) => value !== key);
}
function submit() {
  const site = siteDraftValue(
    draft.value,
    props.site?.id ?? props.nextId,
    props.site,
  );
  const message = kitchenError(site, props.sites, facilityManagers);
  if (message) {
    error.value = message;
    return;
  }
  emit('save', site);
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2>{{ site ? 'Edit Site' : 'Add Site' }}</h2>
    <div class="visit-book-editor visit-kitchen-editor">
      <p class="visit-book-description">
        {{
          site ? site.label : 'Joins the plan on the last-done dates you set.'
        }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input v-rv-control
          v-model="draft.label"
          class="rv-control"
          aria-label="Site name"
          placeholder="Facility name"
          maxlength="50"
          required
      /></label>
      <label class="workbench-field"
        ><span>Address</span
        ><input v-rv-control
          v-model="draft.address"
          class="rv-control"
          aria-label="Address"
          placeholder="Street and city"
          maxlength="80"
          required
      /></label>
      <div class="workbench-field">
        <span>Area Manager</span
        ><Dropdown
          class-name="rv-select"
          :source="managers"
          :value="draft.manager"
          :config="dropdownConfig('Area Manager')"
          @change="
            (v: unknown) => {
              if (typeof v === 'string') draft.manager = v;
            }
          "
        />
      </div>
      <RadioGroup
        label="Site activity"
        name="kitchen-volume"
        class-name="visit-book-status visit-kitchen-volume"
        :value="draft.volume"
        :options="volumeOptions"
        @change="
          (v: string | number) => {
            if (v === 'high' || v === 'moderate') draft.volume = v;
          }
        "
      /><small class="visit-book-help"
        >Sets the lift inspection cycle: every 90 days at high volume, 180 at
        moderate</small
      >
      <fieldset class="visit-kitchen-services">
        <legend>Services</legend>
        <small class="visit-book-help">{{
          site
            ? 'Unchecking a service cancels its open visits'
            : 'Set when each was last done; without a date it is due today'
        }}</small>
        <div
          v-for="key in serviceKeys"
          :key="key"
          class="visit-kitchen-service"
        >
          <label class="visit-kitchen-service-label"
            ><Checkbox
              :aria-label="services[key].label"
              :checked="selected.has(key)"
              @change="toggle(key, $event)"
            /><span>{{ services[key].label }}</span
            ><small class="visit-book-help"
              >Every {{ services[key][draft.volume] }} days</small
            ></label
          >
          <div
            v-if="!site"
            :class="['visit-kitchen-date', { disabled: !selected.has(key) }]"
          >
            <SiteDateField
              :label="`${services[key].label} last done`"
              :value="draft.priorDone[key] ?? ''"
              :disabled="!selected.has(key)"
              :max="visitDate(4)"
              @change="draft.priorDone[key] = $event"
            />
          </div>
        </div>
      </fieldset>
      <p v-if="error" class="visit-book-error" role="alert">{{ error }}</p>
    </div>
    <button v-rv-control
      v-if="site"
      class="rv-btn rv-btn-danger"
      type="button"
      @click="emit('remove')"
    >
      Delete site</button
    ><DialogActionFooter
      class-name="workbench-actions"
      :cancel="{ label: 'Cancel', onClick: () => emit('cancel') }"
      :save="{ label: site ? 'Save Changes' : 'Add Site' }"
    />
  </form>
</template>
