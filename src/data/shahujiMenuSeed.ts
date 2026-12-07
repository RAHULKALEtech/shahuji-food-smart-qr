import {
  DiningTable,
  MenuCategory,
  MenuItem,
  PortionPrice,
  RestaurantSettings,
} from '../types/restaurant';

export const FIXED_WHATSAPP_NUMBER = '+919960509135' as const;
export const RESTAURANT_ID = 'SHAHUJI_FOOD_JSR';

export const DEFAULT_SETTINGS: RestaurantSettings = {
  id: 'primary',
  restaurantId: RESTAURANT_ID,
  name: 'SHAHUJI FOOD',
  tagline: 'Authentic South Indian & Indo-Chinese Kitchen · Special Price Menu',
  address: 'Jamshedpur (JSR), Jharkhand, India',
  contactPhone: '+91 99605 09135',
  fixedWhatsAppNumber: FIXED_WHATSAPP_NUMBER,
  taxPercent: 0,
  taxLabel: 'GST',
  currencySymbol: '₹',
  enableWhatsAppNotifications: true,
  enableSoundAlerts: true,
  showUnavailableItems: true,
  updatedAt: Date.now(),
};

export const INITIAL_CATEGORIES: MenuCategory[] = [
  { id: 'cat-south-indian', name: 'South Indian', slug: 'south-indian', description: 'Fresh morning tiffins with hot sambar & coconut chutney', sortOrder: 1, active: true },
  { id: 'cat-simple-delight', name: 'Simple Delight', slug: 'simple-delight', description: 'Classic crisp dosas straight from the tawa', sortOrder: 2, active: true },
  { id: 'cat-ghee-dosa', name: 'Ghee Dosa', slug: 'ghee-dosa', description: 'Aromatic pure-ghee roasted dosas', sortOrder: 3, active: true },
  { id: 'cat-maggie-dosa', name: 'Maggie Dosa', slug: 'maggie-dosa', description: 'Fusion dosas stuffed with masala Maggie & cheese', sortOrder: 4, active: true },
  { id: 'cat-delicious-dosa', name: 'Delicious Dosa', slug: 'delicious-dosa', description: 'Loaded signature paneer & cheese dosas', sortOrder: 5, active: true },
  { id: 'cat-chinese-dosa', name: 'Chinese Dosa', slug: 'chinese-dosa', description: 'Desi-Chinese fillings wrapped in golden dosa', sortOrder: 6, active: true },
  { id: 'cat-uttapam', name: 'Uttapam', slug: 'uttapam', description: 'Thick, fluffy savoury pancakes with fresh toppings', sortOrder: 7, active: true },
  { id: 'cat-noodles', name: 'Noodles', slug: 'noodles', description: 'Wok-tossed noodles with Half & Full plate options', sortOrder: 8, active: true },
  { id: 'cat-fried-rice', name: 'Fried Rice', slug: 'fried-rice', description: 'Aromatic wok-tossed rice in Half & Full portions', sortOrder: 9, active: true },
  { id: 'cat-manchurian', name: 'Manchurian', slug: 'manchurian', description: 'Crisp veg, gobi & paneer in tangy Manchurian sauce', sortOrder: 10, active: true },
  { id: 'cat-chilli-special', name: 'Chilli Special', slug: 'chilli-special', description: 'Spicy wok-seared chilli starters & gravies', sortOrder: 11, active: true },
  { id: 'cat-maggie', name: 'Maggie', slug: 'maggie', description: 'Hot comfort bowls cooked to order', sortOrder: 12, active: true },
  { id: 'cat-pulao', name: 'Pulao', slug: 'pulao', description: 'Fragrant spiced rice preparations in Half & Full', sortOrder: 13, active: true },
];

function item(
  id: string,
  categoryId: string,
  name: string,
  portions: PortionPrice[],
  description: string,
  opts?: { popular?: boolean; recommended?: boolean; prep?: number; offerTag?: string }
): MenuItem {
  const now = Date.now();
  return {
    id,
    categoryId,
    name,
    description,
    portions,
    dietary: 'veg',
    available: true,
    prepTimeMinutes: opts?.prep ?? 12,
    popular: opts?.popular ?? false,
    recommended: opts?.recommended ?? false,
    offerTag: opts?.offerTag,
    needsPriceVerification: false,
    createdAt: now,
    updatedAt: now,
  };
}

