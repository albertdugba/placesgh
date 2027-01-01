# Filtering & search

Every list endpoint (`/v1/schools`, `/v1/banks`, `/v1/places`, …) accepts the same core parameters, plus a few of its own.

## Core parameters

| Parameter                                            | Example                | What it does                                                                    |
| ---------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------- |
| `near`                                               | `5.6037,-0.1870`       | Sort by distance from a point, closest first. Adds `distance_m` to each result. |
| `radius`                                             | `5000`                 | Metres to search when `near` is set. Default **2,000**, max **50,000**.         |
| `q`                                                  | `achimota`             | Search by name, tolerant of typos.                                              |
| `region` / `district` / `locality` / `neighbourhood` | `greater-accra`        | Restrict to an area (id or slug).                                               |
| `service`                                            | `blood_donation`       | Match an exact listed service ID.                                               |
| `min_confidence`                                     | `0.7`                  | Only places at least this confident (0–1).                                      |
| `include_unverified`                                 | `false`                | Drop single-source places.                                                      |
| `updated_since`                                      | `2026-12-01T00:00:00Z` | Only places changed since then (for syncing).                                   |
| `limit`, `cursor`                                    | `50`                   | Page size (max 100) and the page cursor.                                        |

Endpoint-specific filters are listed per endpoint in the [reference](https://docs.placesgh.dev) — e.g. `/v1/banks?bank=ecobank`, `/v1/schools?level=shs`, `/v1/churches?denomination=methodist`.

## `near` searches _inside Ghana_

`near` both **sorts by distance and filters to within `radius`**. The dataset is Ghana-only, so a point outside Ghana (say, in the UK) returns an empty page — there's nothing within 50 km of it. The API never uses _your_ location; it only uses the coordinates you pass.

```bash
# Works — a point in Ghana
curl "https://api.placesgh.dev/v1/banks?near=5.5576,-0.1744&radius=3000"

# To browse from anywhere, filter by area or name instead of near
curl "https://api.placesgh.dev/v1/banks?region=greater-accra"
curl "https://api.placesgh.dev/v1/banks?q=ecobank"
```

## Pagination

List responses carry `next_cursor`. Pass it back as `cursor` for the next page; `null` means you've reached the end. (Cursors aren't used together with `near` or `q`.)

```bash
curl "https://api.placesgh.dev/v1/schools?region=ashanti&limit=100"
# → { "data": [...], "next_cursor": "eyJpZ..." }
curl "https://api.placesgh.dev/v1/schools?region=ashanti&limit=100&cursor=eyJpZ..."
```

The [SDK](sdk.md) returns the same `{ data, next_cursor }` shape, so you pass the cursor back the same way.

## Digital address coordinates

Use `digital_address=AK-041-1588` for an exact address or `postcode=AK041` for its postal area. These filters search stored records. A place can have an address even if its coordinates have not yet been checked.

The following excerpt shows the difference between the place pin and its address cell.

```json
{
  "location": { "lat": 6.6890594, "lng": -1.6072708 },
  "digital_address": "AK-041-1588",
  "digital_address_center": { "lat": 6.689040537083848, "lng": -1.60728801027304 },
  "bounds": {
    "north": 6.68906301828379,
    "south": 6.68901807920224,
    "east": -1.60726570631061,
    "west": -1.60731062207482
  }
}
```

Use `location` for the place marker, distance and directions. Use `digital_address_center` for the reported cell centre and `bounds` to draw the cell. All values are decimal degrees. Cell edges do not describe the property or guarantee an entrance. Both fields are `null` together when the cell is unavailable or unresolved.

Next: **[TypeScript SDK](sdk.md)**.

## Services and branch details

Use `category` for the kind of place and `service` for what you can do there.
A hospital can offer blood donation without having a separate blood centre listing.

```http
GET /v1/places?service=blood_donation
GET /v1/places?category=government.gra&service=taxpayer_assistance
GET /v1/places?category=utility.electricity
```

Place lists and individual records share the same optional fields. A missing field
means the information is unknown. A service search only returns explicit matches.
Service IDs use lowercase letters, digits and underscores, beginning with a letter.

| Field                                        | Meaning                                                                                                                       |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `contacts`                                   | Phones with optional purpose and scope (branch, shared or national), emails, WhatsApp, website, booking link and social links |
| `services`                                   | Listed service IDs with optional names, booking links, appointment requirements, source links and verification dates          |
| `images`                                     | Gallery with source, licence and credit per image. The existing `image` remains the primary photo.                            |
| `opening_hours`                              | Source text or a timezone and weekly schedule. A branch schedule may differ from individual service hours.                    |
| `description`, `landmark`, `directions_text` | Short place description and arrival guidance                                                                                  |
| `parent_place_id`                            | Link from a unit to its host, such as a hospital                                                                              |

The original `attributes` remain available. Clients should tolerate additional keys.
`location` is the place pin. `digital_address_center` and `bounds` describe the address cell.
