// Extra sample catalog: parts (brakes, wheels, tires, drivetrain, cockpit), more accessories and bikes.
// Safe on live data: it only adds categories/products whose slug does not exist yet.
//
//   npm run catalog     (from the project root)
import './env.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { read, transact } from './lib/jsonDb.js';
import { UPLOADS_DIR } from './lib/paths.js';
import { newId } from './lib/util.js';
import { syncTotals } from './lib/variants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(__dirname, '../client/src/assets/images/products');

export const EXTRA_CATEGORIES = [
  { slug: 'city-bikes', name: 'City Bikes', description: 'Comfortable, upright bikes for errands, school and the daily commute.' },
  { slug: 'brakes', name: 'Brakes', description: 'Disc and rim brakes, pads and rotors to stop with confidence.' },
  { slug: 'wheels-rims', name: 'Wheels & Rims', description: 'Complete wheelsets and rims for trail, road and everyday riding.' },
  { slug: 'tires-tubes', name: 'Tires & Tubes', description: 'Grip for every surface, plus tubes to keep you rolling.' },
  { slug: 'drivetrain', name: 'Drivetrain', description: 'Chains, cassettes, derailleurs, cranks and pedals.' },
  { slug: 'cockpit-saddles', name: 'Cockpit & Saddles', description: 'Handlebars, stems, grips, saddles and seatposts for a better fit.' },
];

const v = (color, size, stock, sku) => ({ color, size, stock, sku });
const specs = (o) => o;

