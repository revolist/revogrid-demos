import previousIcon from '@fortawesome/fontawesome-free/svgs/solid/chevron-left.svg?raw';
import resetIcon from '@fortawesome/fontawesome-free/svgs/solid/rotate-left.svg?raw';
import nextIcon from '@fortawesome/fontawesome-free/svgs/solid/chevron-right.svg?raw';

export const periodNavigationActions = [
  {
    direction: -1,
    label: 'Previous',
    hint: 'Previous 14 days',
    icon: previousIcon,
  },
  { direction: 1, label: 'Next', hint: 'Next 14 days', icon: nextIcon },
] as const;

export const periodResetAction = {
  direction: 0,
  label: 'Reset',
  hint: 'Reset to the featured window',
  icon: resetIcon,
} as const;
