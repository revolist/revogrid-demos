import type { Line } from './forecast-data';

/** Fictional retail forecast values, November through October. */
export const forecastFixtures: Line[] = [
  {
    id: 'line-0',
    name: 'Coastal Walking Shoes',
    department: 'Footwear',
    planner: 'Maya Bennett',
    status: 'Active',
    plan: 2027000,
    prior: [
      171900, 203300, 159500, 147500, 131800, 154300, 154900, 159600, 133900,
      149800, 143500, 182200,
    ],
    actual: [
      184200, 216300, 171700, 157600, 142400, 165500, 167900, 171700, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-1',
    name: 'Commuter Sneakers',
    department: 'Footwear',
    planner: 'Maya Bennett',
    status: 'Active',
    plan: 2504100,
    prior: [
      211200, 222800, 218400, 208900, 210100, 252200, 221000, 223000, 184000,
      192900, 186500, 226400,
    ],
    actual: [
      188800, 235300, 196500, 187600, 225100, 228100, 237700, 203000, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-2',
    name: 'Workshop Safety Shoes',
    department: 'Footwear',
    planner: 'Keira Voss',
    status: 'Active',
    plan: 3606400,
    prior: [
      230300, 233500, 252800, 226300, 278700, 282000, 333900, 325700, 292900,
      300200, 234700, 241100,
    ],
    actual: [
      254000, 260900, 279700, 253700, 309300, 317100, 321500, 367400, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-3',
    name: 'Recovery Slides',
    department: 'Footwear',
    planner: 'Maya Bennett',
    status: 'Active',
    plan: 1514800,
    prior: [
      95400, 93300, 104700, 102000, 125000, 147400, 167200, 168500, 156400,
      112300, 104700, 84800,
    ],
    actual: [
      91200, 105500, 100600, 115700, 120800, 167700, 162500, 192300, 0, 0, 0, 0,
    ],
  },
  {
    id: 'line-4',
    name: 'Junior Rain Boots',
    department: 'Footwear',
    planner: 'Maya Bennett',
    status: 'New',
    plan: 2446100,
    prior: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    actual: [
      256000, 303100, 240500, 174300, 161600, 132100, 147800, 146000, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-5',
    name: 'Rain Ponchos',
    department: 'Apparel',
    planner: 'Rafael Costa',
    status: 'Active',
    plan: 1326400,
    prior: [
      90100, 113500, 112500, 128900, 122600, 126900, 113400, 99500, 103800,
      89700, 100700, 97100,
    ],
    actual: [
      89600, 95400, 112500, 109100, 123300, 108300, 96100, 101200, 0, 0, 0, 0,
    ],
  },
  {
    id: 'line-6',
    name: 'Commuter Parkas',
    department: 'Apparel',
    planner: 'Rafael Costa',
    status: 'Active',
    plan: 2859400,
    prior: [
      266900, 320100, 287900, 283500, 223200, 175200, 148800, 179100, 155000,
      179100, 193300, 246400,
    ],
    actual: [
      290600, 345700, 314600, 307200, 244800, 190600, 163800, 195400, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-7',
    name: 'Wool Overshirts',
    department: 'Apparel',
    planner: 'Rafael Costa',
    status: 'Active',
    plan: 2058600,
    prior: [
      225200, 224800, 176200, 163200, 145600, 170700, 171200, 176500, 148000,
      165700, 158600, 201700,
    ],
    actual: [
      200900, 236500, 187300, 146300, 155400, 154100, 183400, 160400, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-8',
    name: 'Merino Thermals',
    department: 'Apparel',
    planner: 'Rafael Costa',
    status: 'Active',
    plan: 1923900,
    prior: [
      176300, 175700, 163300, 127500, 134700, 133500, 133500, 138100, 115500,
      129700, 123800, 157900,
    ],
    actual: [
      197100, 199100, 183100, 145000, 151500, 152200, 154700, 157900, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-9',
    name: 'Utility Trousers',
    department: 'Apparel',
    planner: 'Rafael Costa',
    status: 'Active',
    plan: 3242500,
    prior: [
      245900, 258700, 254300, 242600, 289700, 293100, 304200, 259200, 252900,
      224400, 216300, 263500,
    ],
    actual: [
      229600, 285900, 238900, 269100, 273700, 326200, 289000, 289400, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-10',
    name: 'Cycling Jerseys',
    department: 'Apparel',
    planner: 'Rafael Costa',
    status: 'New',
    plan: 0,
    prior: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    actual: [
      89600, 106300, 98800, 89400, 109300, 111800, 131400, 129600, 0, 0, 0, 0,
    ],
  },
  {
    id: 'line-11',
    name: 'Beach Shelters',
    department: 'Camp',
    planner: 'Freya Lindholm',
    status: 'Active',
    plan: 2192500,
    prior: [
      126900, 123600, 139200, 135300, 166300, 195600, 222000, 265000, 207800,
      176300, 139200, 112300,
    ],
    actual: [
      148000, 123500, 162800, 135800, 194900, 233400, 225300, 316900, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-12',
    name: 'Travel Quilts',
    department: 'Camp',
    planner: 'Freya Lindholm',
    status: 'Active',
    plan: 2230000,
    prior: [
      237200, 283800, 222100, 188900, 148800, 142400, 135700, 156500, 149000,
      144400, 178000, 208900,
    ],
    actual: [
      219700, 264400, 207100, 177000, 139700, 134200, 128200, 148400, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-13',
    name: 'Picnic Blankets',
    department: 'Camp',
    planner: 'Freya Lindholm',
    status: 'Active',
    plan: 1893600,
    prior: [
      113400, 143400, 141700, 162900, 154500, 160500, 142900, 148900, 130900,
      134000, 127000, 144900,
    ],
    actual: [
      129400, 161700, 162200, 158400, 177400, 156900, 164500, 146400, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-14',
    name: 'Outdoor Cookware',
    department: 'Camp',
    planner: 'Freya Lindholm',
    status: 'Active',
    plan: 2862700,
    prior: [
      177900, 180900, 185100, 181000, 194700, 249100, 269000, 323700, 290300,
      286800, 225200, 209900,
    ],
    actual: [
      176400, 180300, 184400, 181300, 230500, 250800, 272700, 327500, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-15',
    name: 'Folding Stools',
    department: 'Camp',
    planner: 'Freya Lindholm',
    status: 'Exit',
    plan: 1276600,
    prior: [
      143400, 142800, 132900, 103700, 109700, 108600, 128600, 112300, 93900,
      105500, 100600, 128400,
    ],
    actual: [
      111600, 133400, 104400, 97500, 86900, 102700, 102900, 106900, 0, 0, 0, 0,
    ],
    lastMonth: 9,
  },
  {
    id: 'line-16',
    name: 'City Backpacks',
    department: 'Packs',
    planner: 'Mateo Rivas',
    status: 'Active',
    plan: 2788400,
    prior: [
      243800, 242200, 226000, 176000, 186500, 184300, 218900, 190700, 189000,
      179200, 202300, 218300,
    ],
    actual: [
      267700, 311400, 249000, 196400, 206100, 206300, 242600, 214200, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-17',
    name: 'Travel Rucksacks',
    department: 'Packs',
    planner: 'Mateo Rivas',
    status: 'Active',
    plan: 1712800,
    prior: [
      126200, 156900, 130600, 124100, 148800, 150000, 156300, 132800, 130000,
      115000, 131600, 135100,
    ],
    actual: [
      133700, 141700, 138900, 133600, 158900, 162100, 142900, 144000, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-18',
    name: 'Weekender Bags',
    department: 'Packs',
    planner: 'Mateo Rivas',
    status: 'Active',
    plan: 2060800,
    prior: [
      142000, 170400, 156000, 164900, 172200, 205300, 206500, 200200, 214600,
      184700, 171700, 148500,
    ],
    actual: [
      128200, 155200, 141900, 151100, 157700, 189300, 190400, 219800, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-19',
    name: 'Water Bottles',
    department: 'Packs',
    planner: 'Mateo Rivas',
    status: 'Active',
    plan: 1499400,
    prior: [
      83500, 96300, 91600, 105200, 109500, 128400, 145800, 174600, 136500,
      116200, 91500, 87600,
    ],
    actual: [
      95700, 109000, 105300, 103100, 126300, 126500, 168500, 172800, 0, 0, 0, 0,
    ],
  },
  {
    id: 'line-20',
    name: 'Walking Sticks',
    department: 'Packs',
    planner: 'Mateo Rivas',
    status: 'Active',
    plan: 2002800,
    prior: [
      233000, 236000, 184100, 157100, 123400, 118500, 112600, 130300, 123700,
      142300, 147900, 205600,
    ],
    actual: [
      234700, 239300, 220400, 160100, 148100, 121300, 116200, 133900, 0, 0, 0,
      0,
    ],
  },
  {
    id: 'line-21',
    name: 'Bicycle Lights',
    department: 'Packs',
    planner: 'Mateo Rivas',
    status: 'Active',
    plan: 1801000,
    prior: [
      133900, 142700, 167100, 162100, 181900, 159800, 141900, 148400, 130100,
      133600, 126300, 144500,
    ],
    actual: [
      113000, 143300, 142100, 163600, 155900, 162100, 145000, 151200, 0, 0, 0,
      0,
    ],
  },
];