// image: number of photos in assets (<slug>-1.jpg ...). colorImages: { color: photoNumber }.
export const EXTRA_PRODUCTS = [
  // ---------- Bikes ----------
  { slug: 'talampas-trail-27-5', name: 'Talampas Trail 27.5', brand: 'Talampas', category: 'mountain-bikes', price: 15900, compareAtPrice: 17500, featured: true, shippingClass: 'bulky', images: 1,
    shortDescription: 'A nimble 27.5 inch hardtail for beginners and smaller riders.',
    description: 'Quick handling, a lockout fork and reliable hydraulic brakes. The Talampas Trail 27.5 is a great first mountain bike that is easy to ride on tight trails and city streets.',
    specs: specs({ Frame: '6061 Aluminum', Fork: '100mm coil, lockout', 'Wheel Size': '27.5 inch', Drivetrain: '1x9 speed', Brakes: 'Hydraulic disc', Weight: '14.2 kg' }),
    variants: [v('Matte Black', 'S', 4, 'PB-TT275-BK-S'), v('Matte Black', 'M', 5, 'PB-TT275-BK-M'), v('Matte Black', 'L', 3, 'PB-TT275-BK-L')] },
  { slug: 'habagat-endurance-105', name: 'Habagat Endurance 105', brand: 'Habagat', category: 'road-bikes', price: 58900, featured: true, shippingClass: 'bulky', images: 1,
    shortDescription: 'Carbon endurance road bike with 2x12 shifting for long, comfortable rides.',
    description: 'A relaxed position, room for 32mm tires and a smooth carbon frame make the Endurance 105 ideal for long weekend rides and sportive events.',
    specs: specs({ Frame: 'Carbon, endurance geometry', Fork: 'Full carbon', 'Wheel Size': '700c', Drivetrain: '2x12 speed', Brakes: 'Hydraulic disc', Weight: '8.6 kg' }),
    variants: [v('Ocean Green', '50', 2, 'PB-HE105-50'), v('Ocean Green', '52', 3, 'PB-HE105-52'), v('Ocean Green', '54', 3, 'PB-HE105-54'), v('Ocean Green', '56', 2, 'PB-HE105-56')] },
  { slug: 'agos-fold-e-20', name: 'Agos Fold-E 20', brand: 'Agos', category: 'e-bikes', price: 42500, shippingClass: 'bulky', images: 2,
    shortDescription: 'Folding e-bike that fits in a car trunk or a condo elevator.',
    description: 'Fold it in seconds, carry it into the office and ride up to 50 km on one charge. Perfect for mixed commutes with the MRT or a car.',
    specs: specs({ Frame: 'Aluminum, folding', 'Wheel Size': '20 inch', Drivetrain: '1x7 speed', Brakes: 'Mechanical disc', Weight: '19.5 kg', Motor: '250W rear hub', Battery: '36V 10Ah, removable', Range: 'Up to 50 km' }),
    variants: [v('Graphite', '', 3, 'PB-AFE20-GR'), v('Black', '', 2, 'PB-AFE20-BK')], colorImages: { Graphite: 1, Black: 2 } },
  { slug: 'lakbay-city-7', name: 'Lakbay City 7', brand: 'Lakbay', category: 'city-bikes', price: 12900, featured: true, shippingClass: 'bulky', images: 2,
    shortDescription: 'Upright city bike with a basket mount, fenders and 7 speeds.',
    description: 'Sit up, look around and ride in your office clothes. Fenders and a chain guard keep you clean, and the 7-speed hub handles flyovers with ease.',
    specs: specs({ Frame: 'Step-through aluminum', 'Wheel Size': '700c', Drivetrain: '7 speed', Brakes: 'V-brake', Weight: '15.8 kg', Extras: 'Fenders, chain guard, kickstand, rear rack' }),
    variants: [v('Burgundy', '', 5, 'PB-LC7-BG'), v('Sage', '', 4, 'PB-LC7-SG')], colorImages: { Burgundy: 1, Sage: 2 } },
  { slug: 'batang-bmx-20', name: 'Batang BMX 20"', brand: 'Padyak', category: 'kids-bikes', price: 9800, shippingClass: 'medium', images: 1,
    shortDescription: 'Tough 20 inch BMX for teens learning tricks at the skatepark.',
    description: 'A hi-ten steel frame, 360 degree rotor and pegs included. Built to take drops and keep going.',
    specs: specs({ Frame: 'Hi-ten steel', 'Wheel Size': '20 inch', Drivetrain: 'Single speed, 25/9', Brakes: 'U-brake with rotor', Weight: '11.4 kg', Extras: '4 pegs' }),
    variants: [v('Chrome', '', 6, 'PB-BMX20-CH'), v('Black', '', 4, 'PB-BMX20-BK')] },
  { slug: 'batang-balance-12', name: 'Batang Balance 12"', brand: 'Padyak', category: 'kids-bikes', price: 2950, shippingClass: 'medium', images: 1,
    shortDescription: 'Pedal-free balance bike that teaches toddlers to ride.',
    description: 'For ages 2 to 4. Kids learn balance first, so moving to a pedal bike later is quick and without training wheels.',
    specs: specs({ Frame: 'Aluminum', 'Wheel Size': '12 inch, foam tires', Weight: '3.1 kg', 'Rider height': '85 to 105 cm' }),
    variants: [v('Orange', '', 10, 'PB-BAL12-OR'), v('Blue', '', 8, 'PB-BAL12-BL')] },

  // ---------- Brakes ----------
  { slug: 'preno-hydraulic-disc-set', name: 'Preno Hydraulic Disc Brake Set', brand: 'Preno', category: 'brakes', price: 4850, compareAtPrice: 5400, featured: true, shippingClass: 'small', images: 2,
    shortDescription: 'Front and rear 2-piston hydraulic brakes, pre-bled and ready to install.',
    description: 'Strong, quiet stopping with one-finger levers. Comes pre-bled with hoses cut long enough for most mountain and gravel bikes. Rotors sold separately.',
    specs: specs({ Type: 'Hydraulic disc, 2-piston', Mount: 'Post mount', Fluid: 'Mineral oil', Includes: 'Front and rear lever and caliper, resin pads', Weight: '520 g per pair' }),
    variants: [v('Black', '', 12, 'PR-HD2-BK')] },
  { slug: 'preno-mechanical-disc-caliper', name: 'Preno Mechanical Disc Caliper', brand: 'Preno', category: 'brakes', price: 950, shippingClass: 'small', images: 1,
    shortDescription: 'Cable-pull disc caliper, an easy upgrade from rim brakes.',
    description: 'Works with standard road or MTB levers depending on the version. Tool-free pad adjustment knob.',
    specs: specs({ Type: 'Mechanical disc', Mount: 'Post mount, IS adapter included', Pads: 'Resin' }),
    variants: [v('', 'MTB pull', 15, 'PR-MD-MTB'), v('', 'Road pull', 10, 'PR-MD-RD')] },
  { slug: 'preno-v-brake-set', name: 'Preno V-Brake Set', brand: 'Preno', category: 'brakes', price: 680, shippingClass: 'small', images: 1,
    shortDescription: 'Front and rear V-brake arms with pads, for city and kids bikes.',
    description: 'Simple, light and easy to service. Includes cartridge pads that fit most rims.',
    specs: specs({ Type: 'Linear pull rim brake', Includes: 'Front and rear arms, pads, noodles', Material: 'Aluminum arms' }),
    variants: [v('Silver', '', 20, 'PR-VB-SL'), v('Black', '', 18, 'PR-VB-BK')] },
  { slug: 'preno-resin-disc-pads', name: 'Preno Resin Disc Pads', brand: 'Preno', category: 'brakes', price: 320, shippingClass: 'small', images: 1,
    shortDescription: 'Quiet resin pads with strong bite in wet and dry conditions.',
    description: 'One pair per pack. Check your caliper model before ordering.',
    specs: specs({ Compound: 'Resin (organic)', Pack: '1 pair', 'Best for': 'Trail, commuting, gravel' }),
    variants: [v('', 'Shimano 2-piston fit', 40, 'PR-PAD-S2'), v('', 'SRAM Level fit', 25, 'PR-PAD-SL')] },
  { slug: 'preno-disc-rotor', name: 'Preno Disc Rotor', brand: 'Preno', category: 'brakes', price: 690, shippingClass: 'small', images: 1,
    shortDescription: 'Stainless 6-bolt rotor that runs cool and true.',
    description: 'Bigger rotors give more power and less fade on long descents. Bolts included.',
    specs: specs({ Mount: '6-bolt', Material: 'Stainless steel', Includes: 'Rotor bolts' }),
    variants: [v('', '160mm', 25, 'PR-ROT-160'), v('', '180mm', 20, 'PR-ROT-180'), v('', '203mm', 10, 'PR-ROT-203')] },

  // ---------- Wheels & Rims ----------
  { slug: 'gulong-trail-29-wheelset', name: 'Gulong Trail 29 Wheelset', brand: 'Gulong', category: 'wheels-rims', price: 9500, shippingClass: 'medium', images: 1,
    shortDescription: 'Tubeless-ready 29 inch wheelset with sealed bearing hubs.',
    description: 'A big upgrade over stock wheels: lighter, stiffer and tubeless-ready. Hand-built and tensioned in our shop.',
    specs: specs({ Size: '29 inch', 'Rim width': '30mm internal', Hubs: 'Sealed bearing, 6-bolt', Axles: 'Boost 110/148 thru-axle', Freehub: 'HG or Micro Spline', Weight: '1,850 g' }),
    variants: [v('', 'HG freehub', 5, 'GL-T29-HG'), v('', 'Micro Spline', 3, 'GL-T29-MS')] },
  { slug: 'gulong-aero-carbon-700c-wheelset', name: 'Gulong Aero Carbon 700c Wheelset', brand: 'Gulong', category: 'wheels-rims', price: 38500, compareAtPrice: 42000, featured: true, shippingClass: 'medium', images: 1,
    shortDescription: '45mm deep carbon wheels for speed on the flats.',
    description: 'Aero rims, straight-pull spokes and disc brake hubs. Tubeless-ready and tested to 110 kg rider weight.',
    specs: specs({ Size: '700c', Depth: '45mm', Brake: 'Center Lock disc', Axles: '12mm thru-axle', Weight: '1,480 g' }),
    variants: [v('Black', '', 3, 'GL-AC45-BK')] },
  { slug: 'gulong-double-wall-rim-27-5', name: 'Gulong Double Wall Rim 27.5', brand: 'Gulong', category: 'wheels-rims', price: 1450, shippingClass: 'medium', images: 1,
    shortDescription: 'Double-wall aluminum rim for building or repairing trail wheels.',
    description: 'Strong, eyeletted and tubeless-ready. Ask our mechanics to build it into a wheel for you.',
    specs: specs({ Size: '27.5 inch', 'Internal width': '25mm', Holes: '32', Material: '6061 aluminum' }),
    variants: [v('Black', '32H', 10, 'GL-R275-32')] },
  { slug: 'gulong-classic-rim-26', name: 'Gulong Classic Rim 26', brand: 'Gulong', category: 'wheels-rims', price: 850, shippingClass: 'medium', images: 1,
    shortDescription: 'Durable 26 inch rim for older mountain bikes and city bikes.',
    description: 'Machined braking surface for V-brakes. A budget-friendly fix for bent rims.',
    specs: specs({ Size: '26 inch', Holes: '36', Brake: 'Rim brake', Material: 'Aluminum' }),
    variants: [v('Silver', '36H', 12, 'GL-R26-36')] },

  // ---------- Tires & Tubes ----------
  { slug: 'kapit-trail-tire-29', name: 'Kapit Trail Tire 29"', brand: 'Kapit', category: 'tires-tubes', price: 1650, featured: true, shippingClass: 'small', images: 2,
    shortDescription: 'Aggressive trail tread that grips on loose Rizal dirt and roots.',
    description: 'Tubeless-ready folding bead and a dual compound: soft on the shoulders for cornering, harder in the middle for rolling speed.',
    specs: specs({ Size: '29 x 2.35', Bead: 'Folding, tubeless-ready', Compound: 'Dual', TPI: '60' }),
    variants: [v('', '29 x 2.25', 14, 'KP-TT29-225'), v('', '29 x 2.35', 18, 'KP-TT29-235'), v('', '27.5 x 2.35', 10, 'KP-TT275-235')] },
  { slug: 'kapit-road-tire-700c', name: 'Kapit Road Tire 700c', brand: 'Kapit', category: 'tires-tubes', price: 1350, shippingClass: 'small', images: 1,
    shortDescription: 'Fast, puncture-resistant road tire for training and racing.',
    description: 'A supple casing with a protection belt under the tread. Rolls fast and lasts long on Philippine roads.',
    specs: specs({ Bead: 'Folding', TPI: '120', Protection: 'Puncture belt' }),
    variants: [v('', '700 x 25', 20, 'KP-RD-25'), v('', '700 x 28', 16, 'KP-RD-28'), v('', '700 x 32', 10, 'KP-RD-32')] },
  { slug: 'kapit-gravel-tire-700c', name: 'Kapit Gravel Tire 700c', brand: 'Kapit', category: 'tires-tubes', price: 1550, shippingClass: 'small', images: 1,
    shortDescription: 'Fast center, grippy edges. One tire for pavement and dirt roads.',
    description: 'Tubeless-ready gravel tire with a smooth center line for paved sections and side knobs for loose corners.',
    specs: specs({ Bead: 'Folding, tubeless-ready', TPI: '60', Tread: 'File center, knobbed shoulders' }),
    variants: [v('Black', '700 x 40', 12, 'KP-GR-40'), v('Black', '700 x 45', 10, 'KP-GR-45')] },
  { slug: 'kapit-inner-tube', name: 'Kapit Inner Tube', brand: 'Kapit', category: 'tires-tubes', price: 220, shippingClass: 'small', images: 1,
    shortDescription: 'Butyl inner tube. Always carry a spare.',
    description: 'Choose your wheel size and valve type. Presta for most road and newer bikes, Schrader (car valve) for city and kids bikes.',
    specs: specs({ Material: 'Butyl rubber' }),
    variants: [v('', '700c Presta', 60, 'KP-TB-700P'), v('', '29" Presta', 40, 'KP-TB-29P'), v('', '27.5" Schrader', 35, 'KP-TB-275S'), v('', '20" Schrader', 30, 'KP-TB-20S')] },

  // ---------- Drivetrain ----------
  { slug: 'kadena-12-speed-chain', name: 'Kadena 12-Speed Chain', brand: 'Kadena', category: 'drivetrain', price: 1250, shippingClass: 'small', images: 1,
    shortDescription: 'Durable 126-link chain with a quick link.',
    description: 'Hollow pins and nickel plating for long life. Fits most 12-speed MTB and road drivetrains.',
    specs: specs({ Links: '126', Includes: 'Quick link', Compatibility: '12-speed' }),
    variants: [v('', '12-speed', 30, 'KD-CH12'), v('', '11-speed', 25, 'KD-CH11'), v('', '9-speed', 25, 'KD-CH9')] },
  { slug: 'kadena-11-50t-cassette', name: 'Kadena 11-50T Cassette', brand: 'Kadena', category: 'drivetrain', price: 3950, shippingClass: 'small', images: 1,
    shortDescription: 'Wide-range 12-speed cassette for steep climbs.',
    description: 'A 50 tooth climbing gear makes long Antipolo and Tanay climbs easier. Fits HG freehub bodies.',
    specs: specs({ Range: '11-50T', Speeds: '12', Freehub: 'HG', Weight: '540 g' }),
    variants: [v('Silver', '11-50T', 8, 'KD-CS1150')] },
  { slug: 'kadena-12-speed-rear-derailleur', name: 'Kadena 12-Speed Rear Derailleur', brand: 'Kadena', category: 'drivetrain', price: 3450, shippingClass: 'small', images: 1,
    shortDescription: 'Clutch rear derailleur that keeps the chain quiet on rough trails.',
    description: 'Long cage for up to 51T cassettes and a clutch to stop chain slap. Crisp, precise shifting.',
    specs: specs({ Speeds: '12', 'Max cog': '51T', Clutch: 'Yes', Weight: '320 g' }),
    variants: [v('Black', '', 9, 'KD-RD12')] },
  { slug: 'kadena-trail-crankset', name: 'Kadena Trail Crankset', brand: 'Kadena', category: 'drivetrain', price: 4650, shippingClass: 'small', images: 1,
    shortDescription: '1x crankset with a narrow-wide chainring for drop-free riding.',
    description: 'Hollow forged arms and a 32T narrow-wide chainring. Bottom bracket sold separately.',
    specs: specs({ Chainring: '32T narrow-wide', Spindle: '24mm', Material: 'Forged aluminum' }),
    variants: [v('', '170mm', 6, 'KD-CR-170'), v('', '175mm', 5, 'KD-CR-175')] },
  { slug: 'padyak-flat-pedals', name: 'Padyak Flat Pedals', brand: 'Padyak', category: 'drivetrain', price: 1290, featured: true, shippingClass: 'small', images: 2,
    shortDescription: 'Wide platform pedals with replaceable pins for solid grip.',
    description: 'Sealed bearings and a thin, concave body. Great for trail riding and everyday shoes.',
    specs: specs({ Body: 'Aluminum, concave', Pins: '10 per side, replaceable', Bearings: 'Sealed', Weight: '360 g per pair' }),
    variants: [v('Red', '', 15, 'PD-FP-RD'), v('Silver', '', 12, 'PD-FP-SL')], colorImages: { Red: 1, Silver: 2 } },

  // ---------- Cockpit & Saddles ----------
  { slug: 'manibela-riser-bar-780', name: 'Manibela Riser Bar 780mm', brand: 'Manibela', category: 'cockpit-saddles', price: 1350, shippingClass: 'small', images: 1,
    shortDescription: 'Wide riser handlebar for control on descents. Cut to your preferred width.',
    description: 'A 20mm rise and 780mm width give a confident, upright riding position.',
    specs: specs({ Width: '780mm', Rise: '20mm', Clamp: '31.8mm', Material: '7050 aluminum' }),
    variants: [v('Black', '', 14, 'MN-RB780')] },
  { slug: 'manibela-trail-stem', name: 'Manibela Trail Stem', brand: 'Manibela', category: 'cockpit-saddles', price: 990, shippingClass: 'small', images: 1,
    shortDescription: 'Short, stiff stem for quick steering on the trail.',
    description: 'CNC machined with a 4-bolt faceplate. Pick a shorter stem for quicker steering or a longer one for stability.',
    specs: specs({ Clamp: '31.8mm', Steerer: '1 1/8 inch', Rise: '0 degrees' }),
    variants: [v('', '40mm', 10, 'MN-ST40'), v('', '50mm', 12, 'MN-ST50'), v('', '70mm', 8, 'MN-ST70')] },
  { slug: 'upuan-comfort-saddle', name: 'Upuan Comfort Saddle', brand: 'Upuan', category: 'cockpit-saddles', price: 1450, shippingClass: 'small', images: 2,
    shortDescription: 'Padded saddle with a center channel for long rides.',
    description: 'Medium width, memory foam padding and a pressure relief channel. A favorite upgrade for riders who feel sore after an hour.',
    specs: specs({ Width: '145mm', Rails: 'Cr-Mo', Padding: 'Memory foam' }),
    variants: [v('Black', '', 16, 'UP-CS-BK'), v('White and Red', '', 8, 'UP-CS-WR')], colorImages: { Black: 1, 'White and Red': 2 } },
  { slug: 'manibela-lock-on-grips', name: 'Manibela Lock-On Grips', brand: 'Manibela', category: 'cockpit-saddles', price: 590, shippingClass: 'small', images: 1,
    shortDescription: 'Lock-on grips that never twist, even in the rain.',
    description: 'Soft rubber with a waffle pattern and an aluminum lock ring on the inside.',
    specs: specs({ Length: '135mm', Diameter: '31mm', Clamp: 'Single lock-on' }),
    variants: [v('Black', '', 25, 'MN-GR-BK'), v('Blue', '', 15, 'MN-GR-BL')] },
  { slug: 'upuan-dropper-post', name: 'Upuan Dropper Post', brand: 'Upuan', category: 'cockpit-saddles', price: 6900, compareAtPrice: 7500, shippingClass: 'small', images: 1,
    shortDescription: 'Lower your saddle on the fly for steep descents.',
    description: 'Internal routing, an ergonomic remote lever and infinite travel adjustment. Measure your frame before choosing travel.',
    specs: specs({ Routing: 'Internal', Remote: 'Included', Diameter: '30.9mm / 31.6mm' }),
    variants: [v('', '30.9mm, 125mm travel', 4, 'UP-DP-309-125'), v('', '31.6mm, 150mm travel', 4, 'UP-DP-316-150')] },

  // ---------- Accessories ----------
  { slug: 'hangin-floor-pump', name: 'Hangin Floor Pump', brand: 'Hangin', category: 'accessories', price: 1490, shippingClass: 'medium', images: 1,
    shortDescription: 'Steel floor pump with a gauge, up to 160 psi.',
    description: 'A big gauge at eye level and a dual head for Presta and Schrader valves. Every home with a bike needs one.',
    specs: specs({ 'Max pressure': '160 psi', Head: 'Presta and Schrader', Gauge: 'Analog, top mounted' }),
    variants: [v('Orange', '', 12, 'HG-FP-OR')] },
  { slug: 'baon-saddle-bag', name: 'Baon Saddle Bag', brand: 'Baon', category: 'accessories', price: 690, shippingClass: 'small', images: 1,
    shortDescription: 'Small water-resistant bag for a tube, tools and your phone.',
    description: 'Velcro straps fit any saddle. Reflective details for night rides.',
    specs: specs({ Capacity: '0.8 L', Material: 'Water-resistant nylon', Mount: 'Velcro straps' }),
    variants: [v('Black', '', 20, 'BN-SB-BK')] },
  { slug: 'ayos-16-in-1-multi-tool', name: 'Ayos 16-in-1 Multi-Tool', brand: 'Ayos', category: 'accessories', price: 850, featured: true, shippingClass: 'small', images: 1,
    shortDescription: 'Hex keys, Torx, screwdrivers and a chain breaker in your pocket.',
    description: 'Everything you need for trailside fixes in one compact, forged tool.',
    specs: specs({ Functions: '16', Includes: 'Hex 2 to 8mm, T25, chain breaker, spoke wrenches', Weight: '180 g' }),
    variants: [v('Silver', '', 30, 'AY-MT16')] },
  { slug: 'kamay-trail-gloves', name: 'Kamay Trail Gloves', brand: 'Kamay', category: 'accessories', price: 790, shippingClass: 'small', images: 2,
    shortDescription: 'Full-finger gloves with touchscreen tips and a light palm.',
    description: 'Breathable back, a thin padded palm for feel and silicone grip on the fingers.',
    specs: specs({ Fingers: 'Full finger', Touchscreen: 'Yes', Palm: 'Light padding' }),
    variants: [v('Black', 'S', 8, 'KM-TG-BK-S'), v('Black', 'M', 12, 'KM-TG-BK-M'), v('Black', 'L', 10, 'KM-TG-BK-L'), v('White', 'M', 6, 'KM-TG-WH-M'), v('White', 'L', 5, 'KM-TG-WH-L')], colorImages: { Black: 1, White: 2 } },
  { slug: 'kring-bike-bell', name: 'Kring Bike Bell', brand: 'Kring', category: 'accessories', price: 250, shippingClass: 'small', images: 2,
    shortDescription: 'Loud, clear bell that fits any handlebar.',
    description: 'Be heard by pedestrians and jeepneys alike. Tool-free mount.',
    specs: specs({ Mount: 'Fits 22 to 31.8mm bars', Material: 'Aluminum and brass' }),
    variants: [v('Yellow', '', 40, 'KR-BL-YL'), v('Brass', '', 20, 'KR-BL-BR')], colorImages: { Yellow: 1, Brass: 2 } },
  { slug: 'tayo-kickstand', name: 'Tayo Kickstand', brand: 'Tayo', category: 'accessories', price: 450, shippingClass: 'small', images: 1,
    shortDescription: 'Adjustable alloy kickstand for city and trekking bikes.',
    description: 'Mounts to the chainstay and adjusts to fit 24 to 29 inch wheels.',
    specs: specs({ Fits: '24 to 29 inch', Material: 'Aluminum', Mount: 'Chainstay' }),
    variants: [v('Silver', '', 25, 'TY-KS-SL')] },
];

