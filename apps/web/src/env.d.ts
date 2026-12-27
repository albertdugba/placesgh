interface ImportMetaEnv {
  readonly PUBLIC_API_URL?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_API_HOST?: string;
  /** Public Mapbox token (pk.…). Without it the map uses MapLibre + OpenFreeMap. */
  readonly PUBLIC_MAPBOX_TOKEN?: string;
  /** Google Analytics 4 measurement id (G-…). Overrides the built-in default. */
  readonly PUBLIC_GA_MEASUREMENT_ID?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
