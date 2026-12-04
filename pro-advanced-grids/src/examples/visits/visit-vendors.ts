import type { Service } from './visit-model';
export const visitVendors: Record<Service, [string, string, string]> = {
  air: [
    'North Air Services',
    '(312) 555-0110',
    'northair.dispatch@example.com',
  ],
  water: [
    'Clearwater Testing',
    '(312) 555-0124',
    'clearwater.dispatch@example.com',
  ],
  electrical: [
    'Lakeshore Electrical',
    '(312) 555-0137',
    'lakeshore.dispatch@example.com',
  ],
  lift: [
    'Summit Lift Services',
    '(312) 555-0141',
    'summitlift.dispatch@example.com',
  ],
  fire: ['Redwater Fire', '(312) 555-0158', 'redwater.dispatch@example.com'],
  climate: [
    'Coldcourt Mechanical',
    '(312) 555-0163',
    'coldcourt.dispatch@example.com',
  ],
};