const fullHalf = (full: number, half: number): PortionPrice[] => [
  { portion: 'Full Plate', price: full },
  { portion: 'Half Plate', price: half },
];

const fullOnly = (full: number): PortionPrice[] => [{ portion: 'Full Plate', price: full }];
const regularOnly = (price: number): PortionPrice[] => [{ portion: 'Regular', price }];

export const INITIAL_MENU_ITEMS: MenuItem[] = [
  // A. South Indian
  item('si-upma', 'cat-south-indian', 'Upma', fullHalf(40, 20), 'Warm roasted semolina tempered with curry leaves, mustard seeds & veggies.', { prep: 8 }),
  item('si-idli', 'cat-south-indian', 'Idli', fullHalf(40, 20), 'Soft steamed rice cakes served with piping hot sambar & coconut chutney.', { popular: true, prep: 8 }),
  item('si-sambar-vada', 'cat-south-indian', 'Sambar Vada', fullHalf(50, 30), 'Crispy medu vada soaked in flavourful house-special sambar.', { recommended: true, prep: 10 }),
  item('si-idli-vada', 'cat-south-indian', 'Idli Vada', fullOnly(50), 'Classic combo of soft steamed idli and crisp medu vada with chutneys.', { prep: 10 }),

  // B. Simple Delight
  item('sd-masala-dosa', 'cat-simple-delight', 'Masala Dosa', regularOnly(60), 'Golden crispy dosa stuffed with spiced potato masala, served with sambar & chutney.', { popular: true, recommended: true, prep: 10 }),
  item('sd-cut-dosa', 'cat-simple-delight', 'Cut Dosa', regularOnly(70), 'Spiced masala dosa cut into bite-sized rolls with butter & chutney.', { prep: 12 }),
  item('sd-paper-dosa', 'cat-simple-delight', 'Paper Dosa', regularOnly(90), 'Extra-thin, extra-long crispy tawa dosa.', { prep: 12 }),
  item('sd-butter-dosa', 'cat-simple-delight', 'Butter Dosa', regularOnly(90), 'Crisp dosa generously glazed with rich creamy butter.', { prep: 10 }),
  item('sd-butter-paper', 'cat-simple-delight', 'Butter Paper', regularOnly(120), 'Wafer-thin paper dosa finished with golden melted butter.', { prep: 12 }),
  item('sd-mysure-dosa', 'cat-simple-delight', 'Mysure Dosa', regularOnly(110), 'Classic dosa layered with spicy red Mysore garlic chutney & potato masala.', { recommended: true, prep: 12 }),
  item('sd-panner-dosa', 'cat-simple-delight', 'Panner Dosa', regularOnly(120), 'Crispy dosa filled with seasoned grated paneer & mild spices.', { prep: 12 }),
  item('sd-cheese-dosa', 'cat-simple-delight', 'Cheese Dosa', regularOnly(120), 'Hot crispy dosa loaded with melted cheese.', { popular: true, prep: 12 }),
  item('sd-paper-cheese', 'cat-simple-delight', 'Paper Cheese', regularOnly(150), 'Extra-crisp paper dosa topped with generous melted cheese.', { prep: 14 }),

  // C. Ghee Dosa
  item('gd-masala', 'cat-ghee-dosa', 'Ghee Masala Dosa', regularOnly(110), 'Roasted in aromatic pure ghee and filled with classic potato masala.', { popular: true, prep: 12 }),
  item('gd-schezwan', 'cat-ghee-dosa', 'Ghee Schezwan Dosa', regularOnly(130), 'Pure ghee dosa layered with fiery Schezwan sauce.', { prep: 12 }),
  item('gd-mysore', 'cat-ghee-dosa', 'Ghee Mysore Dosa', regularOnly(140), 'Pure ghee roast with spicy Mysore chutney & masala.', { recommended: true, prep: 12 }),
  item('gd-cheese', 'cat-ghee-dosa', 'Ghee Cheese Dosa', regularOnly(160), 'Rich ghee-roasted dosa generously topped with melted cheese.', { prep: 14 }),
  item('gd-paneer', 'cat-ghee-dosa', 'Ghee Paneer Dosa', regularOnly(160), 'Pure ghee dosa stuffed with spiced paneer cubes & herbs.', { prep: 14 }),

  // D. Maggie Dosa
  item('md-maggie', 'cat-maggie-dosa', 'Maggie Dosa', regularOnly(120), 'Signature street-style crispy dosa stuffed with hot masala Maggie.', { popular: true, prep: 14 }),
  item('md-maggie-cheese', 'cat-maggie-dosa', 'Maggie Cheese Dosa', regularOnly(150), 'Masala Maggie dosa topped with gooey melted cheese.', { prep: 15 }),
  item('md-maggie-paneer', 'cat-maggie-dosa', 'Maggie Paneer Dosa', regularOnly(150), 'Masala Maggie & spiced paneer folded inside a golden dosa.', { prep: 15 }),
  item('md-maggie-paneer-cheese', 'cat-maggie-dosa', 'Maggie Paneer Cheese', regularOnly(170), 'Loaded fusion dosa with Maggie, paneer & extra melted cheese.', { recommended: true, prep: 16 }),

  // E. Delicious Dosa
  item('dd-paneer-roll', 'cat-delicious-dosa', 'Paneer Roll Dosa', regularOnly(160), 'Chef-special rolled dosa filled with sautéed paneer, veggies & spices.', { recommended: true, prep: 15 }),
  item('dd-paneer-cheese', 'cat-delicious-dosa', 'Paneer Cheese Dosa', regularOnly(160), 'Rich paneer & cheese filling wrapped in crisp golden dosa.', { popular: true, prep: 15 }),

  // F. Chinese Dosa
  item('cd-schezwan', 'cat-chinese-dosa', 'Schezwan Dosa', regularOnly(100), 'Crisp dosa coated in house-special Schezwan chilli garlic sauce.', { prep: 12 }),
  item('cd-noodles', 'cat-chinese-dosa', 'Noodles Dosa', regularOnly(120), 'Wok-tossed veg noodles stuffed inside a crunchy dosa.', { prep: 14 }),
  item('cd-spring-roll', 'cat-chinese-dosa', 'Spring Roll Dosa', regularOnly(120), 'Shredded cabbage, capsicum & soy-spiced filling rolled like a spring roll.', { prep: 14 }),
  item('cd-manchurian-noodles', 'cat-chinese-dosa', 'Manchurian Noodles', regularOnly(140), 'Manchurian balls & tossed noodles wrapped inside a crisp Chinese dosa.', { prep: 15 }),
  item('cd-paneer-noodles', 'cat-chinese-dosa', 'Paneer Noodles Dosa', regularOnly(160), 'Wok-tossed paneer & noodles tucked inside a crisp dosa.', { recommended: true, prep: 15 }),

  // G. Uttapam
  item('ut-tomato', 'cat-uttapam', 'Tomato Uttapam', regularOnly(90), 'Thick golden uttapam studded with juicy fresh tomatoes & coriander.', { prep: 12 }),
  item('ut-onion', 'cat-uttapam', 'Onion Uttapam', regularOnly(90), 'Classic uttapam topped with caramelized sweet onions & green chillies.', { popular: true, prep: 12 }),
  item('ut-mix', 'cat-uttapam', 'Mix Uttapam', regularOnly(100), 'Assorted onion, tomato & capsicum uttapam served with chutneys.', { prep: 12 }),
  item('ut-vegetable', 'cat-uttapam', 'Vegetable Uttapam', regularOnly(120), 'Hearty uttapam loaded with seasonal diced vegetables.', { prep: 14 }),
  item('ut-masala', 'cat-uttapam', 'Masala Uttapam', regularOnly(120), 'Savory uttapam topped with spiced potato masala.', { prep: 14 }),
  item('ut-cheese', 'cat-uttapam', 'Cheese Uttapam', regularOnly(150), 'Fluffy uttapam finished with melted cheese.', { prep: 14 }),
  item('ut-paneer', 'cat-uttapam', 'Paneer Uttapam', regularOnly(150), 'Protein-rich uttapam topped with spiced paneer.', { prep: 14 }),
  item('ut-schezwan', 'cat-uttapam', 'Schezwan Uttapam', regularOnly(140), 'Zesty Schezwan-glazed vegetable uttapam.', { prep: 14 }),
  item('ut-paneer-schezwan', 'cat-uttapam', 'Paneer Schezwan', regularOnly(160), 'Uttapam topped with spicy Schezwan paneer.', { prep: 15 }),
  item('ut-paneer-cheese', 'cat-uttapam', 'Paneer Cheese', regularOnly(160), 'Rich paneer & cheese topping on a soft, crisp-edged uttapam.', { prep: 15 }),
  item('ut-vegetable-cheese', 'cat-uttapam', 'Vegetable Cheese', regularOnly(170), 'Mixed veggies & melted cheese uttapam.', { recommended: true, prep: 15 }),

  // H. Noodles
  item('nd-veg', 'cat-noodles', 'Veg Noodles', fullHalf(100, 70), 'Classic street-style wok-tossed noodles with crunchy julienned veggies.', { popular: true, prep: 12 }),
  item('nd-manchurian', 'cat-noodles', 'Manchurian Noodles', fullHalf(120, 80), 'Veg noodles tossed with crispy veg Manchurian.', { popular: true, prep: 14 }),
  item('nd-schezwan', 'cat-noodles', 'Schezwan Noodles', fullHalf(120, 80), 'Fiery Schezwan-tossed noodles with garlic and chillies.', { prep: 14 }),
  item('nd-hakka', 'cat-noodles', 'Hakka Noodles', fullHalf(120, 80), 'Smoky high-flame Hakka noodles with peppers & spring onions.', { recommended: true, prep: 14 }),
  item('nd-paneer', 'cat-noodles', 'Paneer Noodles', fullHalf(140, 90), 'Wok-tossed noodles with soft golden paneer cubes.', { prep: 15 }),
  item('nd-manchurian-hakka', 'cat-noodles', 'Manchurian Hakka', fullHalf(140, 90), 'Hakka noodles paired with Manchurian in smoky soy glaze.', { prep: 15 }),
  item('nd-manchurian-schezwan', 'cat-noodles', 'Manchurian Schezwan', fullHalf(140, 90), 'Spicy Schezwan noodles combined with Manchurian.', { prep: 15 }),
  item('nd-paneer-hakka', 'cat-noodles', 'Paneer Hakka', fullHalf(160, 110), 'Smoky Hakka noodles tossed with seasoned paneer.', { prep: 15 }),
  item('nd-paneer-schezwan', 'cat-noodles', 'Paneer Schezwan', fullHalf(160, 110), 'Hot Schezwan noodles cooked with paneer cubes.', { prep: 15 }),
  item('nd-cocktail', 'cat-noodles', 'Cocktail Noodles', fullHalf(160, 110), 'Chef-special mixed sauce & noodles fusion.', { prep: 16 }),
  item('nd-manchurian-schezwan-hakka', 'cat-noodles', 'Manchurian Schezwan Hakka', fullHalf(160, 110), 'Triple combo of Manchurian, Schezwan & Hakka noodles.', { recommended: true, prep: 16 }),
  item('nd-american-chopsy', 'cat-noodles', 'American Chopsy', fullOnly(160), 'Crispy fried noodles topped with sweet & tangy vegetable sauce.', { prep: 16 }),

  // I. Fried Rice
  item('fr-veg', 'cat-fried-rice', 'Veg Fried Rice', fullHalf(100, 70), 'Fluffy long-grain rice stir-fried with crisp garden vegetables.', { popular: true, prep: 12 }),
  item('fr-manchurian', 'cat-fried-rice', 'Manchurian Fried Rice', fullHalf(120, 80), 'Veg fried rice tossed with crispy Manchurian.', { prep: 14 }),
  item('fr-schezwan', 'cat-fried-rice', 'Schezwan Fried Rice', fullHalf(120, 80), 'Spicy red-chilli Schezwan fried rice.', { recommended: true, prep: 14 }),
  item('fr-manchurian-schezwan', 'cat-fried-rice', 'Manchurian Schezwan', fullHalf(140, 90), 'Fiery Schezwan rice tossed with Manchurian.', { prep: 15 }),
  item('fr-paneer', 'cat-fried-rice', 'Paneer Fried Rice', fullHalf(140, 90), 'Wok-tossed fried rice loaded with soft paneer cubes.', { prep: 15 }),
  item('fr-panner-schezwan', 'cat-fried-rice', 'Panner Schezwan', fullHalf(160, 110), 'Spicy Schezwan fried rice with golden paneer.', { prep: 15 }),
  item('fr-cocktail', 'cat-fried-rice', 'Cocktail Fried Rice', fullHalf(160, 110), 'Signature multi-sauce special fried rice.', { prep: 16 }),

  // J. Manchurian
  item('mn-gravy', 'cat-manchurian', 'Gravy Manchurian', fullHalf(100, 70), 'Crisp vegetable balls simmered in rich garlic-soy Manchurian gravy.', { popular: true, prep: 14 }),
  item('mn-dry', 'cat-manchurian', 'Dry Manchurian', fullHalf(120, 80), 'Crispy veg Manchurian balls tossed dry with spring onions & chillies.', { recommended: true, prep: 14 }),
  item('mn-gobi-gravy', 'cat-manchurian', 'Gobi Manchurian Gravy', fullOnly(140), 'Crispy cauliflower florets in tangy Manchurian gravy.', { prep: 15 }),
  item('mn-gobi-dry', 'cat-manchurian', 'Gobi Manchurian Dry', fullOnly(140), 'Crunchy battered cauliflower tossed in zesty Manchurian glaze.', { prep: 15 }),
  item('mn-paneer-gravy', 'cat-manchurian', 'Paneer Manchurian Gravy', fullOnly(140), 'Soft paneer cubes cooked in flavourful Manchurian sauce.', { prep: 15 }),
  item('mn-paneer-dry', 'cat-manchurian', 'Paneer Manchurian Dry', fullOnly(140), 'Dry-tossed crispy paneer in soy-garlic Manchurian seasoning.', { prep: 15 }),

  // K. Chilli Special
  item('cs-chilly-paneer-gravy', 'cat-chilli-special', 'Chilly Paneer Gravy', regularOnly(140), 'Tender paneer tossed with capsicum, onions & green chillies in spicy gravy.', { popular: true, prep: 15 }),
  item('cs-chilly-paneer-dry', 'cat-chilli-special', 'Chilly Paneer Dry', regularOnly(140), 'Classic Indo-Chinese dry chilly paneer starter.', { recommended: true, prep: 15 }),
  item('cs-chilly-potato-dry', 'cat-chilli-special', 'Chilly Potato Dry', regularOnly(140), 'Crispy fried potato fingers glazed in spicy chilli garlic sauce.', { popular: true, prep: 14 }),
  item('cs-gobi-chilly-dry', 'cat-chilli-special', 'Gobi Chilly Dry', regularOnly(140), 'Crunchy cauliflower wok-tossed with bell peppers & chilli sauce.', { prep: 15 }),
  item('cs-gobi-chilly-gravy', 'cat-chilli-special', 'Gobi Chilly Gravy', regularOnly(140), 'Crisp gobi simmered in bold chilli garlic gravy.', { prep: 15 }),
  item('cs-crispy-veg', 'cat-chilli-special', 'Crispy Veg', regularOnly(140), 'Assorted crispy fried seasonal vegetables tossed in tangy spices.', { recommended: true, prep: 15 }),

  // L. Maggie
  item('mg-masala', 'cat-maggie', 'Masala Maggie', regularOnly(60), 'Classic steaming hot masala Maggie noodles.', { popular: true, prep: 8 }),
  item('mg-vegetable', 'cat-maggie', 'Vegetable Maggie', regularOnly(80), 'Hot masala Maggie cooked with fresh chopped veggies.', { prep: 10 }),
  item('mg-green-peas', 'cat-maggie', 'Green Peas Maggie', regularOnly(80), 'Comforting Maggie loaded with sweet green peas.', { prep: 10 }),
  item('mg-butter', 'cat-maggie', 'Butter Maggie', regularOnly(80), 'Rich buttery masala Maggie finished with melted butter.', { prep: 10 }),
  item('mg-cheese', 'cat-maggie', 'Cheese Maggie', regularOnly(100), 'Creamy cheese-melted masala Maggie.', { popular: true, prep: 10 }),
  item('mg-paneer', 'cat-maggie', 'Paneer Maggie', regularOnly(100), 'Hot Maggie garnished with spiced paneer cubes.', { prep: 12 }),
  item('mg-paneer-cheese', 'cat-maggie', 'Paneer Cheese Maggie', regularOnly(120), 'Ultimate indulgence with paneer & gooey cheese.', { recommended: true, prep: 12 }),

  // M. Pulao
  item('pl-veg', 'cat-pulao', 'Veg Pulao', fullHalf(100, 70), 'Fragrant basmati pulao cooked with mixed vegetables & whole spices.', { prep: 14 }),
  item('pl-schezwan', 'cat-pulao', 'Schezwan Pulao', fullHalf(120, 80), 'Spicy Schezwan-infused vegetable pulao.', { prep: 14 }),
  item('pl-garlic-green', 'cat-pulao', 'Garlic Green Pulao', fullHalf(120, 80), 'Aromatic coriander & roasted garlic green pulao.', { recommended: true, prep: 14 }),
  item('pl-manchurian', 'cat-pulao', 'Manchurian Pulao', fullHalf(140, 90), 'Savory pulao paired with crispy veg Manchurian.', { prep: 15 }),
  item('pl-paneer', 'cat-pulao', 'Paneer Pulao', fullHalf(140, 90), 'Rich spiced pulao studded with golden paneer cubes.', { popular: true, prep: 15 }),
  item('pl-cheese', 'cat-pulao', 'Cheese Pulao', fullHalf(140, 90), 'Creamy cheese-topped spiced veg pulao.', { prep: 15 }),
  item('pl-paneer-cheese', 'cat-pulao', 'Paneer Cheese Pulao', fullHalf(160, 110), 'Loaded paneer & melted cheese pulao.', { prep: 16 }),
  item('pl-paneer-manchurian', 'cat-pulao', 'Paneer Manchurian Pulao', fullHalf(160, 110), 'Signature royal pulao with paneer & Manchurian.', { recommended: true, prep: 16 }),
];

