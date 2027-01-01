# Getting started

PlacesGH is a read-only HTTP API over an open dataset of places in Ghana. The public API is at `https://api.placesgh.dev`. You can start **without an API key**; a free one gives you higher limits.

## Your first request

Search for Prempeh College in Kumasi.

```bash
curl "https://api.placesgh.dev/v1/schools?digital_address=AKW-169-5134"
```

Here is a shortened response showing the fields you need for a map.

```json
{
  "data": [
    {
      "id": "gh_pl_ye3vf4rk7j2g",
      "display_name": "Prempeh College",
      "category": "education.school.shs",
      "location": {
        "lat": 6.7045963,
        "lng": -1.6460801
      },
      "address": "Sofoline, Kumasi, Ashanti",
      "digital_address": "AKW-169-5134",
      "postcode": "AKW169",
      "digital_address_center": {
        "lat": 6.704589753803151,
        "lng": -1.646095229825572
      },
      "bounds": {
        "north": 6.70461223671863,
        "south": 6.70456729592152,
        "east": -1.64607292658371,
        "west": -1.64611784234791
      },
      "directions_url": "https://www.google.com/maps/dir/?api=1&destination=6.7045963,-1.6460801",
      "distance_m": null
    }
  ],
  "next_cursor": null
}
```

Use `location` for the pin and `directions_url` for navigation. The optional address
cell describes the digital address. Its edges can be missing even when a code is
available. Add `near` to a search to get `distance_m` in metres.

## Inspect the source

Use the result’s `id` to load the full record and its `sources`.

```bash
curl "https://api.placesgh.dev/v1/places/gh_pl_ye3vf4rk7j2g"
```

For branch contacts, appointment requirements and payment options, see
[Public services and utility payments](public-services.md).

## A few more

```bash
# Search by name (typo-tolerant)
curl "https://api.placesgh.dev/v1/schools?q=prempeh"

# Nearest government or mission hospitals to Kumasi
curl "https://api.placesgh.dev/v1/hospitals?near=6.6885,-1.6244&ownership=government,mission"

# Which region, district and town is this point in?
curl "https://api.placesgh.dev/v1/where?lat=5.6505&lng=-0.1862"
```

## In TypeScript

```bash
npm install @placesgh/sdk
```

```ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient();
const banks = await placesgh.banks({ near: '5.5576,-0.1744', radius: 3000 });
```

See the [SDK guide](sdk.md) for more.

## Good to know

- **Ghana only.** `near` finds places _within Ghana_ close to the point you pass — a point outside the country returns nothing (see [Filtering & search](filtering-and-search.md)).
- **Requests are rate-limited**: per IP without a key, per key with one. Cache where you can (responses are cacheable).
- **For higher limits**, [get a free key](https://placesgh.dev/keys) and send it as `Authorization: Bearer <key>`. Keep it secret.
- The **full endpoint reference** with every parameter is at **[docs.placesgh.dev](https://docs.placesgh.dev)**.

Next: **[Core concepts](concepts.md)**.
