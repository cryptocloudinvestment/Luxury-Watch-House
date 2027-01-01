import type { ProductRecord } from '../../shared/types';
import {
  OWNER_AFFORDABLE_PRODUCTS,
  OWNER_SHOWCASE_VIDEOS,
  type ShowcaseVideoItem,
} from './ownerAffordableCatalog';

export type StyleFamilyTierGroup = 'top' | 'mid' | 'budget';

export interface StyleFamily {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  tierGroup: StyleFamilyTierGroup;
  coverProductId: string;
  productIds: string[];
  videoIds: string[];
  badges: string[];
}

/**
 * Groups all 47 MVWC Affordable Ready Stock products (001–047) and all
 * 14 unique hand-recorded live MP4 videos together by matching watch design.
 * Every video stays directly inside the same family box & dashboard as the
 * watches that look like it — zero disconnected video sections.
 */
export const OWNER_STYLE_FAMILIES: StyleFamily[] = [
  {
    id: 'iced-fluted-classic',
    name: 'Iced Fluted & Pavé Classic',
    subtitle: 'Full Silver Pavé · Gold & Two-Tone Fluted Crystal Editions',
    description:
      'Sparkling full crystal-set fluted wristwatches in edge-to-edge silver pavé, gold-tone black dial, and two-tone champagne gold finishes. Watch both real shimmer videos right here before picking your exact shade.',
    tierGroup: 'top',
    coverProductId: 'mvwc-aff-iced-pave-silver-001',
    productIds: ['mvwc-aff-iced-pave-silver-001', 'mvwc-aff-iced-fluted-pair-013'],
    videoIds: ['vid-iced-pave', 'vid-iced-fluted-pair'],
    badges: ['Full Pavé Silver', 'Gold / Black Dial', 'Two-Tone Gold'],
  },
  {
    id: 'iced-square-roman',
    name: 'Iced Square Roman (Santos-Style)',
    subtitle: 'Baguette Bracelet & Emerald / Blue Leather Strap Versions',
    description:
      'Bold square Roman-numeral iced statement watches—available with full baguette stone bracelet or rich emerald-green and royal-blue embossed leather straps in a red presentation box.',
    tierGroup: 'top',
    coverProductId: 'mvwc-aff-baguette-square-002',
    productIds: ['mvwc-aff-baguette-square-002', 'mvwc-aff-iced-square-strap-040'],
    videoIds: ['vid-iced-square-strap'],
    badges: ['Silver Bracelet', 'Green Strap', 'Blue Strap'],
  },
  {
    id: 'fluted-daydate-homage',
    name: 'Fluted Day-Date & Prestige Assortment',
    subtitle: 'Honeycomb Gold · Stealth Black His/Hers · GMT & Jubilee Tray',
    description:
      'Fluted bezel dress icons featuring champagne gold honeycomb, monochrome black couple sizes, and our live showcase tray packed with gold, blue, rose gold, two-tone, GMT-style, and rubber-strap editions.',
    tierGroup: 'top',
    coverProductId: 'mvwc-aff-honeycomb-gold-003',
    productIds: [
      'mvwc-aff-honeycomb-gold-003',
      'mvwc-aff-black-daydate-couple-014',
      'mvwc-aff-fluted-gmt-tray-044',
    ],
    videoIds: ['vid-fluted-gmt-tray'],
    badges: ['Gold Honeycomb', 'Stealth Black', 'Two-Tone & GMT'],
  },
  {
    id: 'octagon-panda-chrono',
    name: 'Octagon Panda Chronograph (Boxed)',
    subtitle: 'Brushed Gold-Tone & Stealth Black Reverse-Panda Editions',
    description:
      'Screw-accented octagonal waffle-dial chronographs presented inside carbon-trimmed display boxes. Choose brushed gold-tone with white panda dial or matte black reverse-panda.',
    tierGroup: 'top',
    coverProductId: 'mvwc-aff-octagon-panda-gold-004',
    productIds: ['mvwc-aff-octagon-panda-gold-004', 'mvwc-aff-octagon-panda-black-005'],
    videoIds: [],
    badges: ['Brushed Gold', 'Stealth Black'],
  },
  {
    id: 'collector-tray-showcase',
    name: 'Curated Velvet Collector Trays',
    subtitle: 'Green, Black & Brown Display Cases · Multi-Style Live Videos',
    description:
      'Browse all three live-recorded collector trays right here—featuring octagonal skeletons, rainbow bezels, green-dial integrated steel, leather dress squares, orange-strap sport, and tonneau chronographs.',
    tierGroup: 'top',
    coverProductId: 'mvwc-aff-velvet-green-tray-045',
    productIds: [
      'mvwc-aff-velvet-green-tray-045',
      'mvwc-aff-velvet-black-tray-046',
      'mvwc-aff-velvet-brown-tray-047',
    ],
    videoIds: ['vid-velvet-green-tray', 'vid-velvet-black-tray', 'vid-velvet-brown-tray'],
    badges: ['Green Velvet Tray', 'Black Velvet Tray', 'Brown Velvet Tray'],
  },
  {
    id: 'pintime-crown-of-thorns',
    name: 'Pintime Crown of Thorns Iced Square',
    subtitle: 'Gold, Silver, Black-Ice & Live 6-Piece Box Tray Showcase',
    description:
      'Sculpted crown-of-thorns iced bezel watches with crystal-grid Roman dials and full stone-set bracelets. Compare gold, silver, black-ice, white, and champagne dials plus the live box video all in one place.',
    tierGroup: 'top',
    coverProductId: 'mvwc-aff-pintime-thorns-gold-006',
    productIds: [
      'mvwc-aff-pintime-thorns-gold-006',
      'mvwc-aff-pintime-thorns-silver-007',
      'mvwc-aff-pintime-thorns-black-008',
      'mvwc-aff-thorns-tray-video-043',
    ],
    videoIds: ['vid-thorns-tray'],
    badges: ['Gold Iced', 'Silver Iced', 'Black-Ice', '6-Piece Video'],
  },
  {
    id: 'engraved-script-chrono',
    name: 'Engraved Script Chronograph (Boxed)',
    subtitle: 'Gold, Rose Gold & Gunmetal Calligraphic Case Editions',
    description:
      'Distinctive calligraphic script-engraved chronograph cases paired with dual sub-dials, date window at 6 o’clock, and black embossed straps. Delivered inside presentation boxes.',
    tierGroup: 'top',
    coverProductId: 'mvwc-aff-script-gold-chrono-009',
    productIds: [
      'mvwc-aff-script-gold-chrono-009',
      'mvwc-aff-script-rosegold-chrono-010',
      'mvwc-aff-script-gunmetal-chrono-011',
    ],
    videoIds: [],
    badges: ['Gold / White', 'Rose Gold / Slate', 'Gunmetal'],
  },
  {
    id: 'butterfly-iced-ladies',
    name: 'Butterfly Crystal Iced Ladies Trio',
    subtitle: 'Gold-Tone · Two-Tone · Silver-Tone Pavé Options',
    description:
      'Glamorous 34 mm butterfly-motif iced ladies watches set edge-to-edge with sparkling simulated crystals across bezel and Jubilee-style bracelet.',
    tierGroup: 'top',
    coverProductId: 'mvwc-aff-butterfly-iced-trio-012',
    productIds: ['mvwc-aff-butterfly-iced-trio-012'],
    videoIds: [],
    badges: ['Gold', 'Two-Tone', 'Silver'],
  },
  {
    id: 'husky-tonneau-skeleton',
    name: 'Husky Tonneau Skeleton Automatic',
    subtitle: 'Gold Blue-Stitch · Silver Blue Accent · Silver Red Accent',
    description:
      'Racing-inspired barrel-shaped Husky skeleton watches showing layered metallic gear trains beneath brushed bridges, matched with perforated contrast-stitched silicone straps.',
    tierGroup: 'mid',
    coverProductId: 'mvwc-aff-husky-skeleton-gold-015',
    productIds: [
      'mvwc-aff-husky-skeleton-gold-015',
      'mvwc-aff-husky-skeleton-blue-016',
      'mvwc-aff-husky-skeleton-red-017',
    ],
    videoIds: [],
    badges: ['Gold / Blue', 'Silver / Blue', 'Silver / Red'],
  },
  {
    id: 'poedagar-modern-special',
    name: 'Poedagar Rolling-Disc & Jump-Hour',
    subtitle: 'Black Cyber Roller & Silver Octagon Horizon (Live Video)',
    description:
      'Modern conversation-piece Poedagar watches reading time through rotating aperture discs—choose the satin-black integrated bracelet edition or the silver octagonal ribbed-strap edition seen in the video.',
    tierGroup: 'mid',
    coverProductId: 'mvwc-aff-poedagar-jumphour-018',
    productIds: ['mvwc-aff-poedagar-jumphour-018', 'mvwc-aff-poedagar-horizon-019'],
    videoIds: ['vid-poedagar-horizon'],
    badges: ['All-Black Roller', 'Silver Horizon Video'],
  },
  {
    id: 'waffle-dial-sport',
    name: 'Waffle-Dial Integrated Sport (PRX-Style)',
    subtitle: 'Orange · Forest Green · Sky Blue · Monochrome Black Straps',
    description:
      'Lightweight everyday integrated-case sport watches with crisp waffle-grid dials, date aperture, and fitted ribbed rubber straps built for warm Nigerian weather.',
    tierGroup: 'mid',
    coverProductId: 'mvwc-aff-waffle-prx-orange-020',
    productIds: [
      'mvwc-aff-waffle-prx-orange-020',
      'mvwc-aff-waffle-prx-green-021',
      'mvwc-aff-waffle-prx-blue-022',
    ],
    videoIds: [],
    badges: ['Orange', 'Forest Green', 'Sky Blue', 'Black'],
  },
  {
    id: 'poedagar-square-chrono',
    name: 'Poedagar Square Chronograph (Boxed)',
    subtitle: 'Gold · Stealth Black (Live Video) · Two-Tone · Duo Sets',
    description:
      'Sharp rectangular boxed dress chronographs complete with official white Poedagar gift boxes and guarantee cards. Compare full gold, stealth black, and two-tone editions alongside the live box review video.',
    tierGroup: 'mid',
    coverProductId: 'mvwc-aff-poedagar-sq-black-024',
    productIds: [
      'mvwc-aff-poedagar-sq-gold-023',
      'mvwc-aff-poedagar-sq-black-024',
      'mvwc-aff-poedagar-sq-twotone-025',
      'mvwc-aff-poedagar-sq-duo-026',
    ],
    videoIds: ['vid-poedagar-sq-black'],
    badges: ['Gold', 'Stealth Black', 'Two-Tone', 'Live Video'],
  },
  {
    id: 'mb-spinner-roman',
    name: 'MB Magnetic-Ball Roman Spinner',
    subtitle: 'Mirror Silver Steel Minimalist Kinetic Dial',
    description:
      'Recessed Roman numerals with a floating metallic sphere orbiting smoothly around the outer track—sleek dress steel styling.',
    tierGroup: 'mid',
    coverProductId: 'mvwc-aff-mb-spinner-silver-027',
    productIds: ['mvwc-aff-mb-spinner-silver-027'],
    videoIds: [],
    badges: ['Mirror Silver'],
  },
  {
    id: 'poedagar-minimalist-square',
    name: 'Poedagar Minimalist Square Trio (Video)',
    subtitle: 'All-Black · Silver / Black Dial · Gunmetal Finishes',
    description:
      'Slim rounded-square minimalist dress watch filmed live showing all three metallic link finishes—black, silver, and gunmetal.',
    tierGroup: 'mid',
    coverProductId: 'mvwc-aff-poedagar-sq-trio-029',
    productIds: ['mvwc-aff-poedagar-sq-trio-029'],
    videoIds: ['vid-poedagar-sq-trio'],
    badges: ['Black', 'Silver', 'Gunmetal', 'Live Video'],
  },
  {
    id: 'poedagar-steel-leather',
    name: 'Poedagar Day-Date Everyday (Boxed)',
    subtitle: 'Midnight Blue Integrated Steel & Black Leather Gift-Bag Set',
    description:
      'Office-ready Poedagar day-date dress watches delivered in official presentation packaging—choose flat-link blue dial steel or black crocodile-grain leather complete with gift bag.',
    tierGroup: 'budget',
    coverProductId: 'mvwc-aff-poedagar-blue-steel-028',
    productIds: ['mvwc-aff-poedagar-blue-steel-028', 'mvwc-aff-poedagar-leather-set-030'],
    videoIds: [],
    badges: ['Blue Steel', 'Leather Gift Set'],
  },
  {
    id: 'denvosi-barrel-leather',
    name: 'Denvosi Barrel Compass Leather (Boxed)',
    subtitle: 'Sculpted Oversized Numerals · Dark Brown Strap',
    description:
      'Distinctive barrel-shaped fashion watch with compass bezel markings, sunburst dial centre, and textured dark brown leather strap inside a Denvosi box.',
    tierGroup: 'budget',
    coverProductId: 'mvwc-aff-denvosi-barrel-031',
    productIds: ['mvwc-aff-denvosi-barrel-031'],
    videoIds: [],
    badges: ['Brown / Chrome'],
  },
  {
    id: 'matte-octagon-cushion',
    name: 'Matte Octagon Cushion (Box & Tool) — ₦35,000',
    subtitle: 'All-White Arabic · Black White-Outline · Stealth All-Black',
    description:
      'All three colours of our viral ₦35,000 matte octagon cushion watch—each packed inside the exact black foam display box with link-remover sizing tool included. Watch all three live videos right here.',
    tierGroup: 'budget',
    coverProductId: 'mvwc-aff-white-arabic-cushion-032',
    productIds: [
      'mvwc-aff-white-arabic-cushion-032',
      'mvwc-aff-matte-outline-cushion-041',
      'mvwc-aff-stealth-black-cushion-042',
    ],
    videoIds: [
      'vid-white-arabic',
      'vid-matte-outline-cushion',
      'vid-stealth-black-cushion',
    ],
    badges: ['All-White Arabic', 'White-Outline Black', 'Stealth Black'],
  },
  {
    id: 'citiworld-classic-gold',
    name: 'Citiworld Classic Gold-Tone Quartz',
    subtitle: 'Black Roman Dial or Champagne Gold Dial',
    description:
      'Slim, lightweight gold-tone brick-link dress watches suited for men or women—pick bold black Roman numerals or clean champagne gold.',
    tierGroup: 'budget',
    coverProductId: 'mvwc-aff-citiworld-gold-pair-033',
    productIds: ['mvwc-aff-citiworld-gold-pair-033'],
    videoIds: [],
    badges: ['Black Roman', 'Champagne Gold'],
  },
  {
    id: 'matturi-colour-sport',
    name: 'Matturi Colour-Strap Integrated Sport',
    subtitle: '6 Vibrant Silicone Strap Shades Ready to Ship',
    description:
      'Everyday octagonal sport watches paired with colour-matched ribbed silicone straps—burgundy, all black, gold/black, navy blue, brown/white, and forest green.',
    tierGroup: 'budget',
    coverProductId: 'mvwc-aff-matturi-sport-tray-034',
    productIds: ['mvwc-aff-matturi-sport-tray-034'],
    videoIds: [],
    badges: ['6 Colours Available'],
  },
  {
    id: 'quamer-dualtime',
    name: 'Quamer Dual-Time Analog/Digital (Tin)',
    subtitle: 'Gold-Tone & Silver-Tone · Black or White Dials',
    description:
      'Rugged multifunction watches featuring dual time, stopwatch, alarm, LED backlight, and day-date readout packed in a blue metal collector tin.',
    tierGroup: 'budget',
    coverProductId: 'mvwc-aff-quamer-dualtime-gold-035',
    productIds: ['mvwc-aff-quamer-dualtime-gold-035', 'mvwc-aff-quamer-dualtime-silver-036'],
    videoIds: [],
    badges: ['Gold-Tone', 'Silver-Tone'],
  },
  {
    id: 'smart-sports-watches',
    name: 'Smart Sports Watches (BW11S & ShiLong)',
    subtitle: 'Card-Insertion Smart & SL-11 / Ultra 3 Multi-Colour Straps',
    description:
      'Affordable rechargeable touch smartwatches supporting everyday notifications and sport tracking—available in smooth silicone and Ocean-ribbed strap styles.',
    tierGroup: 'budget',
    coverProductId: 'mvwc-aff-shilong-sl11-038',
    productIds: ['mvwc-aff-bw11s-smartwatch-037', 'mvwc-aff-shilong-sl11-038'],
    videoIds: [],
    badges: ['BW11S Cream', 'SL-11 / Ultra 3'],
  },
  {
    id: 'led-touch-silicone',
    name: 'Digital LED Touch Silicone Trio',
    subtitle: 'Black · Crimson Red · Cobalt Blue',
    description:
      'Minimalist mirror-face starter watches with tap-to-light digital LED time readout and ultra-comfortable matte silicone straps.',
    tierGroup: 'budget',
    coverProductId: 'mvwc-aff-led-touch-trio-039',
    productIds: ['mvwc-aff-led-touch-trio-039'],
    videoIds: [],
    badges: ['Black', 'Red', 'Blue'],
  },
];