export function generateQrToken(tableNumber: string): string {
  const clean = tableNumber.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `SF-T${clean}-${random}`;
}

export const INITIAL_TABLES: DiningTable[] = [
  { id: 'tbl-01', tableNumber: '01', label: 'Window Table 01', capacity: 4, qrToken: 'SF-T01-SHAHU1', active: true, createdAt: Date.now(), updatedAt: Date.now() },
  { id: 'tbl-02', tableNumber: '02', label: 'Window Table 02', capacity: 4, qrToken: 'SF-T02-SHAHU2', active: true, createdAt: Date.now(), updatedAt: Date.now() },
  { id: 'tbl-03', tableNumber: '03', label: 'Center Table 03', capacity: 4, qrToken: 'SF-T03-SHAHU3', active: true, createdAt: Date.now(), updatedAt: Date.now() },
  { id: 'tbl-04', tableNumber: '04', label: 'Center Table 04', capacity: 2, qrToken: 'SF-T04-SHAHU4', active: true, createdAt: Date.now(), updatedAt: Date.now() },
  { id: 'tbl-05', tableNumber: '05', label: 'Family Booth 05', capacity: 6, qrToken: 'SF-T05-SHAHU5', active: true, createdAt: Date.now(), updatedAt: Date.now() },
  { id: 'tbl-06', tableNumber: '06', label: 'Garden Corner 06', capacity: 4, qrToken: 'SF-T06-SHAHU6', active: true, createdAt: Date.now(), updatedAt: Date.now() },
];
