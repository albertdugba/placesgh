# @placesgh/sdk

<p>
  <a href="https://www.npmjs.com/package/@placesgh/sdk"><img src="https://img.shields.io/npm/v/%40placesgh%2Fsdk?label=sdk&color=58c4ee&labelColor=0c1418" alt="SDK version on npm"></a>
  <a href="https://github.com/albertdugba/placesgh/actions/workflows/sdk.yml"><img src="https://img.shields.io/github/actions/workflow/status/albertdugba/placesgh/sdk.yml?branch=main&label=build&labelColor=0c1418" alt="SDK build status"></a>
  <a href="https://github.com/albertdugba/placesgh/blob/main/LICENSE"><img src="https://img.shields.io/badge/licence-MIT-58c4ee?labelColor=0c1418" alt="Licence: MIT"></a>
</p>

TypeScript client for the [PlacesGH API](https://placesgh.dev) — open data on places in Ghana (schools, banks, hospitals, courts, markets and more).

The client is fully typed from the API's own OpenAPI document, so request parameters and responses can't drift from the server. It runs in Node, browsers and edge runtimes (anywhere `fetch` is available).

## Install

```bash
npm install @placesgh/sdk
```

## Quickstart

```ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient();

const banks = await placesgh.banks({ near: '5.6037,-0.1870', radius: 2000 });
for (const bank of banks.data) {
  console.log(bank.name, bank.attributes.institution?.ussd);
}

const place = await placesgh.places.get('gh_pl_wa2hqstwr429');

const area = await placesgh.where(5.6505, -0.1862);
```

`banks` returns the nearest ones first, `places.get` fetches one place by id, and `where` tells you the region, district and town of a point.

## Digital addresses

Search by GhanaPostGPS address or postcode, with or without dashes:

```ts
const { data } = await placesgh.places.list({ digital_address: 'GA-221-1570' });

console.log(data[0]?.name, data[0]?.location);

const samePostcode = await placesgh.places.list({ postcode: 'GA221' });
```

The first search finds Korle Bu Teaching Hospital. An empty list means we have no place at that address, not that the address is wrong.

Places also have `digital_address_center` and `bounds`, the centre and edges of the address square. Both are `null` when we don't have them.

## Configuration

The API works **without a key**, so `createClient()` is enough to start. For higher limits, [get a free key](https://placesgh.dev/keys) and pass it in. Keep it on your server: anyone who has it can use your quota.

```ts
const placesgh = createClient({
  apiKey: process.env.PLACESGH_API_KEY,
  baseUrl: 'https://api.placesgh.dev',
});
```

Both are optional. Change `baseUrl` only if you run your own copy of the API.

## Endpoints

Every list method accepts the shared filters `near`, `q`, `region`, `district`, `locality`, `neighbourhood`, `digital_address`, `postcode`, plus its own (see the [API reference](https://docs.placesgh.dev)).

- `places.list(query)`, `places.get(id)`, `places.report(id, report)`
- `schools`, `studentHostels`, `churches`, `mosques`
- `banks`, `atms`, `forexBureaus`, `mobileMoney`
- `hospitals`, `clinics`, `pharmacies`
- `emergency`, `government`, `courts`
- `accommodation`, `tourism`, `telecom`, `markets`
- `workspaces`, `fuelStations`, `libraries`, `parks`, `communityCentres`, `toilets`
- `where(lat, lng)`, `regions()`, `districts(query)`, `district(id)`, `localities(query)`, `locality(id)`
- `categories()`, `stats()`
- `suggestions.create(place)`, `suggestions.check(query)`, `suggestions.get(id)`, `reports.get(id)`

## Upgrading from 0.1

Hotels, guest houses and resorts moved from `tourism` to `accommodation`:

```ts
await placesgh.accommodation({ type: 'hotel' });
```

In 0.1 this was `placesgh.tourism({ type: 'hotel' })`.

## Pagination

List responses carry `next_cursor`. Pass it back as `cursor` to get the next page:

```ts
let cursor: string | undefined;
do {
  const page = await placesgh.schools({ region: 'ashanti', cursor });
  for (const school of page.data) console.log(school.name);
  cursor = page.next_cursor ?? undefined;
} while (cursor);
```

## Errors

Non-2xx responses throw a `PlacesGHError`:

```ts
import { PlacesGHError } from '@placesgh/sdk';

try {
  await placesgh.regions();
} catch (err) {
  if (err instanceof PlacesGHError) {
    console.error(err.status, err.code, err.message);
  }
}
```

## License

[MIT](./LICENSE). Place data from OpenStreetMap is © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