export function getFamilyProducts(
  family: StyleFamily,
  catalogProducts: ProductRecord[] = OWNER_AFFORDABLE_PRODUCTS,
): ProductRecord[] {
  const byId = new Map(catalogProducts.map((p) => [p.id, p]));
  const result: ProductRecord[] = [];
  for (const id of family.productIds) {
    const found = byId.get(id) ?? OWNER_AFFORDABLE_PRODUCTS.find((p) => p.id === id);
    if (found) result.push(found);
  }
  return result;
}

export function getFamilyVideos(family: StyleFamily): ShowcaseVideoItem[] {
  const byId = new Map(OWNER_SHOWCASE_VIDEOS.map((v) => [v.id, v]));
  const result: ShowcaseVideoItem[] = [];
  for (const id of family.videoIds) {
    const found = byId.get(id);
    if (found) result.push(found);
  }
  return result;
}

export function getFamilyPriceStats(
  family: StyleFamily,
  catalogProducts: ProductRecord[] = OWNER_AFFORDABLE_PRODUCTS,
): { min: number; max: number; isRange: boolean } {
  const items = getFamilyProducts(family, catalogProducts);
  if (items.length === 0) return { min: 0, max: 0, isRange: false };
  const prices = items.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return { min, max, isRange: min !== max };
}

export function findFamilyByProductId(productId: string): StyleFamily | undefined {
  return OWNER_STYLE_FAMILIES.find((f) => f.productIds.includes(productId));
}

export function findFamilyById(familyId: string): StyleFamily | undefined {
  return OWNER_STYLE_FAMILIES.find((f) => f.id === familyId);
}
