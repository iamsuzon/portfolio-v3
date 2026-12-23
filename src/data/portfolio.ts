// Every project and concept, in the order the site shows them.
// scripts/artwork imports this file with Node, so keep it to erasable TypeScript and relative '.ts' imports.
import { conceptSlugs, projectSlugs, type WorkSlug } from './slugs.ts';

export interface CoverImage {
  src: string;
  width: number;
  height: number;
}

export type Cover =
  | { type: 'image'; image: CoverImage }
  | { type: 'mockup'; tile: string }
  | { type: 'phones' | 'browser' | 'counter'; className: string; images: CoverImage[]; lazy?: boolean };

export interface WorkItem {
  collection: 'project' | 'concept';
  slug: string;
  name: string;
  kind: string;
  deck: string;
  categories: string[];
  cover: Cover;
  story: { heading: string; body: string }[];
  screens: { src: string; caption: string; width: number; height: number }[];
  tags: string[];
  visit?: { href: string; label: string };
  featured: boolean;
}

type OriginalItem = WorkItem & { slug: WorkSlug };

export const projects: OriginalItem[] = [
  {
    collection: 'project',
    slug: 'matjar-online',
    name: 'Matjar Online',
    kind: 'E-commerce platform · UAE',
    deck: 'A single platform for UAE merchants to build a storefront, accept payments and get orders out the door.',
    categories: ['commerce', 'saas'],
    cover: {
      type: 'phones',
      className: 'stores',
      images: [
        { src: '/assets/build-mobile.png', width: 525, height: 968 },
        { src: '/assets/orders-mobile.png', width: 525, height: 1010 },
      ],
    },
    story: [
      { heading: 'The challenge', body: 'Merchants need to sell in Arabic and English, keep stock accurate and hand orders to couriers. Each step depends on the same product and order data.' },
      { heading: 'My role', body: 'I lead the platform team and write core features. We connected a Next.js storefront to Laravel and Node.js services backed by PostgreSQL. OpenAI and Gemini help merchants prepare product content and manage inventory.' },
      { heading: 'In production', body: 'More than 128 stores across all seven emirates have processed over AED 2.4 million through Matjar.' },
    ],
    screens: [
      { src: '/assets/build-mobile.png', caption: 'Store setup brings language, visual identity and products into one view.', width: 525, height: 968 },
      { src: '/assets/orders-mobile.png', caption: 'An example order moves from payment through pickup to delivery in Sharjah.', width: 525, height: 1010 },
    ],
    tags: ['Laravel', 'Next.js', 'Node.js', 'PostgreSQL'],
    visit: { href: 'https://matjar.online/', label: 'Visit Matjar' },
    featured: true,
  },
  {
    collection: 'project',
    slug: 'synctoday',
    name: 'SyncToday',
    kind: 'Scheduling & bookings · SaaS',
    deck: 'Business hours and appointment booking for companies with more than one location.',
    categories: ['saas'],
    cover: {
      type: 'browser',
      className: 'appointment',
      images: [
        { src: '/assets/salon.webp', width: 1120, height: 630 },
      ],
    },
    story: [
      { heading: 'The challenge', body: 'A salon may have several branches with different schedules. Customers need to see the right opening hours and available appointments on the website they’re already using.' },
      { heading: 'What I worked on', body: 'I worked on the subscription platform and its booking flow. Each account can manage several projects, and each location has its own hours and scheduling rules.' },
      { heading: 'What customers can do', body: 'Visitors can choose a service, date and time directly on the business’s site. Owners can add the widget to Webflow or Framer in one click, or paste a snippet into a custom site.' },
    ],
    screens: [
      { src: '/assets/salon.webp', caption: 'A salon’s opening hours and booking link appear on its own website.', width: 1120, height: 630 },
      { src: '/assets/booking.webp', caption: 'The booking widget shows the selected service, duration and available times.', width: 1120, height: 1120 },
    ],
    tags: [],
    visit: { href: 'https://synctoday.app/', label: 'Visit SyncToday' },
    featured: true,
  },
  {
    collection: 'project',
    slug: 'matjar-pos',
    name: 'Matjar POS',
    kind: 'Point of sale · Mobile app',
    deck: 'A mobile point of sale for merchants who sell both online and at the counter.',
    categories: ['mobile', 'commerce'],
    cover: {
      type: 'counter',
      className: 'counter',
      lazy: true,
      images: [
        { src: '/assets/pos-phone-mobile.png', width: 560, height: 920 },
        { src: '/assets/sales-analytics.png', width: 651, height: 428 },
      ],
    },
    story: [
      { heading: 'The challenge', body: 'When a shop sells an item in person, the online store needs to know. Separate systems make it easy to lose track of sales and availability.' },
      { heading: 'What I worked on', body: 'The Flutter app uses the same REST API as Matjar’s web platform. Firebase handles sign-in, real-time updates and push notifications.' },
      { heading: 'At the counter', body: 'Merchants can check a day’s sales and orders on their phones, with the counter and online store working from the same data.' },
    ],
    screens: [
      { src: '/assets/pos-phone-mobile.png', caption: 'The counter view breaks down cash, digital payments and order totals.', width: 560, height: 920 },
      { src: '/assets/sales-analytics.png', caption: 'The weekly report puts daily sales side by side.', width: 651, height: 428 },
    ],
    tags: ['Flutter', 'Firebase', 'REST API'],
    visit: { href: 'https://matjar.online/', label: 'Visit Matjar' },
    featured: true,
  },
  {
    collection: 'project',
    slug: 'nazmart',
    name: 'Nazmart',
    kind: 'No-code store builder · SaaS',
    deck: 'An online store builder that lets merchants design their own shops without writing code.',
    categories: ['commerce', 'saas'],
    cover: {
      type: 'browser',
      className: 'themes',
      lazy: true,
      images: [
        { src: '/assets/h31775473789.png', width: 846, height: 704 },
      ],
    },
    story: [
      { heading: 'The challenge', body: 'Every merchant needs a distinct storefront, catalog and checkout. Maintaining a separate version of the software for each store would make updates slow.' },
      { heading: 'What I worked on', body: 'I worked on a shared Laravel platform with a drag-and-drop Vue page builder and a MySQL inventory system that tracks individual product variants.' },
      { heading: 'What merchants get', body: 'Stores can run independently on one codebase, with support for more than 20 payment gateways and 200 languages.' },
    ],
    screens: [
      { src: '/assets/h31775473789.png', caption: 'A perfume storefront pairs a featured bottle with the latest collection.', width: 846, height: 704 },
      { src: '/assets/fashion.jpg', caption: 'A clothing store uses the same platform for seasonal offers and product categories.', width: 846, height: 737 },
    ],
    tags: ['Laravel', 'Vue.js', 'MySQL'],
    visit: { href: 'https://nazmart.net/', label: 'Visit Nazmart' },
    featured: true,
  },
];

