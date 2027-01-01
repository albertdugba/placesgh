# Public services and utility payments

Few places list services yet, so most `service` searches return little or nothing for now.
Searching by `agency` already works.

Use a service ID when the task matters more than the organisation. A bank branch
may accept utility bills while keeping its primary category of `finance.bank`.
Use a category when you need a specific kind of office.

| Request                                           | Matches                                            |
| ------------------------------------------------- | -------------------------------------------------- |
| `GET /v1/places?service=ecg_bill_payment`         | Listed ECG bill collection points                  |
| `GET /v1/places?service=ghana_water_bill_payment` | Listed Ghana Water payment points                  |
| `GET /v1/places?category=utility.payment_point`   | Dedicated payment points                           |
| `GET /v1/government?agency=passport`              | Passport offices                                   |
| `GET /v1/places?service=passport_biometrics`      | Places explicitly listed for passport biometrics   |
| `GET /v1/government?agency=nhia`                  | NHIA offices including older agency-tagged records |
| `GET /v1/government?agency=ssnit`                 | SSNIT locations including agency-tagged offices    |
| `GET /v1/government?agency=nia`                   | National Identification Authority offices          |

NHIS offices use category `government.nhis` and agency `nhia`. NIA is the separate identity authority.
A day office can operate on a limited schedule. Confirm the visit with the branch.
Bill payment does not guarantee prepaid vending, new connections or fault reporting.

## Find a blood donation centre

Use `GET /v1/clinics?type=blood_donation` for dedicated centres. Use
`GET /v1/places?service=blood_donation` to include other facilities that explicitly
list the service. A hospital listing alone does not confirm donation hours.

## Show payment points near a user in Accra

```ts
import { createClient } from '@placesgh/sdk';

const client = createClient();
const { data } = await client.places.list({
  service: 'ecg_bill_payment',
  near: '5.6037,-0.1870',
  radius: 5000,
});

for (const place of data) {
  const branch = place.contacts?.phones?.find((phone) => phone.scope === 'branch');
  console.log(place.display_name, branch?.number, place.directions_url);
}
```

The radius is in metres. These examples describe supported queries. An empty
result means no published listing matched the filters. Research previews are
excluded until reviewed and imported.

## Contacts and evidence

- Label phone numbers by scope. A shared line can cover several offices. A national number is a central contact. Omit a branch label when scope is absent.
- A provider may publish a service for its entire network. Check the service's optional `source_url` and `last_verified_at` before advising a visit. Office hours may differ from service hours.
- Missing services, phone numbers and images mean coverage is incomplete. Preserve photo attribution and licence terms.
- `location` is the place pin. A digital address cell has its own `digital_address_center` and `bounds`. Its centre is not a confirmed entrance.
- Address review keeps the original listing and any conflicting lookup separate. A missing address or missing bounds can mean that the source did not supply enough evidence. Never substitute a town centre or infer a corrected address from a postcode.

## Build a branch card

| What to show     | Field                                              | If missing                                   |
| ---------------- | -------------------------------------------------- | -------------------------------------------- |
| Branch name      | `display_name`                                     | Always present                               |
| Call branch      | `contacts.phones[]` with `scope=branch`            | Label national and shared numbers separately |
| Book a service   | `services[].booking_url`                           | Offer the office website if available        |
| When to visit    | `opening_hours`                                    | Show “Hours unconfirmed”                     |
| How to get there | `directions_url`, `landmark` and `directions_text` | Use the directions link alone                |
| Last checked     | `services[].last_verified_at`                      | Leave the service date blank                 |

Opening hours may be text or a weekly schedule with a time zone. Check the
type before formatting. A missing `appointment_required` means the policy is
unknown. Only `false` explicitly indicates that an appointment is optional.

For electricity providers such as NEDCo, distinguish a customer service office
from a confirmed payment counter. Historical collections for a station cannot
tell you which branches take payments today.
