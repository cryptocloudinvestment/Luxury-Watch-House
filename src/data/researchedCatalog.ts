import type { ResearchedWatchEntry } from '../../shared/types';
import { slugify } from '../lib/format';

// Reference FX rate sourced December 2026 from CBN NFEM average (~₦1,397 / USD).
// IMPORTANT: All entries below are DRAFT research records only.
// They MUST remain unpublished until Mr. Victory approves selling prices and uploads verified model-specific photography.
export const RESEARCH_FX_RATE_NGN = 1397;
export const RESEARCH_DATE = '2026-12-27';

function mk(
  brandName: string,
  collectionName: string,
  name: string,
  referenceNumber: string,
  sourcePriceUsd: number,
  caseDiameter: string,
  caseMaterial: string,
  dialColor: string,
  movementType: string,
  waterResistance: string,
  braceletDetails: string,
  categoryIds: string[],
  sourceName: string,
  description: string,
): ResearchedWatchEntry {
  const brandId = slugify(brandName);
  return {
    id: `draft-${slugify(`${brandName}-${referenceNumber}-${name}`)}`.slice(0, 110),
    brandId,
    brandName,
    collectionName,
    name,
    model: `${collectionName} ${name}`,
    referenceNumber,
    caseDiameter,
    caseMaterial,
    dialColor,
    movementType,
    waterResistance,
    braceletDetails,
    sourceCurrency: 'USD',
    sourcePriceUsd,
    exchangeRateNgn: RESEARCH_FX_RATE_NGN,
    estimatedNgn: Math.round(sourcePriceUsd * RESEARCH_FX_RATE_NGN),
    sourceName,
    researchDate: RESEARCH_DATE,
    categoryIds,
    description,
  };
}

