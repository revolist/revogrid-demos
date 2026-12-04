import snowflakeIcon from '@fortawesome/fontawesome-free/svgs/solid/snowflake.svg?raw';
import stoveIcon from '@fortawesome/fontawesome-free/svgs/solid/fire-burner.svg?raw';
import bedIcon from '@fortawesome/fontawesome-free/svgs/solid/bed.svg?raw';
import mountainIcon from '@fortawesome/fontawesome-free/svgs/solid/mountain.svg?raw';
import bottleIcon from '@fortawesome/fontawesome-free/svgs/solid/bottle-water.svg?raw';
import gloveIcon from '@fortawesome/fontawesome-free/svgs/solid/mitten.svg?raw';
import sockIcon from '@fortawesome/fontawesome-free/svgs/solid/socks.svg?raw';
import lampIcon from '@fortawesome/fontawesome-free/svgs/solid/lightbulb.svg?raw';
import helmetIcon from '@fortawesome/fontawesome-free/svgs/solid/helmet-safety.svg?raw';
import bagIcon from '@fortawesome/fontawesome-free/svgs/solid/bag-shopping.svg?raw';

export const productMoney = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    minimumFractionDigits:
      Math.abs(value) >= 1000 && Math.abs(value) < 1_000_000 ? 1 : 0,
    maximumFractionDigits: 1,
  }).format(value);

export function productIcon(label: string) {
  if (/cooler/i.test(label)) return snowflakeIcon;
  if (/stove/i.test(label)) return stoveIcon;
  if (/sleeping|hammock/i.test(label)) return bedIcon;
  if (/helmet/i.test(label)) return helmetIcon;
  if (/rope|harness|climb/i.test(label)) return mountainIcon;
  if (/bottle/i.test(label)) return bottleIcon;
  if (/gloves/i.test(label)) return gloveIcon;
  if (/socks/i.test(label)) return sockIcon;
  if (/lamp/i.test(label)) return lampIcon;
  return bagIcon;
}
