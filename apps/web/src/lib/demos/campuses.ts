import type { Point } from './api';

export type Campus = Point & { id: string; name: string; town: string; region: string };

/** Main campuses, by region. Each point is checked against the university's own record and the halls around it. */
export const CAMPUSES: Campus[] = [
  { id: 'knust', name: 'KNUST', town: 'Kumasi', region: 'GH-AH', lat: 6.6745, lng: -1.5716 },
  { id: 'usted', name: 'USTED', town: 'Kumasi', region: 'GH-AH', lat: 6.7007, lng: -1.6819 },
  { id: 'kstu', name: 'KsTU', town: 'Kumasi', region: 'GH-AH', lat: 6.6911, lng: -1.6102 },
  { id: 'uenr', name: 'UENR', town: 'Sunyani', region: 'GH-BO', lat: 7.3485, lng: -2.3417 },
  { id: 'ucc', name: 'UCC', town: 'Cape Coast', region: 'GH-CP', lat: 5.1189, lng: -1.2887 },
  { id: 'uew', name: 'UEW', town: 'Winneba', region: 'GH-CP', lat: 5.3713, lng: -0.6284 },
  { id: 'ktu', name: 'KTU', town: 'Koforidua', region: 'GH-EP', lat: 6.063, lng: -0.2642 },
  { id: 'ashesi', name: 'Ashesi', town: 'Berekuso', region: 'GH-EP', lat: 5.7585, lng: -0.2188 },
  { id: 'legon', name: 'Legon', town: 'Accra', region: 'GH-AA', lat: 5.6506, lng: -0.187 },
  { id: 'upsa', name: 'UPSA', town: 'Accra', region: 'GH-AA', lat: 5.6615, lng: -0.1664 },
  { id: 'gimpa', name: 'GIMPA', town: 'Accra', region: 'GH-AA', lat: 5.6361, lng: -0.2021 },
  { id: 'gctu', name: 'GCTU', town: 'Accra', region: 'GH-AA', lat: 5.5961, lng: -0.2236 },
  { id: 'unimac', name: 'UniMAC', town: 'Accra', region: 'GH-AA', lat: 5.6231, lng: -0.1873 },
  { id: 'atu', name: 'ATU', town: 'Accra', region: 'GH-AA', lat: 5.5538, lng: -0.2064 },
  { id: 'uds', name: 'UDS', town: 'Tamale', region: 'GH-NP', lat: 9.3727, lng: -0.885 },
  { id: 'utas', name: 'CKT-UTAS', town: 'Navrongo', region: 'GH-UE', lat: 10.8668, lng: -1.0755 },
  { id: 'ubids', name: 'UBIDS', town: 'Wa', region: 'GH-UW', lat: 9.9883, lng: -2.4797 },
  { id: 'htu', name: 'HTU', town: 'Ho', region: 'GH-TV', lat: 6.589, lng: 0.4667 },
  { id: 'umat', name: 'UMaT', town: 'Tarkwa', region: 'GH-WP', lat: 5.2974, lng: -2.002 },
  { id: 'ttu', name: 'TTU', town: 'Takoradi', region: 'GH-WP', lat: 4.9094, lng: -1.7558 },
];