export const concepts: OriginalItem[] = [
  {
    collection: 'concept',
    slug: 'forma',
    name: 'Forma',
    kind: 'Furniture store',
    deck: 'Compare upholstery colors, check the price and add a lounge chair to the cart from one product page.',
    categories: ['website'],
    cover: { type: 'mockup', tile: '0% 0%' },
    story: [
      { heading: 'Choosing a chair online', body: 'A shopper can’t test the fabric or walk around a chair on a product page. Forma gives the chair most of the space and keeps its price beside it, so the first comparison is between the shape, the finish and the cost.' },
      { heading: 'One decision at a time', body: 'Four swatches sit beside the upholstery. The ring around the active color gives the selection a second cue beyond color. The next view carries the finish name into the bag so a shopper can double-check it before checkout.' },
    ],
    screens: [
      { src: '/assets/studies/forma-1.svg', caption: 'The finish selector pairs each swatch with a fabric name.', width: 720, height: 510 },
      { src: '/assets/studies/forma-2.svg', caption: 'The bag keeps the chosen color, quantity and price together.', width: 720, height: 510 },
    ],
    tags: [],
    featured: true,
  },
  {
    collection: 'concept',
    slug: 'ledger',
    name: 'Ledger',
    kind: 'Finance dashboard',
    deck: 'See how your balance has changed this month and check recent payments against the chart.',
    categories: ['dashboard'],
    cover: { type: 'mockup', tile: '50% 0%' },
    story: [
      { heading: 'Where did the balance change?', body: 'A bank balance is a snapshot. The useful story is often in the gap between two dates. Ledger puts a time range beside the total and draws the balance across that period.' },
      { heading: 'From a trend to a payment', body: 'The monthly view brings the shape of the month into focus. The activity view gives individual changes a name, a date and a signed amount. A salary payment and a small purchase are easy to distinguish even without color.' },
    ],
    screens: [
      { src: '/assets/studies/ledger-1.svg', caption: 'A monthly balance view with a highlighted closing value.', width: 720, height: 510 },
      { src: '/assets/studies/ledger-2.svg', caption: 'The activity list separates incoming payments from spending.', width: 720, height: 510 },
    ],
    tags: [],
    featured: true,
  },
  {
    collection: 'concept',
    slug: 'roam',
    name: 'Roam',
    kind: 'Travel website',
    deck: 'Explore mountain destinations, compare trips and start planning a guided adventure.',
    categories: ['website'],
    cover: { type: 'mockup', tile: '100% 0%' },
    story: [
      { heading: 'From a landscape to a route', body: 'A mountain photograph can make someone want to travel while leaving practical questions open. Roam uses the landscape as the first invitation, with one clear place to start planning.' },
      { heading: 'Setting expectations', body: 'A trail profile puts distance, elevation and duration in one view. The itinerary breaks the route into days so travelers can picture the climb, the overnight stops and the return before choosing a date.' },
    ],
    screens: [
      { src: '/assets/studies/roam-1.svg', caption: 'A sample ridge walk with distance and elevation gain.', width: 720, height: 510 },
      { src: '/assets/studies/roam-2.svg', caption: 'The three-day itinerary sets out each stage of the trip.', width: 720, height: 510 },
    ],
    tags: [],
    featured: true,
  },
  {
    collection: 'concept',
    slug: 'tempo',
    name: 'Tempo',
    kind: 'Voice recording app',
    deck: 'Record a meeting in one tap and use the waveform to find a moment worth playing back.',
    categories: ['mobile'],
    cover: { type: 'mockup', tile: '0% 50%' },
    story: [
      { heading: 'Catching the first sentence', body: 'When a meeting starts, every extra tap risks losing the opening thought. Tempo puts a single record control in reach and gives the recording time a prominent place once the microphone is on.' },
      { heading: 'Finding the moment again', body: 'Playback changes the emphasis. A waveform makes pauses visible and gives the listener a place to seek. Short skip controls help replay the start of a sentence without restarting the meeting.' },
    ],
    screens: [
      { src: '/assets/studies/tempo-1.svg', caption: 'Elapsed time and a live waveform show recording progress.', width: 720, height: 510 },
      { src: '/assets/studies/tempo-2.svg', caption: 'The playhead and 15-second controls help find a passage again.', width: 720, height: 510 },
    ],
    tags: [],
    featured: true,
  },
  {
    collection: 'concept',
    slug: 'morrow',
    name: 'Morrow',
    kind: 'Matcha store',
    deck: 'Browse a small collection of matcha blends and choose a tea for your morning routine.',
    categories: ['website'],
    cover: { type: 'mockup', tile: '50% 50%' },
    story: [
      { heading: 'Which matcha fits the morning?', body: 'A row of similar green tins can make choosing a blend difficult. Morrow gives each blend a distinct name, then connects the choice to how someone actually prepares their drink.' },
      { heading: 'From the tin to the cup', body: 'The blend guide starts with the difference between whisking tea with water and making a latte. A short preparation view follows the same sequence someone would use at the kitchen counter.' },
    ],
    screens: [
      { src: '/assets/studies/morrow-1.svg', caption: 'The blend guide compares how each tea is served.', width: 720, height: 510 },
      { src: '/assets/studies/morrow-2.svg', caption: 'A short brewing guide follows the preparation of a bowl of matcha.', width: 720, height: 510 },
    ],
    tags: [],
    featured: true,
  },
  {
    collection: 'concept',
    slug: 'orbit',
    name: 'Orbit',
    kind: 'Server dashboard',
    deck: 'Track uptime, response times and active servers in one view for an operations team.',
    categories: ['dashboard'],
    cover: { type: 'mockup', tile: '100% 50%' },
    story: [
      { heading: 'Reading the last 24 hours', body: 'A service can be online and still feel slow. Orbit puts response time beside uptime and the active server count, giving the person on call context for a change in traffic.' },
      { heading: 'Following a spike', body: 'A time series makes a burst of latency easy to locate. The server view follows it with individual response times so the team can see whether one machine stands out. Text labels keep the status readable alongside the color cues.' },
    ],
    screens: [
      { src: '/assets/studies/orbit-1.svg', caption: 'The latency view highlights a spike within the last day.', width: 720, height: 510 },
      { src: '/assets/studies/orbit-2.svg', caption: 'Response times by server help narrow down a slowdown.', width: 720, height: 510 },
    ],
    tags: [],
    featured: true,
  },
  {
    collection: 'concept',
    slug: 'still-studio',
    name: 'Still Studio',
    kind: 'Architecture portfolio',
    deck: 'Explore an architecture studio’s buildings through large photographs and individual project pages.',
    categories: ['website'],
    cover: { type: 'mockup', tile: '0% 100%' },
    story: [
      { heading: 'Letting the building lead', body: 'The opening image sets concrete against the soft edges of a tree. A restrained black-and-white palette carries that contrast through the portfolio and keeps the wordmark readable over the architecture.' },
      { heading: 'A second way to read a building', body: 'A project page can move from the impression of a photograph to the precision of a plan. The two studies below show how an elevation and a courtyard plan can explain the same building at different scales.' },
    ],
    screens: [
      { src: '/assets/studies/still-studio-1.svg', caption: 'The elevation studies the rhythm of solid walls and openings.', width: 720, height: 510 },
      { src: '/assets/studies/still-studio-2.svg', caption: 'A plan view shows how the rooms wrap around a central courtyard.', width: 720, height: 510 },
    ],
    tags: [],
    featured: false,
  },
  {
    collection: 'concept',
    slug: 'petal',
    name: 'Petal',
    kind: 'Flower delivery store',
    deck: 'Choose a seasonal bouquet for a special occasion or arrange regular flower deliveries.',
    categories: ['website'],
    cover: { type: 'mockup', tile: '50% 100%' },
    story: [
      { heading: 'A gift or a weekly ritual?', body: 'A one-off bouquet and a regular flower delivery start with different questions. Petal makes a seasonal bunch the first thing a visitor sees, then gives subscriptions a separate place in the navigation.' },
      { heading: 'Making delivery clear', body: 'The first choice is the size of the bouquet. The delivery view then puts the selected day beside the repeat schedule, so someone buying a gift can check that it will arrive just once.' },
    ],
    screens: [
      { src: '/assets/studies/petal-1.svg', caption: 'A bouquet size can be compared by stem count and price.', width: 720, height: 510 },
      { src: '/assets/studies/petal-2.svg', caption: 'The delivery picker keeps the date and repeat schedule together.', width: 720, height: 510 },
    ],
    tags: [],
    featured: false,
  },
  {
    collection: 'concept',
    slug: 'stride',
    name: 'Stride',
    kind: 'Running app',
    deck: 'Map a run and review distance, pace and elapsed time alongside the route.',
    categories: ['mobile'],
    cover: { type: 'mockup', tile: '100% 100%' },
    story: [
      { heading: 'Before and after a run', body: 'Before a run, the key action is starting the timer. Afterward, the runner wants to know how far they went and where their pace changed. Stride gives those moments separate screens.' },
      { heading: 'Reading the route', body: 'A bright route line stands out against a dark map. Distance and total time anchor the route summary. Kilometer splits add a closer look at the opening pace and how it changed along the way.' },
    ],
    screens: [
      { src: '/assets/studies/stride-1.svg', caption: 'The route summary pairs the finished loop with distance and time.', width: 720, height: 510 },
      { src: '/assets/studies/stride-2.svg', caption: 'Split bars compare the first four kilometers of the run.', width: 720, height: 510 },
    ],
    tags: [],
    featured: false,
  },
];

export const allWork: OriginalItem[] = [...projects, ...concepts];
export const featuredConcepts: OriginalItem[] = concepts.filter(item => item.featured);

export function findWork(slug: string): OriginalItem | undefined {
  return allWork.find(item => item.slug === slug);
}

// Previous and next wrap around within the item's own collection.
export function neighbors(slug: string): { previous: WorkItem; next: WorkItem } {
  const slugs: readonly string[] = (projectSlugs as readonly string[]).includes(slug) ? projectSlugs : conceptSlugs;
  const index = slugs.indexOf(slug);
  if (index < 0) throw new Error(`Unknown work: ${slug}`);
  const at = (offset: number) => findWork(slugs[(index + offset + slugs.length) % slugs.length]!)!;
  return { previous: at(-1), next: at(1) };
}
