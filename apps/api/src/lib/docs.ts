import { PUBLIC_API_URL } from '../env';
import { categoryGuide } from './category-guide';

export const API_DESCRIPTION = `
Search Ghana’s schools, clinics, public offices and other places across all 16 regions.
Start with a collection when you know the type of place, or use \`/v1/places\` to search across categories.

**[Browse all place categories](#description/browse-categories)** or try
[food and drink](${PUBLIC_API_URL}/v1/places?category=food.restaurant),
[sports pitches](${PUBLIC_API_URL}/v1/places?category=sports.pitch) and
[utility payment points](${PUBLIC_API_URL}/v1/places?category=utility.payment_point).

## Choose a request

| I want to… | Try this |
|---|---|
| Find nearby pharmacies | \`/v1/pharmacies?near=5.6216,-0.1735&radius=2000\` |
| Find a school by name | \`/v1/schools?q=Prempeh\` |
| Look up a recorded digital address | \`/v1/places?digital_address=AKW-169-5134\` |
| Find a passport office | \`/v1/government?agency=passport\` |
| Find NHIS or SSNIT offices | \`/v1/government?agency=nhia,ssnit\` |

Open an endpoint in the sidebar to inspect its response or send a request.
The previews show saved examples. Live results depend on published records.

## Authentication

You can try every endpoint right now **without a key**. For higher limits,
[get a free key](https://placesgh.dev/keys) and send it as \`Authorization: Bearer <key>\`.

## Privacy

We count requests to prevent abuse and understand usage. Without a key, we keep your IP
address for up to 30 days. With a key, we count what your account uses. We also
count which website or kind of app calls us, and from which country. Signing in
also saves your IP address with your session. We don't save the words or exact
locations in your searches. When a search finds nothing, we count the kind of place, region and
district asked for.

## Follow a place from search to detail

\`\`\`bash
# Search by name, then use the stable id from data[0]
curl "${PUBLIC_API_URL}/v1/schools?q=Prempeh"
curl "${PUBLIC_API_URL}/v1/places/gh_pl_ye3vf4rk7j2g"
\`\`\`

The list returns \`data\` and \`next_cursor\`. The detail request returns one place
with \`sources\` so you can check its origin and licence.

| To build… | Read these fields |
|---|---|
| A search result | \`display_name\`, \`address\` and \`distance_m\` (metres when using \`near\`) |
| A map | \`location\` for the pin, \`directions_url\` for navigation |
| A contact card | \`contacts.phones\`, \`contacts.website\` and \`opening_hours\` |
| A service directory | \`services[].id\`, \`appointment_required\` and \`booking_url\` on each service |
| A gallery | \`images\` with licence and attribution, or \`image\` for the primary photo |

Optional details can be absent. Treat a missing service, phone or schedule as unknown.

## More searches

\`\`\`bash
# ATMs near Accra Mall
curl "${PUBLIC_API_URL}/v1/atms?near=5.6216,-0.1735"

# Senior high schools in Ho
curl "${PUBLIC_API_URL}/v1/schools?level=shs&district=ho-municipal"

# Student hostels near the University of Ghana
curl "${PUBLIC_API_URL}/v1/student-hostels?near=5.6505,-0.1862&radius=3000"

# Methodist churches in Kumasi
curl "${PUBLIC_API_URL}/v1/churches?denomination=methodist&district=kumasi-metropolitan"

# Coworking spaces in Accra
curl "${PUBLIC_API_URL}/v1/workspaces?type=coworking&region=greater-accra"

# Where is this point?
curl "${PUBLIC_API_URL}/v1/where?lat=5.6505&lng=-0.1862"
\`\`\`

## TypeScript SDK

Prefer types to raw HTTP? The official **\`@placesgh/sdk\`** wraps every endpoint, and its
types are generated from this same spec, so the client can't drift from the API.

\`\`\`bash
npm i @placesgh/sdk
\`\`\`

\`\`\`ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient(); // or createClient({ apiKey })

// Coworking spaces and startup hubs in Accra
const { data } = await placesgh.workspaces({ type: 'coworking,hub', region: 'greater-accra' });

// Goil fuel stations near a point
const { data: fuel } = await placesgh.fuelStations({ brand: 'goil', near: '5.6037,-0.1870' });

// Korle Bu Teaching Hospital, with all its sources
const place = await placesgh.places.get('gh_pl_2103yh019d6t');
\`\`\`

## How every list works

All list endpoints (\`/schools\`, \`/churches\`, \`/atms\`, \`/places\`…) accept the same
core parameters, so you only learn them once:

| Parameter | Example | What it does |
|---|---|---|
| \`service\` | \`blood_donation\` | Only places that list this service. Few places list services so far |
| \`near\` | \`5.6037,-0.1870\` | Places near a point, closest first, with \`distance_m\` |
| \`radius\` | \`5000\` | Search radius in metres for \`near\` (default 2,000, max 50,000) |
| \`q\` | \`achimota\` | Search by name, tolerant of typos |
| \`region\` | \`ashanti\` | Region slug or id (\`GH-AH\`) |
| \`district\` | \`kumasi-metropolitan\` | District slug or id |
| \`locality\` / \`neighbourhood\` | \`gh_lc_…\` | A town or neighbourhood, from \`/v1/localities?q=\` |
| \`postcode\` | \`AKW169\` | Exact postcode across all categories, also accepts AKW-169 |
| \`digital_address\` | \`AKW-169-5134\` | The place at a GhanaPostGPS address, with or without dashes |
| \`limit\`, \`cursor\` | \`50\` | Paging: pass \`next_cursor\` back as \`cursor\` |

## Find a government office

\`\`\`bash
curl "${PUBLIC_API_URL}/v1/government?agency=nhia"
curl "${PUBLIC_API_URL}/v1/government?agency=nia,ssnit"
\`\`\`

Check \`contacts.phones[].scope\` before labelling a number as a branch line.
A missing scope means we don't know whether it's the branch or a shared line.

## Every place tells you where it is and how sure we are

- \`area\`: region, district (MMDA), nearest town and neighbourhood
- \`digital_address\`: its GhanaPostGPS address, where one has been recorded
- \`confidence\` (0–1) and \`verification\`: how much to trust the record. When two independent
  sources describe the same place (matched by name and distance), they're merged into one record:
  \`verification\` becomes \`corroborated\`, confidence goes up, and the other name is kept in
  \`alt_names\`. \`GET /v1/places/{id}\` lists every source.
- \`GET /v1/places/{id}\` adds \`sources\`: where the data came from, and its license

## GhanaPostGPS addresses and postcodes

Use \`digital_address\` to find places recorded at a specific address. Use \`postcode\`
for the wider postal area. Keep leading zeros when you build a query.

\`\`\`bash
curl "${PUBLIC_API_URL}/v1/places?digital_address=AKW-169-5134"
curl "${PUBLIC_API_URL}/v1/schools?postcode=AKW169"
\`\`\`

A place can have a postcode even when its digital address is missing. PlacesGH
uses the postcode from the full address when available, then falls back to a
consistent OpenStreetMap postcode.

### Place pin and address cell

\`location\` is the mapped place pin used for nearby searches, distances, plus codes and directions.
\`digital_address_center\` is the reported centre of its GhanaPostGPS cell. Both use
\`{ lat, lng }\` in decimal degrees. The cell may differ from the building entrance.

\`bounds\` describes only the address cell. Compare latitude to \`south\` and \`north\`,
and longitude to \`west\` and \`east\`. Both new fields are \`null\` together when the
cell is missing, unverified or inconsistent. Search continues to use stored data only.

### How address changes are reviewed

The API returns the current stored address. Conflicting suggestions go into
review and stay out of search results until accepted. PlacesGH keeps an internal
history of address changes so reviewers can investigate and correct mistakes.
Neither the review queue nor the history is exposed by the API.

A search checks stored records only. An empty result does not establish that a
code is invalid. A mapped pin may be some distance from the entrance.

## Banks and financial institutions

Branches of banks, savings & loans and microfinance companies carry an \`institution\`
object inside \`attributes\` with the institution's name, type, a logo path (served from the
PlacesGH site) and — for banks
where it is confirmed — the USSD banking code and SWIFT/BIC. Codes that could not be
verified are left out rather than guessed. Every institution is cross-checked against the
Bank of Ghana register of licensed institutions.

## Errors

Errors use HTTP status codes and one shape:
\`{ "error": { "code": "bad_request", "message": "Unknown region \\"atlantis\\"…" } }\`

## Data and license

Code is MIT. Place data comes mostly from **OpenStreetMap** (© OpenStreetMap
contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)). If you use it,
credit OpenStreetMap. Found a mistake? Fix it on [openstreetmap.org](https://www.openstreetmap.org)
and PlacesGH picks it up on the next import.

Institution logos are the trademarks of their respective owners, shown only to identify a
branch, and are not part of the open dataset or its licence.

# Browse categories

Use \`GET /v1/places?category=food.chop_bar\` to find a type of place.
Select any category ID below to see the live response. An empty list means no published matches yet.

## Search by service

A bank may collect bills while remaining a bank. Use a service filter to find it across categories.
Bill collection and prepaid vending are separate services.

| Find | Try a request |
|---|---|
| ECG bill collection | [ecg_bill_payment](${PUBLIC_API_URL}/v1/places?service=ecg_bill_payment) |
| Ghana Water bill collection | [ghana_water_bill_payment](${PUBLIC_API_URL}/v1/places?service=ghana_water_bill_payment) |
| Blood donation | [blood_donation](${PUBLIC_API_URL}/v1/places?service=blood_donation) |
| NHIS offices | [NHIA](${PUBLIC_API_URL}/v1/government?agency=nhia) |
| Passport offices | [Passport](${PUBLIC_API_URL}/v1/government?agency=passport) |

${categoryGuide(PUBLIC_API_URL)}
`.trim();