const exists = (p) => fs.access(p).then(() => true, () => false);

/** Adds any missing extra categories and products. Returns counts. */
export async function addExtraCatalog() {
  const categories = await read('categories');
  let addedCats = 0;
  await transact('categories', (list) => {
    for (const c of EXTRA_CATEGORIES) {
      if (list.some((x) => x.slug === c.slug)) continue;
      list.push({ id: newId(), ...c, image: '', order: list.length + 1, createdAt: new Date().toISOString() });
      addedCats++;
    }
  });
  const cats = await read('categories');
  const products = await read('products');
  const now = Date.now();
  const added = [];
  for (const [i, p] of EXTRA_PRODUCTS.entries()) {
    if (products.some((x) => x.slug === p.slug)) continue;
    const cat = cats.find((c) => c.slug === p.category);
    if (!cat) continue;
    await fs.mkdir(path.join(UPLOADS_DIR, cat.slug), { recursive: true });
    const images = [];
    for (let n = 1; n <= p.images; n++) {
      const src = path.join(ASSETS, p.category, `${p.slug}-${n}.jpg`);
      if (!(await exists(src))) continue;
      const name = `sample-${p.slug}-${n}.jpg`;
      await fs.copyFile(src, path.join(UPLOADS_DIR, cat.slug, name));
      images.push(`/uploads/${cat.slug}/${name}`);
    }
    const colorImages = {};
    for (const [color, n] of Object.entries(p.colorImages || {})) if (images[n - 1]) colorImages[color] = images[n - 1];
    const product = {
      id: newId(),
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      categoryId: cat.id,
      price: p.price,
      compareAtPrice: p.compareAtPrice || null,
      sku: p.variants[0]?.sku?.split('-').slice(0, 2).join('-') || '',
      shortDescription: p.shortDescription,
      description: p.description,
      specs: p.specs,
      images,
      colorImages,
      variants: p.variants.map((x) => ({ id: newId(), color: x.color, size: x.size, sku: x.sku, stock: x.stock })),
      featured: Boolean(p.featured),
      active: true,
      shippingClass: p.shippingClass,
      // Spread creation times so "newest" sorting looks natural.
      createdAt: new Date(now - (EXTRA_PRODUCTS.length - i) * 3600_000).toISOString(),
    };
    syncTotals(product);
    added.push(product);
  }
  if (added.length) {
    await transact('products', (list) => {
      list.push(...added);
    });
  }
  // New categories use their first product photo as the tile image.
  const all = await read('products');
  await transact('categories', (list) => {
    for (const c of list) if (!c.image) c.image = all.find((x) => x.categoryId === c.id && x.images?.length)?.images[0] || '';
  });
  return { categories: addedCats, products: added.length, skippedExisting: EXTRA_PRODUCTS.length - added.length, totalCategories: categories.length + addedCats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  addExtraCatalog()
    .then((r) => console.log(`Added ${r.categories} categories and ${r.products} products (${r.skippedExisting} already existed). Restart the server if it is running.`))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