export const RESEARCHED_WATCH_CATALOG: ResearchedWatchEntry[] = [
  // 1. Rolex (Multiple collections & real references)
  mk('Rolex', 'Submariner', 'Submariner No-Date 41mm', '124060', 10050, '41 mm', 'Oystersteel', 'Black', 'Automatic Calibre 3230', '300 m', 'Oystersteel bracelet', ['luxury-watches', 'sport-watches', 'automatic-watches'], 'US MSRP Benchmark (Dec 2026)', 'Iconic no-date Oystersteel diver with black Cerachrom bezel.'),
  mk('Rolex', 'Submariner', 'Submariner Date 41mm', '126610LN', 11350, '41 mm', 'Oystersteel', 'Black', 'Automatic Calibre 3235', '300 m', 'Oystersteel bracelet', ['luxury-watches', 'sport-watches', 'automatic-watches'], 'US MSRP Benchmark (Dec 2026)', 'Classic Submariner Date in Oystersteel with black bezel.'),
  mk('Rolex', 'Submariner', 'Submariner Date Green Bezel', '126610LV', 11900, '41 mm', 'Oystersteel', 'Black / Green Bezel', 'Automatic Calibre 3235', '300 m', 'Oystersteel bracelet', ['luxury-watches', 'sport-watches', 'limited-collections'], 'US MSRP Benchmark (Dec 2026)', 'Oystersteel Submariner Date paired with green Cerachrom bezel.'),
  mk('Rolex', 'Submariner', 'Submariner Date Two-Tone Blue', '126613LB', 19450, '41 mm', 'Yellow Rolesor', 'Royal Blue', 'Automatic Calibre 3235', '300 m', 'Two-tone Oyster bracelet', ['luxury-watches', 'gold-watches', 'sport-watches'], 'US MSRP Benchmark (Dec 2026)', 'Steel and 18k yellow gold Submariner with royal blue dial.'),
  mk('Rolex', 'Submariner', 'Submariner Date 18k Yellow Gold', '126618LN', 50900, '41 mm', '18k Yellow Gold', 'Black', 'Automatic Calibre 3235', '300 m', '18k Yellow Gold Oyster', ['luxury-watches', 'gold-watches', 'limited-collections'], 'US MSRP Benchmark (Dec 2026)', 'Solid 18k yellow gold Submariner Date flagship diver.'),
  mk('Rolex', 'Datejust', 'Datejust 36 Smooth Bezel', '126200', 7600, '36 mm', 'Oystersteel', 'Sunray', 'Automatic Calibre 3235', '100 m', 'Oyster or Jubilee bracelet', ['luxury-watches', 'classic-dress'], 'US MSRP Benchmark (Dec 2026)', 'Timeless 36mm Oystersteel Datejust with domed smooth bezel.'),
  mk('Rolex', 'Datejust', 'Datejust 41 Fluted Bezel', '126334', 11000, '41 mm', 'Oystersteel & White Gold', 'Various', 'Automatic Calibre 3235', '100 m', 'Jubilee or Oyster bracelet', ['luxury-watches', 'classic-dress', 'mens-watches'], 'US MSRP Benchmark (Dec 2026)', 'Signature 41mm Datejust with 18k white gold fluted bezel.'),
  mk('Rolex', 'Day-Date', 'Day-Date 40 Yellow Gold', '228238', 41500, '40 mm', '18k Yellow Gold', 'Champagne / Various', 'Automatic Calibre 3255', '100 m', 'President bracelet', ['luxury-watches', 'gold-watches', 'classic-dress'], 'US MSRP Benchmark (Dec 2026)', 'Flagship President dress timepiece in solid 18k yellow gold.'),
  mk('Rolex', 'Day-Date', 'Day-Date 40 Everose Gold', '228235', 44000, '40 mm', '18k Everose Gold', 'Various', 'Automatic Calibre 3255', '100 m', 'President bracelet', ['luxury-watches', 'gold-watches', 'limited-collections'], 'US MSRP Benchmark (Dec 2026)', '18k Everose gold Day-Date 40 with fluted bezel.'),
  mk('Rolex', 'Cosmograph Daytona', 'Daytona Oystersteel Cerachrom', '126500LN', 16900, '40 mm', 'Oystersteel', 'White or Black', 'Automatic Calibre 4131', '100 m', 'Oystersteel bracelet', ['luxury-watches', 'chronograph-watches', 'limited-collections'], 'US MSRP Benchmark (Dec 2026)', 'Flagship racing chronograph in Oystersteel with Cerachrom bezel.'),
  mk('Rolex', 'Cosmograph Daytona', 'Daytona Yellow Rolesor', '126503', 27000, '40 mm', 'Yellow Rolesor', 'Black / Champagne', 'Automatic Calibre 4131', '100 m', 'Two-tone Oyster bracelet', ['luxury-watches', 'gold-watches', 'chronograph-watches'], 'US MSRP Benchmark (Dec 2026)', 'Steel and 18k yellow gold Cosmograph Daytona.'),
  mk('Rolex', 'GMT-Master II', 'GMT-Master II Blue/Black', '126710BLNR', 11900, '40 mm', 'Oystersteel', 'Black', 'Automatic Calibre 3285', '100 m', 'Jubilee or Oyster bracelet', ['luxury-watches', 'sport-watches'], 'US MSRP Benchmark (Dec 2026)', 'Dual-time GMT-Master II with blue and black Cerachrom bezel.'),
  mk('Rolex', 'GMT-Master II', 'GMT-Master II Everose Rolesor', '126711CHNR', 16900, '40 mm', 'Everose Rolesor', 'Black', 'Automatic Calibre 3285', '100 m', 'Two-tone Oyster bracelet', ['luxury-watches', 'gold-watches', 'sport-watches'], 'US MSRP Benchmark (Dec 2026)', 'Two-tone Everose steel and gold GMT-Master II.'),
  mk('Rolex', 'Explorer', 'Explorer 36', '124270', 7700, '36 mm', 'Oystersteel', 'Black', 'Automatic Calibre 3230', '100 m', 'Oystersteel bracelet', ['luxury-watches', 'sport-watches'], 'US MSRP Benchmark (Dec 2026)', 'Classic 3-6-9 expedition watch in 36mm Oystersteel.'),
  mk('Rolex', 'Explorer', 'Explorer II 42mm', '226570', 10600, '42 mm', 'Oystersteel', 'White or Black', 'Automatic Calibre 3285', '100 m', 'Oystersteel bracelet', ['luxury-watches', 'sport-watches'], 'US MSRP Benchmark (Dec 2026)', 'Dual-time Explorer II with fixed 24-hour bezel.'),
  mk('Rolex', 'Oyster Perpetual', 'Oyster Perpetual 36', '126000', 6750, '36 mm', 'Oystersteel', 'Various', 'Automatic Calibre 3230', '100 m', 'Oystersteel bracelet', ['luxury-watches', 'classic-dress'], 'US MSRP Benchmark (Dec 2026)', 'Pure Oystersteel three-hand watch without date complication.'),
  mk('Rolex', 'Oyster Perpetual', 'Oyster Perpetual 41', '124300', 7350, '41 mm', 'Oystersteel', 'Various', 'Automatic Calibre 3230', '100 m', 'Oystersteel bracelet', ['luxury-watches', 'classic-dress'], 'US MSRP Benchmark (Dec 2026)', 'Modern 41mm Oyster Perpetual everyday luxury reference.'),

  // 2. Patek Philippe
  mk('Patek Philippe', 'Nautilus', 'Nautilus White Gold', '5811/1G-001', 72230, '41 mm', '18k White Gold', 'Sunburst Blue', 'Automatic Calibre 26-330 S C', '120 m', '18k White Gold bracelet', ['luxury-watches', 'limited-collections'], 'Patek Philippe Retail Guide', 'Iconic white gold Nautilus time-and-date flagship.'),
  mk('Patek Philippe', 'Nautilus', 'Nautilus Travel Time Chrono Rose Gold', '5990/1R-001', 120000, '40.5 mm', '18k Rose Gold', 'Sunburst Blue', 'Automatic CH 28-520 C FUS', '120 m', '18k Rose Gold bracelet', ['luxury-watches', 'gold-watches', 'chronograph-watches'], 'Patek Philippe Retail Guide', 'Dual-time flyback chronograph in solid rose gold.'),
  mk('Patek Philippe', 'Calatrava', 'Calatrava Hobnail White Gold', '6119G-001', 31000, '39 mm', '18k White Gold', 'Charcoal Grey', 'Manual Calibre 30-255 PS', '30 m', 'Alligator leather strap', ['luxury-watches', 'classic-dress'], 'Patek Philippe Retail Guide', 'Refined Clous de Paris hobnail dress watch.'),

  // 3. Audemars Piguet
  mk('Audemars Piguet', 'Royal Oak', 'Royal Oak Selfwinding 41mm', '15510ST.OO.1320ST.01', 34000, '41 mm', 'Stainless Steel', 'Blue Tapisserie', 'Automatic Calibre 4302', '50 m', 'Integrated Steel bracelet', ['luxury-watches', 'automatic-watches'], 'AP Retail Benchmark', 'Signature octagonal Royal Oak in brushed stainless steel.'),
  mk('Audemars Piguet', 'Royal Oak', 'Royal Oak Jumbo Extra-Thin', '16202ST.OO.1240ST.01', 40100, '39 mm', 'Stainless Steel', 'Bleu Nuit', 'Automatic Calibre 7121', '50 m', 'Integrated Steel bracelet', ['luxury-watches', 'limited-collections'], 'AP Retail Benchmark', '39mm extra-thin homage to the original 1972 Royal Oak.'),
  mk('Audemars Piguet', 'Royal Oak', 'Royal Oak Chronograph 41mm', '26240ST.OO.1320ST.01', 44000, '41 mm', 'Stainless Steel', 'Blue Tapisserie', 'Automatic Calibre 4401', '50 m', 'Integrated Steel bracelet', ['luxury-watches', 'chronograph-watches'], 'AP Retail Benchmark', 'In-house flyback chronograph in the Royal Oak case.'),

  // 4. Richard Mille
  mk('Richard Mille', 'RM 35', 'RM 35-03 Automatic Winding', 'RM35-03', 230000, '43.15 mm', 'Carbon / Quartz TPT', 'Skeleton', 'Automatic Calibre RMAL2', '50 m', 'Rubber strap', ['luxury-watches', 'limited-collections'], 'RM Retail Guide', 'Butterfly-rotor ultra-light sports complication.'),
  mk('Richard Mille', 'RM 65', 'RM 65-01 Split-Seconds Chrono', 'RM65-01 CA-TPT', 360000, '44.5 mm', 'Carbon TPT', 'Skeleton', 'Automatic RMAC4', '50 m', 'Rubber strap', ['luxury-watches', 'chronograph-watches', 'limited-collections'], 'RM Retail Guide', 'High-frequency split-seconds chronograph in Carbon TPT.'),

  // 5. Omega
  mk('Omega', 'Speedmaster', 'Speedmaster Moonwatch Hesalite', '310.30.42.50.01.001', 7100, '42 mm', 'Stainless Steel', 'Black', 'Manual Calibre 3861', '50 m', 'Steel bracelet', ['luxury-watches', 'chronograph-watches'], 'Omega US Retail', 'Master Chronometer Moonwatch with Hesalite crystal.'),
  mk('Omega', 'Speedmaster', 'Speedmaster Moonwatch Sapphire', '310.30.42.50.01.002', 8200, '42 mm', 'Stainless Steel', 'Black', 'Manual Calibre 3861', '50 m', 'Steel bracelet', ['luxury-watches', 'chronograph-watches'], 'Omega US Retail', 'Sapphire front and exhibition caseback Moonwatch.'),

  // 6. Cartier
  mk('Cartier', 'Santos de Cartier', 'Santos de Cartier Large Steel', 'WSSA0030', 8700, '39.8 mm', 'Stainless Steel', 'Silver / Opaline', 'Automatic 1847 MC', '100 m', 'QuickSwitch steel & leather', ['luxury-watches', 'classic-dress'], 'Cartier US Retail', 'Square-case aviation icon with QuickSwitch strap system.'),
  mk('Cartier', 'Tank', 'Tank Must Large Steel', 'WSTA0106', 4400, '33.7 × 25.5 mm', 'Stainless Steel', 'Silver', 'High Autonomy Quartz', '30 m', 'Steel bracelet', ['luxury-watches', 'classic-dress', 'womens-watches'], 'Cartier US Retail', 'Classic rectangular Tank silhouette on steel bracelet.'),
  mk('Cartier', 'Tank', 'Tank Louis Cartier Large Gold', 'WGTA0357', 17500, '33.7 × 25.5 mm', '18k Yellow Gold', 'Silver', 'Manual 1917 MC', '30 m', 'Alligator leather strap', ['luxury-watches', 'gold-watches', 'classic-dress'], 'Cartier US Retail', '18k yellow gold rectangular dress icon.'),

  // 7. Hublot
  mk('Hublot', 'Big Bang', 'Big Bang Unico Titanium 42mm', '441.NX.1170.RX', 22500, '42 mm', 'Titanium', 'Skeleton', 'Automatic Unico HUB1280', '100 m', 'Black structured rubber', ['luxury-watches', 'chronograph-watches', 'sport-watches'], 'Hublot US Retail', 'Openworked flyback chronograph in brushed titanium.'),
  mk('Hublot', 'Big Bang', 'Big Bang Unico King Gold', '441.OX.1180.RX', 40000, '42 mm', '18k King Gold', 'Skeleton', 'Automatic Unico HUB1280', '100 m', 'Black structured rubber', ['luxury-watches', 'gold-watches', 'chronograph-watches'], 'Hublot US Retail', '18k King Gold fusion chronograph.'),

  // 8. TAG Heuer
  mk('TAG Heuer', 'Carrera', 'Carrera Chronograph Glassbox', 'CBS2210.FC6534', 6650, '39 mm', 'Stainless Steel', 'Black', 'Automatic TH20-00', '100 m', 'Perforated leather strap', ['chronograph-watches', 'luxury-watches'], 'TAG Heuer US Retail', 'Curved sapphire Glassbox motorsport chronograph.'),
  mk('TAG Heuer', 'Monaco', 'Monaco Automatic Chronograph', 'CBL2111.FC6453', 7700, '39 mm', 'Stainless Steel', 'Blue', 'Automatic Heuer 02', '100 m', 'Blue alligator strap', ['chronograph-watches', 'luxury-watches'], 'TAG Heuer US Retail', 'Iconic square chronograph with sunray blue dial.'),
  mk('TAG Heuer', 'Aquaracer', 'Aquaracer Professional 300', 'WBP231B.BA0618', 3400, '36 mm', 'Stainless Steel', 'Blue', 'Automatic Calibre 5', '300 m', 'Steel bracelet', ['sport-watches'], 'TAG Heuer US Retail', 'Refined steel diver rated to 300 metres.'),
  mk('TAG Heuer', 'Formula 1', 'Formula 1 Solargraph', 'WBP1112.FT6199', 1850, '38 mm', 'Stainless Steel', 'Black', 'Solar Quartz TH50-00', '100 m', 'Rubber strap', ['sport-watches'], 'TAG Heuer US Retail', 'Accessible solar-powered motorsport timepiece.'),

  // 9. Breitling
  mk('Breitling', 'Navitimer', 'Navitimer B01 Chronograph 43', 'AB0138211B1P1', 9600, '43 mm', 'Stainless Steel', 'Black', 'Automatic B01', '30 m', 'Alligator leather strap', ['chronograph-watches', 'luxury-watches'], 'Breitling US Retail', 'Slide-rule aviation chronograph with COSC B01 calibre.'),
  mk('Breitling', 'Superocean', 'Superocean Automatic 42', 'A17375211B1S1', 4700, '42 mm', 'Stainless Steel', 'Black', 'Automatic Calibre 17', '300 m', 'Rubber strap', ['sport-watches'], 'Breitling US Retail', 'Modern high-contrast steel diver.'),
  mk('Breitling', 'Chronomat', 'Chronomat B01 42', 'AB0134101G1A1', 8800, '42 mm', 'Stainless Steel', 'Silver', 'Automatic B01', '200 m', 'Rouleaux steel bracelet', ['chronograph-watches', 'sport-watches'], 'Breitling US Retail', 'Versatile sport chronograph on Rouleaux bracelet.'),

  // 10. IWC Schaffhausen
  mk('IWC Schaffhausen', "Pilot's Watch", "Pilot's Watch Chronograph 41", 'IW388101', 7800, '41 mm', 'Stainless Steel', 'Blue', 'Automatic Calibre 69385', '100 m', 'Calfskin leather strap', ['chronograph-watches', 'luxury-watches'], 'IWC US Retail', 'Compact 41mm pilot chronograph with EasX-CHANGE strap.'),
  mk('IWC Schaffhausen', 'Portugieser', 'Portugieser Automatic 40', 'IW358304', 7600, '40.4 mm', 'Stainless Steel', 'Silver / Blue hands', 'Automatic Calibre 82200', '30 m', 'Alligator leather strap', ['classic-dress', 'luxury-watches'], 'IWC US Retail', 'Clean small-seconds dress flagship.'),
  mk('IWC Schaffhausen', 'Portofino', 'Portofino Automatic', 'IW356501', 4800, '40 mm', 'Stainless Steel', 'Silver', 'Automatic Calibre 35111', '30 m', 'Alligator leather strap', ['classic-dress'], 'IWC US Retail', 'Understated round dress watch.'),
  mk('IWC Schaffhausen', 'Ingenieur', 'Ingenieur Automatic 40', 'IW328901', 11700, '40 mm', 'Stainless Steel', 'Black Grid', 'Automatic Calibre 32111', '100 m', 'Integrated Steel bracelet', ['luxury-watches', 'sport-watches'], 'IWC US Retail', 'Integrated-bracelet sport icon with 120h reserve.'),

  // 11. Vacheron Constantin
  mk('Vacheron Constantin', 'Overseas', 'Overseas Self-Winding 41mm', '4500V/110A-B128', 25300, '41 mm', 'Stainless Steel', 'Blue Lacquered', 'Automatic Calibre 5100', '150 m', 'Interchangeable Steel/Leather/Rubber', ['luxury-watches', 'sport-watches'], 'VC Retail Guide', 'High-horology luxury sport icon with Geneva Seal.'),
  mk('Vacheron Constantin', 'Overseas', 'Overseas Chronograph', '5500V/110A-B148', 35500, '42.5 mm', 'Stainless Steel', 'Blue Lacquered', 'Automatic Calibre 5200', '150 m', 'Steel bracelet', ['luxury-watches', 'chronograph-watches'], 'VC Retail Guide', 'Column-wheel chronograph with quick-change straps.'),
  mk('Vacheron Constantin', 'Fiftysix', 'Fiftysix Automatic', '4600E/000A-B442', 13900, '40 mm', 'Stainless Steel', 'Silver', 'Automatic Calibre 1326', '30 m', 'Alligator leather strap', ['classic-dress', 'luxury-watches'], 'VC Retail Guide', 'Entry haute horlogerie dress watch in steel.'),

  // 12. Jaeger-LeCoultre
  mk('Jaeger-LeCoultre', 'Reverso', 'Reverso Classic Monoface', 'Q3858522', 7500, '45.6 × 27.4 mm', 'Stainless Steel', 'Silver Guilloché', 'Manual Calibre 822', '30 m', 'Alligator leather strap', ['classic-dress', 'luxury-watches'], 'JLC US Retail', 'Reversible Art Deco case with small seconds.'),
  mk('Jaeger-LeCoultre', 'Reverso', 'Reverso Tribute Duoface', 'Q3988482', 12400, '47 × 28.3 mm', 'Stainless Steel', 'Blue / Silver Dual', 'Manual Calibre 854', '30 m', 'Fagliano strap', ['classic-dress', 'luxury-watches'], 'JLC US Retail', 'Two time zones on front and reverse dials.'),
  mk('Jaeger-LeCoultre', 'Polaris', 'Polaris Date', 'Q9068670', 10500, '42 mm', 'Stainless Steel', 'Black', 'Automatic Calibre 899', '200 m', 'Rubber strap', ['sport-watches', 'luxury-watches'], 'JLC US Retail', 'Inner-bezel sport diver with exhibition back.'),

  // 13. Tudor
  mk('Tudor', 'Black Bay', 'Black Bay 58 39mm', 'M79030N-0001', 4075, '39 mm', 'Stainless Steel', 'Black / Gilt', 'Automatic MT5402', '200 m', 'Steel rivet bracelet', ['sport-watches', 'automatic-watches'], 'Tudor US Retail', 'Vintage-proportioned COSC dive watch.'),
  mk('Tudor', 'Black Bay', 'Black Bay Chrono', 'M79360N-0002', 5900, '41 mm', 'Stainless Steel', 'White Panda', 'Automatic MT5813', '200 m', 'Steel bracelet', ['chronograph-watches', 'sport-watches'], 'Tudor US Retail', 'Column-wheel diver chronograph.'),
  mk('Tudor', 'Ranger', 'Ranger 39mm', 'M79950-0001', 3325, '39 mm', 'Stainless Steel', 'Black', 'Automatic MT5402', '100 m', 'Steel bracelet', ['sport-watches'], 'Tudor US Retail', 'Clean expedition watch with 70h power reserve.'),

  // 14. Longines
  mk('Longines', 'HydroConquest', 'HydroConquest 41mm Ceramic', 'L3.781.4.56.6', 1650, '41 mm', 'Stainless Steel', 'Black', 'Automatic L888', '300 m', 'Steel bracelet', ['sport-watches'], 'Longines US Retail', 'Accessible Swiss 300m ceramic-bezel diver.'),
  mk('Longines', 'Spirit', 'Spirit Zulu Time 39mm', 'L3.802.4.63.6', 3150, '39 mm', 'Stainless Steel', 'Anthracite', 'Automatic L844.4 COSC', '100 m', 'Steel bracelet', ['sport-watches', 'automatic-watches'], 'Longines US Retail', 'True GMT traveller watch with ceramic bezel.'),
  mk('Longines', 'Master Collection', 'Master Collection Automatic', 'L2.793.4.78.3', 2575, '40 mm', 'Stainless Steel', 'Barleycorn Silver', 'Automatic L888', '30 m', 'Leather strap', ['classic-dress'], 'Longines US Retail', 'Classic blued-hand dress timepiece.'),

  // 15. Bvlgari
  mk('Bvlgari', 'Octo Finissimo', 'Octo Finissimo Automatic Steel', '103431', 13400, '40 mm', 'Stainless Steel', 'Black Lacquer', 'Automatic BVL 138', '100 m', 'Integrated Steel bracelet', ['luxury-watches', 'automatic-watches'], 'Bvlgari US Retail', 'Ultra-thin micro-rotor architectural steel watch.'),
  mk('Bvlgari', 'Octo Roma', 'Octo Roma Automatic', '103739', 8600, '41 mm', 'Stainless Steel', 'Blue Clous de Paris', 'Automatic BVL 191', '100 m', 'Steel bracelet', ['luxury-watches', 'sport-watches'], 'Bvlgari US Retail', 'Rounded octagonal sport-luxury watch.'),

  // 16. Chopard
  mk('Chopard', 'Happy Sport', 'Happy Sport 33mm', '278573-3007', 5900, '33 mm', 'Stainless Steel', 'Silver / Floating Diamonds', 'Automatic', '30 m', 'Steel bracelet', ['womens-watches', 'diamond-watches', 'luxury-watches'], 'Chopard US Retail', 'Signature free-moving dancing diamonds dial.'),
  mk('Chopard', 'Alpine Eagle', 'Alpine Eagle 41 Slate Grey', '298600-3001', 16100, '41 mm', 'Lucent Steel', 'Slate Grey', 'Automatic 01.01-C', '100 m', 'Integrated Steel bracelet', ['luxury-watches', 'sport-watches'], 'Chopard US Retail', 'Textured iris dial with COSC chronometer movement.'),

  // 17. Panerai
  mk('Panerai', 'Luminor', 'Luminor Base Logo 44mm', 'PAM01086', 6300, '44 mm', 'Stainless Steel', 'Black', 'Manual P.6000', '100 m', 'Calfskin leather strap', ['sport-watches', 'mens-watches'], 'Panerai US Retail', 'Signature crown-guard cushion case with 3-day reserve.'),
  mk('Panerai', 'Luminor', 'Luminor Marina 44mm', 'PAM01312', 9100, '44 mm', 'Stainless Steel', 'Black Sandwich', 'Automatic P.9010', '300 m', 'Alligator leather strap', ['sport-watches', 'luxury-watches'], 'Panerai US Retail', 'Iconic luminous sandwich dial with small seconds.'),

  // 18. Zenith
  mk('Zenith', 'Chronomaster Sport', 'Chronomaster Sport Steel', '03.3100.3600/69.M3100', 11800, '41 mm', 'Stainless Steel', 'White Tricolour', 'Automatic El Primero 3600', '100 m', 'Steel bracelet', ['chronograph-watches', 'luxury-watches'], 'Zenith US Retail', '1/10th-second high-frequency El Primero chronograph.'),
  mk('Zenith', 'Defy', 'Defy Skyline 41mm', '03.9300.3620/51.I001', 9400, '41 mm', 'Stainless Steel', 'Blue Starburst', 'Automatic El Primero 3620', '100 m', 'Integrated Steel bracelet', ['luxury-watches', 'sport-watches'], 'Zenith US Retail', 'Angular integrated-bracelet sport watch.'),

  // 19. Blancpain
  mk('Blancpain', 'Fifty Fathoms', 'Fifty Fathoms Automatique 45mm', '5015-1130-52B', 17300, '45 mm', 'Stainless Steel', 'Black', 'Automatic Calibre 1315', '300 m', 'Sail-canvas strap', ['sport-watches', 'luxury-watches'], 'Blancpain US Retail', 'Historic luxury dive watch with sapphire bezel.'),
  mk('Blancpain', 'Fifty Fathoms', 'Fifty Fathoms Bathyscaphe', '5000-1110-B52A', 12400, '43 mm', 'Stainless Steel', 'Meteor Grey', 'Automatic Calibre 1315', '300 m', 'Sail-canvas strap', ['sport-watches', 'luxury-watches'], 'Blancpain US Retail', 'Streamlined modern Fifty Fathoms diver.'),

  // 20. Breguet
  mk('Breguet', 'Classique', 'Classique 5157 Ultra-Thin', '5157BA/11/9V6', 21500, '38 mm', '18k Yellow Gold', 'Silvered Guilloché', 'Automatic Calibre 502.3', '30 m', 'Alligator leather strap', ['classic-dress', 'gold-watches', 'luxury-watches'], 'Breguet US Retail', 'Coin-edge gold case with hand-turned guilloché dial.'),
  mk('Breguet', 'Marine', 'Marine 5517 Titanium', '5517TI/G2/TZ0', 20600, '40 mm', 'Titanium', 'Slate Grey', 'Automatic Calibre 777A', '100 m', 'Rubber or Titanium', ['sport-watches', 'luxury-watches'], 'Breguet US Retail', 'Contemporary marine luxury timepiece in titanium.'),

  // 21. A. Lange & Söhne
  mk('A. Lange & Söhne', 'Lange 1', 'Lange 1 18k Pink Gold', '191.032', 43900, '38.5 mm', '18k Pink Gold', 'Silver', 'Manual Calibre L121.1', '30 m', 'Alligator leather strap', ['classic-dress', 'gold-watches', 'luxury-watches'], 'ALS Retail Guide', 'Asymmetric outsize-date Glashütte icon.'),
  mk('A. Lange & Söhne', 'Saxonia', 'Saxonia Thin White Gold', '205.086', 29000, '39 mm', '18k White Gold', 'Copper Blue Goldstone', 'Manual Calibre L093.1', '30 m', 'Alligator leather strap', ['classic-dress', 'luxury-watches'], 'ALS Retail Guide', 'Starry aventurine-style dress watch.'),

  // 22. Grand Seiko
  mk('Grand Seiko', 'Heritage Collection', 'Snowflake Spring Drive', 'SBGA211', 6200, '41 mm', 'High-Intensity Titanium', 'Snowflake White', 'Spring Drive 9R65', '100 m', 'Titanium bracelet', ['luxury-watches', 'classic-dress'], 'Grand Seiko US Retail', 'Iconic textured white dial powered by sweeping Spring Drive.'),
  mk('Grand Seiko', 'Evolution 9', 'White Birch Hi-Beat', 'SLGH005', 9100, '40 mm', 'Stainless Steel', 'White Birch', 'Automatic Hi-Beat 9SA5', '100 m', 'Steel bracelet', ['luxury-watches', 'automatic-watches'], 'Grand Seiko US Retail', 'GPHG-winning sculpted birch dial with 80h reserve.'),

  // 23. Seiko (Affordable to Mid-tier)
  mk('Seiko', 'Prospex', 'Prospex 1965 Diver Modern', 'SPB143', 1200, '40.5 mm', 'Stainless Steel', 'Charcoal Grey', 'Automatic 6R35', '200 m', 'Steel bracelet', ['sport-watches', 'automatic-watches'], 'Seiko US Retail', 'Beloved mid-size mechanical dive watch with 70h reserve.'),
  mk('Seiko', 'Prospex', 'Prospex Speedtimer Solar', 'SSC913', 675, '41.4 mm', 'Stainless Steel', 'Black / White Subdials', 'Solar Chronograph V192', '100 m', 'Steel bracelet', ['chronograph-watches', 'sport-watches'], 'Seiko US Retail', 'Everyday grab-and-go solar chronograph.'),

  // 24. Citizen
  mk('Citizen', 'Eco-Drive', 'Promaster Diver Eco-Drive', 'BN0150-28E', 350, '44 mm', 'Stainless Steel', 'Black', 'Eco-Drive Solar E168', '200 m', 'Black polyurethane strap', ['sport-watches', 'everyday-watches'], 'Citizen US Retail', 'ISO-compliant solar dive watch — never needs battery swaps.'),
  mk('Citizen', 'Eco-Drive', 'Eco-Drive Blue Angels World Time', 'AT8020-03L', 595, '43 mm', 'Stainless Steel', 'Blue / Yellow Accents', 'Eco-Drive Radio-Controlled', '200 m', 'Blue leather strap', ['chronograph-watches', 'everyday-watches'], 'Citizen US Retail', 'Perpetual calendar atomic-synced pilot chronograph.'),

  // 25. Casio (G-Shock affordable & flagship)
  mk('Casio', 'G-Shock', 'G-Shock Classic Square', 'DW5600E-1V', 75, '42.8 mm', 'Resin', 'Black Digital', 'Quartz Shock-Resistant', '200 m', 'Black resin strap', ['everyday-watches', 'sport-watches'], 'Casio US Retail', 'Rugged everyday digital icon built for impact protection.'),
  mk('Casio', 'G-Shock', 'G-Shock CasiOak Octagon', 'GA2100-1A', 99, '45.4 mm', 'Carbon Core Resin', 'Black', 'Analog-Digital Quartz', '200 m', 'Black resin strap', ['everyday-watches', 'sport-watches'], 'Casio US Retail', 'Slim octagonal G-Shock widely popular for daily wear.'),
  mk('Casio', 'G-Shock', 'G-Shock Rangeman Solar', 'GW-9400-1', 330, '53.5 mm', 'Resin / Steel Bezel', 'Black Digital', 'Tough Solar Triple Sensor', '200 m', 'Resin strap', ['sport-watches'], 'Casio US Retail', 'Master of G survival watch with altimeter & compass.'),

  // 26. Tissot
  mk('Tissot', 'PRX', 'PRX Quartz 40mm Blue', 'T137.410.11.041.00', 395, '40 mm', 'Stainless Steel', 'Sunray Blue', 'Swiss Quartz ETA F06.115', '100 m', 'Integrated Steel bracelet', ['everyday-watches', 'classic-dress'], 'Tissot US Retail', 'Slim 1970s integrated-bracelet Swiss classic.'),
  mk('Tissot', 'PRX', 'PRX Powermatic 80 Green', 'T137.407.11.091.00', 725, '40 mm', 'Stainless Steel', 'Waffle Green', 'Automatic Powermatic 80', '100 m', 'Integrated Steel bracelet', ['automatic-watches', 'classic-dress'], 'Tissot US Retail', 'Automatic waffle-dial PRX with 80-hour power reserve.'),

  // 27. Rado
  mk('Rado', 'Captain Cook', 'Captain Cook Automatic 42mm Blue', 'R32505203', 2200, '42 mm', 'Stainless Steel', 'Blue', 'Automatic R763', '300 m', 'Steel bracelet', ['sport-watches', 'automatic-watches'], 'Rado US Retail', 'Ceramic-bezel retro diver with 80h reserve.'),
  mk('Rado', 'Captain Cook', 'Captain Cook High-Tech Ceramic Skeleton', 'R32127152', 3600, '43 mm', 'High-Tech Ceramic', 'Skeleton', 'Automatic R808', '300 m', 'Ceramic bracelet', ['automatic-watches', 'sport-watches'], 'Rado US Retail', 'Openworked ceramic diver resistant to scratches.'),

  // 28. Hamilton
  mk('Hamilton', 'Khaki Field', 'Khaki Field Mechanical 38mm', 'H69439931', 595, '38 mm', 'Stainless Steel', 'Black', 'Manual H-50', '50 m', 'NATO strap', ['everyday-watches', 'sport-watches'], 'Hamilton US Retail', 'Authentic military-inspired hand-wound field watch.'),
  mk('Hamilton', 'Khaki Field', 'Khaki Field Murph 38mm', 'H70405130', 995, '38 mm', 'Stainless Steel', 'Black', 'Automatic H-10', '100 m', 'Steel bracelet', ['automatic-watches', 'everyday-watches'], 'Hamilton US Retail', 'Cinema-famed versatile everyday automatic field watch.'),

  // 29. Bulova
  mk('Bulova', 'Lunar Pilot', 'Lunar Pilot Panda 43.5mm', '98K112', 895, '43.5 mm', 'Stainless Steel', 'White / Blue Panda', 'High-Precision Quartz 262kHz', '50 m', 'Steel & Leather straps', ['chronograph-watches'], 'Bulova US Retail', 'Apollo 15 heritage chronograph with smooth sweep.'),
  mk('Bulova', 'Lunar Pilot', 'Lunar Pilot Classic Black', '96K111', 750, '43.5 mm', 'Stainless Steel', 'Black', 'High-Precision Quartz 262kHz', '50 m', 'Steel & Leather straps', ['chronograph-watches'], 'Bulova US Retail', 'Compact 43.5mm space-heritage chronograph.'),

  // 30. Timex (Ultra-affordable)
  mk('Timex', 'Weekender', 'Weekender 38mm Fabric Strap', 'TW2R63100', 55, '38 mm', 'Brass / Low-Lead Case', 'Cream', 'Analog Quartz (Indiglo)', '30 m', 'Slip-thru nylon strap', ['everyday-watches'], 'Timex US Retail', 'Lightweight affordable everyday timepiece with Indiglo.'),
  mk('Timex', 'Weekender', 'Weekender Chronograph 40mm', 'TW2W86000', 89, '40 mm', 'Brass Case', 'Cream / Blue', 'Quartz Chronograph', '30 m', 'Leather / Fabric strap', ['everyday-watches', 'chronograph-watches'], 'Timex US Retail', 'Budget-friendly casual chronograph.'),

  // 31. Orient
  mk('Orient', 'Bambino', 'Bambino Version 7 Automatic', 'RA-AC0003S10B', 250, '40.5 mm', 'Stainless Steel', 'Ivory', 'Automatic F6724', '30 m', 'Brown leather strap', ['everyday-watches', 'classic-dress', 'automatic-watches'], 'Orient US Retail', 'Domed-crystal mechanical dress icon under ₦400k.'),
  mk('Orient', 'Bambino', 'Bambino Small Seconds', 'RA-AP0101B', 295, '38.4 mm', 'Stainless Steel', 'Black', 'Automatic F6222', '30 m', 'Black leather strap', ['everyday-watches', 'classic-dress', 'automatic-watches'], 'Orient US Retail', 'Refined 38.4mm vintage small-seconds automatic.'),

  // 32. Mido
  mk('Mido', 'Ocean Star', 'Ocean Star 200 Blue', 'M026.930.11.041.00', 950, '41 mm', 'Stainless Steel', 'Blue', 'Automatic Calibre 80', '200 m', 'Steel bracelet', ['sport-watches', 'automatic-watches'], 'Mido US Retail', 'Swiss diver offering 80-hour power reserve.'),
  mk('Mido', 'Ocean Star', 'Ocean Star Decompression Worldtimer', 'M026.829.17.051.00', 1400, '40.5 mm', 'Stainless Steel', 'Black / Rainbow Scale', 'Automatic Calibre 80 GMT', '200 m', 'Rubber strap', ['sport-watches'], 'Mido US Retail', 'Retro decompression scale paired with true GMT.'),

  // 33. Maurice Lacroix
  mk('Maurice Lacroix', 'AIKON', 'AIKON Automatic 42mm Blue', 'AI6008-SS002-430-1', 2650, '42 mm', 'Stainless Steel', 'Clous de Paris Blue', 'Automatic ML115', '200 m', 'Integrated Steel bracelet', ['sport-watches', 'automatic-watches'], 'ML US Retail', 'Six-arm bezel urban sport watch.'),
  mk('Maurice Lacroix', 'AIKON', 'AIKON Automatic Skeleton 39mm', 'AI6007-SS002-030-1', 4150, '39 mm', 'Stainless Steel', 'Skeleton', 'Automatic ML115', '200 m', 'Integrated Steel bracelet', ['automatic-watches', 'luxury-watches'], 'ML US Retail', 'Compact openworked integrated sports watch.'),

  // 34. Piaget
  mk('Piaget', 'Altiplano', 'Altiplano Ultimate Automatic Rose Gold', 'G0A48125', 34080, '41 mm', '18k Rose Gold', 'Slate / Off-Centre', 'Automatic 910P', '20 m', 'Alligator leather strap', ['classic-dress', 'gold-watches', 'luxury-watches'], 'Piaget Retail Guide', 'Record-slim integrated movement dress piece.'),
  mk('Piaget', 'Altiplano', 'Altiplano Manual 38mm Rose Gold', 'G0A40112', 17000, '38 mm', '18k Rose Gold', 'White', 'Manual 430P', '30 m', 'Alligator leather strap', ['classic-dress', 'gold-watches'], 'Piaget Retail Guide', 'Refined ultra-thin manual dress watch.'),

  // 35. Ulysse Nardin
  mk('Ulysse Nardin', 'Freak', 'Freak X 41mm Steel', '2323-500-1A/0A', 41200, '41 mm', 'Stainless Steel', 'Blue / Carrousel', 'Automatic UN-230', '50 m', 'Rubber or leather strap', ['luxury-watches', 'limited-collections'], 'UN Retail Guide', 'Dial-less rotating movement telling time.'),
  mk('Ulysse Nardin', 'Freak', 'Freak One Titanium', '2405-500-2A/3D', 66000, '44 mm', 'Titanium / Rose Gold Bezel', 'Black / Carrousel', 'Automatic UN-240', '30 m', 'Rubber strap', ['luxury-watches', 'limited-collections'], 'UN Retail Guide', 'Crown-less avant-garde flagship carrousel.'),

  // 36. Franck Muller
  mk('Franck Muller', 'Vanguard', 'Vanguard Automatic Titanium 45mm', 'V 45 SC DT TT', 10500, '45 mm', 'Titanium', 'Black / Bold Numerals', 'Automatic FM 0800', '30 m', 'Rubber/Leather hybrid', ['luxury-watches', 'mens-watches'], 'FM Retail Guide', 'Curved tonneau case with expressive numerals.'),
  mk('Franck Muller', 'Vanguard', 'Vanguard Skeleton Rose Gold', 'V 45 S6 SQT 5N', 24000, '45 mm', '18k Rose Gold', 'Skeleton', 'Manual FM 1740', '30 m', 'Alligator strap', ['luxury-watches', 'gold-watches', 'automatic-watches'], 'FM Retail Guide', 'Architectural skeletonised tonneau timepiece.'),

  // 37. H. Moser & Cie.
  mk('H. Moser & Cie.', 'Endeavour', 'Endeavour Centre Seconds Concept', '1200-1233', 24000, '40 mm', 'Stainless Steel / Gold', 'Fumé Minimalist', 'Automatic HMC 200', '30 m', 'Kudu leather strap', ['classic-dress', 'luxury-watches'], 'Moser Retail Guide', 'Minimalist logo-free fumé dial craftsmanship.'),

  // 38. Nomos Glashütte
  mk('Nomos Glashütte', 'Tangente', 'Tangente 38 Manual', '164', 2400, '37.5 mm', 'Stainless Steel', 'White Silver-Plated', 'Manual Alpha', '30 m', 'Horween shell cordovan', ['classic-dress', 'everyday-watches'], 'Nomos US Retail', 'Bauhaus-inspired German mechanical classic.'),
  mk('Nomos Glashütte', 'Tangente', 'Tangente Neomatik 39', '144', 4400, '38.5 mm', 'Stainless Steel', 'White Silver-Plated', 'Automatic DUW 3001', '50 m', 'Shell cordovan strap', ['classic-dress', 'automatic-watches'], 'Nomos US Retail', 'Slim in-house Neomatik Bauhaus dress watch.'),

  // 39. Fossil (Affordable fashion)
  mk('Fossil', 'Machine', 'Machine Three-Hand / Chrono', 'FS6095', 175, '42 mm', 'Stainless Steel', 'Black Textured', 'Quartz Chronograph', '50 m', 'Steel bracelet', ['everyday-watches', 'chronograph-watches'], 'Fossil US Retail', 'Industrial knurled-bezel affordable everyday watch.'),
  mk('Fossil', 'Machine', 'Machine Smoke Stainless', 'FS6101', 195, '42 mm', 'Smoke Stainless Steel', 'Black / Charcoal', 'Quartz Chronograph', '50 m', 'Smoke steel bracelet', ['everyday-watches', 'chronograph-watches'], 'Fossil US Retail', 'Bold gunmetal everyday chronograph.'),

  // 40. Michael Kors (Affordable luxury fashion)
  mk('Michael Kors', 'Lexington', 'Lexington Chronograph Gold-Tone', 'MK8286', 275, '45 mm', 'Gold-Tone Stainless Steel', 'Champagne / Gold', 'Quartz Chronograph', '100 m', 'Gold-tone steel bracelet', ['gold-watches', 'everyday-watches', 'mens-watches'], 'Michael Kors US Retail', 'Oversized gold-tone fluted-bezel fashion chronograph.'),
  mk('Michael Kors', 'Lexington', 'Lexington Mini / Mid Two-Tone', 'MK5569', 250, '38 mm', 'Two-Tone Stainless Steel', 'Champagne', 'Quartz Chronograph', '100 m', 'Two-tone steel bracelet', ['womens-watches', 'gold-watches', 'everyday-watches'], 'Michael Kors US Retail', 'Polished two-tone fluted-bezel everyday watch.'),
];
