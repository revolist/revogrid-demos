<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { ref } from 'vue';
import { DialogActionFooter, Dropdown } from '@revolist/ui/vue';
import type { DropdownOption } from '@revolist/ui/dropdown/dropdown.types';
import type { Campaign } from '../data/campaign-fixtures';
import {
  campaignNameError,
  createCampaignDraft,
  type CampaignDraft,
} from '../campaign-model';
import {
  audiences,
  channels,
  marketNames,
  markets,
  owners,
  renderCampaignOption,
  states,
  type CampaignOptionKind,
} from '../campaign-options';
const props = defineProps<{
  row?: Campaign;
  rows: Campaign[];
  fromView?: boolean;
}>();
const emit = defineEmits<{
  save: [draft: CampaignDraft];
  cancel: [];
  back: [];
}>();
type CampaignFormDraft = Omit<CampaignDraft, 'budget' | 'target'> & {
  budget: number | '';
  target: number | '';
};
const draft = ref<CampaignFormDraft>(createCampaignDraft(props.row, owners[0]));
const error = ref('');
const render =
  (kind: CampaignOptionKind) => (h: any, option: DropdownOption<unknown>) =>
    renderCampaignOption(kind, h, {
      label: option.label,
      value: String(option.value),
    });
const marketOptions = options(markets.map((code) => marketNames[code]));

function changeMarket(value: unknown) {
  if (typeof value === 'string') {
    draft.value.market =
      markets.find((code) => marketNames[code] === value) ?? 'US';
  }
}
const change =
  (key: 'channel' | 'audience' | 'owner' | 'status') => (value: unknown) => {
    if (typeof value === 'string') draft.value[key] = value;
  };
function submit() {
  const message = campaignNameError(draft.value.label, props.rows, props.row);
  if (message) {
    error.value = message;
    return;
  }
  emit('save', {
    ...draft.value,
    label: draft.value.label.trim(),
    budget: Number(draft.value.budget),
    target: Number(draft.value.target),
  });
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2>{{ row ? 'Edit Campaign' : 'New Campaign' }}</h2>
    <div class="scale-edit campaign-edit">
      <p class="scale-edit__subtitle">
        {{
          row?.id ?? 'Starts with no delivery; metrics fill in as it serves.'
        }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input
          v-rv-control
          v-model="draft.label"
          class="rv-control"
          aria-label="Campaign name"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Channel</span
          ><Dropdown
            class-name="rv-select"
            :source="options(channels)"
            :config="config('Channel')"
            :value="draft.channel"
            :render-option="render('channel')"
            :render-value="render('channel')"
            @change="change('channel')"
          />
        </div>
        <div class="workbench-field">
          <span>Type</span
          ><Dropdown
            class-name="rv-select"
            :source="options(audiences)"
            :config="config('Type')"
            :value="draft.audience"
            @change="change('audience')"
          />
        </div>
      </div>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Market</span
          ><Dropdown
            class-name="rv-select"
            :source="marketOptions"
            :config="config('Market')"
            :value="marketNames[draft.market]"
            :render-option="render('market')"
            :render-value="render('market')"
            @change="changeMarket"
          />
        </div>
        <div class="workbench-field">
          <span>Owner</span
          ><Dropdown
            class-name="rv-select"
            :source="options(owners)"
            :config="config('Owner')"
            :value="draft.owner"
            :render-option="render('owner')"
            :render-value="render('owner')"
            @change="change('owner')"
          />
        </div>
      </div>
      <div class="workbench-field">
        <span>Status</span
        ><Dropdown
          class-name="rv-select"
          :source="options(states)"
          :config="config('Status')"
          :value="draft.status"
          :render-option="render('status')"
          :render-value="render('status')"
          @change="change('status')"
        /><small
          >Learning campaigns ramp for about five days before they pace.</small
        >
      </div>
      <div class="scale-edit__pair">
        <label class="workbench-field"
          ><span>30-Day Budget</span>
          <div class="scale-edit__money">
            <span>$</span
            ><input
              v-rv-control
              v-model.number="draft.budget"
              aria-label="30-Day Budget"
              class="rv-control"
              type="number"
              min="0"
              step="1"
              required
            /><span>USD</span>
          </div></label
        ><label class="workbench-field"
          ><span>Target ROAS</span>
          <div class="scale-edit__money">
            <input
              v-rv-control
              v-model.number="draft.target"
              aria-label="Target ROAS"
              class="rv-control"
              type="number"
              min="0.1"
              step="0.1"
              required
            /><span>x</span>
          </div></label
        >
      </div>
      <p v-if="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button
      v-rv-control
      v-if="row && fromView"
      class="rv-btn"
      type="button"
      @click="emit('back')"
    >
      Back</button
    ><DialogActionFooter
      class-name="workbench-actions"
      :cancel="{ label: 'Cancel', onClick: () => emit('cancel') }"
      :save="{ label: row ? 'Save Changes' : 'Create Campaign' }"
    />
  </form>
</template>