export const API_TAGS = [
  {
    name: 'Schools',
    description: 'Crèche, kindergarten, primary, JHS, SHS, TVET, colleges, universities and training centres, plus student hostels.',
  },
  { name: 'Places of worship', description: 'Churches (by denomination) and mosques.' },
  { name: 'Banking', description: 'Banks, savings & loans, microfinance, ATMs and forex bureaus.' },
  {
    name: 'Health',
    description:
      'Hospitals, polyclinics, clinics and health centres, CHPS compounds, maternity homes, pharmacies and chemical sellers, labs.',
  },
  {
    name: 'Emergency services',
    description: 'Police, fire and ambulance stations. In an emergency, call 112.',
  },
  {
    name: 'Government',
    description: 'District assemblies, ministries, state agencies (GRA, DVLA, NIA, Passport Office…), post offices, prisons.',
  },
  { name: 'Justice', description: 'Supreme Court, Court of Appeal, High, Circuit and District courts.' },
  { name: 'Accommodation', description: 'Hotels, guest houses, lodges and resorts.' },
  {
    name: 'Tourism',
    description:
      'Castles and forts, museums, national parks, waterfalls, beaches, arts centres, theatres, cinemas and other attractions.',
  },
  { name: 'Telecom', description: 'MTN, Telecel, AT and Glo service centres.' },
  { name: 'Markets and shopping', description: 'Markets, shopping malls and supermarkets.' },
  {
    name: 'Workspaces and venues',
    description: 'Coworking spaces, innovation and startup hubs, and meeting and event spaces.',
  },
  { name: 'Fuel', description: 'Petrol and diesel filling stations, by brand.' },
  { name: 'Libraries', description: 'Public, academic and community libraries.' },
  { name: 'Parks and community centres', description: 'Town parks, gardens, playgrounds, and community and social centres.' },
  { name: 'Public toilets', description: 'Public and paid toilets (the Ghanaian “W.C.”).' },
  {
    name: 'Search every place',
    description:
      'One endpoint across every type: search by name, filter by category or area, or find what is nearby. Plus a single place with all its sources.',
  },
  {
    name: 'Regions and districts',
    description: 'Ghana’s 16 regions and 261 metropolitan, municipal and district assemblies (MMDAs).',
  },
  { name: 'Towns and neighbourhoods', description: 'Cities, towns, villages and neighbourhoods.' },
  {
    name: 'Coordinates',
    description: 'Turn a latitude and longitude into its region, district and nearest town.',
  },
  { name: 'Categories and coverage', description: 'Every category id, and how many places we have.' },
  {
    name: 'Contribute',
    description:
      'Suggest a place that is missing, or report one that is wrong. A maintainer reviews everything before it goes on the map.',
  },
];

export const API_TAG_GROUPS = [
  {
    name: 'Places by type',
    tags: [
      'Schools',
      'Places of worship',
      'Banking',
      'Health',
      'Emergency services',
      'Government',
      'Justice',
      'Accommodation',
      'Tourism',
      'Telecom',
      'Markets and shopping',
      'Workspaces and venues',
      'Fuel',
      'Libraries',
      'Parks and community centres',
      'Public toilets',
    ],
  },
  { name: 'Search', tags: ['Search every place'] },
  { name: 'Locations', tags: ['Regions and districts', 'Towns and neighbourhoods', 'Coordinates'] },
  { name: 'Reference', tags: ['Categories and coverage'] },
  { name: 'Contribute', tags: ['Contribute'] },
];
