# Tro-tro stations: importer plan

The question to answer: **"Where do I get a car to Madina from here?"**

A pin that says "Station" doesn't answer it. A station with its destinations does.

## What OpenStreetMap has (2 January 2027)

| Data                              | Count | Notes                                                                               |
| --------------------------------- | ----: | ----------------------------------------------------------------------------------- |
| `amenity=bus_station`             |   406 | 336 named                                                                           |
| `amenity=taxi`                    |   128 | 83 named                                                                            |
| Bus stops named like a station    |   107 | "Dome New Station", after leaving out police and filling stations                   |
| Tro-tro routes, one per direction |   547 | All have `from` and `to`; 541 have a usable travel time; most name the GPRTU branch |
| Fares                             |     0 | Not in OSM                                                                          |

Every tro-tro route starts and ends in Greater Accra. Of the 547, 352 were last edited in 2026, but an edit is not a
survey: treat routes as unconfirmed.

A prototype of the rules below gives about **578 named stations**:

| Kind              | Stations |
| ----------------- | -------: |
| Tro-tro and lorry |      414 |
| Taxi rank         |      103 |
| Intercity coach   |       61 |

194 of them have destinations (521 station-to-destination links). 308 are in and around Accra, 270 elsewhere.

## Step 1: stations

New source `packages/ingest/src/sources/osm-transport.ts`, using `defineSource()` like the others.

**Categories.** Keep `transport.lorry_station`. Add `transport.taxi_rank` and `transport.coach_terminal` (STC, VIP, OA,
Metro Mass), because people looking for a tro-tro shouldn't be sent to an STC terminal.

**What counts**

1. `amenity=bus_station` and `amenity=taxi`.
2. `highway=bus_stop` whose name says station, lorry park or terminal.
3. Other places named lorry station, lorry park or car station, such as Denu Lorry Park (tagged as parking).

Leave out names with police, filling, fire, railway or a fuel brand, and roads such as "New Lorry Station Road".

**Repeats.** One station is often mapped as a point, an outline and a stop. Join records of the same kind within 60 m, or
within 200 m when their distinctive words match. This has to happen in the source: the shared matcher only compares
against _other_ sources, so it never sees two OSM records for one station.

**Names.** Skip unnamed stations unless a route starts there (step 2). Keep "Bus Station" and "Taxi Rank": with a town
beside them they are still useful.

## Step 2: destinations

Build from `type=route` relations with `network=trô trô`.

1. Take the first stop of each route. That is where the car loads.
2. Attach it to a station within 100 m, or within 150 m if the names share a distinctive word. Loading bays are often
   mapped by where their cars go, so the "Banana Inn" bay at Kaneshie becomes "Kaneshie (Banana Inn)".
3. Otherwise the first stop becomes a station itself, with the stop's OSM id as its source id.
4. Save each destination on the station:

```json
{ "destinations": [{ "name": "Madina", "route": "422", "minutes": 45, "operator": "GPRTU", "confirmed_at": null }] }
```

`confirmed_at` is the date a person confirmed the route. While it is `null`, the website shows the "may have changed"
label, and API users can do the same.

**Spelling.** The routes use 225 names for fewer places: Nima Maamobi, Nima Mamobi and Nima mamobi; Ashaiman, Ashiaman
and Ashaiaman. Add a small reviewed alias file, in the style of `data/known-names.json`. Never merge by similarity alone:
Circle Odorna and Circle Overhead are different stations.

**Updates.** `update-existing.ts` keeps existing attributes on a place with several sources, so its destinations would
never refresh. This source must own the `destinations` key and always replace it.

## Step 3: API

```
GET /v1/stations?near=5.6037,-0.1870&to=madina
```

- `to` searches destinations, not station names. "Tema Station" is in central Accra, so a name search for a car to Tema
  gives the wrong answer.
- `type` is `trotro`, `taxi` or `coach`.
- Built with `defineCollection()`. The results use the normal place shape, so the SDK and map need no special case.

On the website: one field, "Where are you going?", and the nearest stations that go there.

## Step 4: outside Accra, and fares

OSM has no tro-tro routes beyond Greater Accra, so 270 stations will have no destinations. Let people add them on the
station page: pick a town from the existing localities, optionally a fare. Both go through the existing review queue.
Show a fare with the month it was reported, because fares change with fuel prices.

Names like "Accra Station" in Takoradi hint at a destination. Use them to suggest entries for review, never to publish.

## Shipping it

1. Steps 1 and 2 together, as one add-only one-time import. Stations without destinations are not worth a launch.
2. Step 3.
3. Step 4, starting with Kumasi.

**Before merging**

- Rehearse on a copy of live data: no existing row changes, and a second run adds nothing.
- Unit tests for the filters, joining, attaching and aliases, using real OSM examples.
- Someone who knows Accra checks the 20 busiest stations: location, name and five destinations each.

## Decided (2 January 2027)

1. **Unconfirmed routes are shown**, labelled "may have changed" on the website.
2. **Taxi ranks are included** from the start, as their own category.
3. **Someone who uses the busiest Accra stations checks them** before the public launch.
