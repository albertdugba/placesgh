import { LOGO_ON_LIGHT } from './brand';

/** The website's palette and fonts for the Scalar reference. The brand colour is never text on white: it is too pale to read, so links use a deeper shade. */
export const DOCS_CSS = `
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/archivo@5/wdth.css');
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist-mono@5/index.css');

:root {
  --pgh-brand: #58c4ee;
  --pgh-brand-pale: #8cd8f5;
  --pgh-ink: #0c1418;
  --scalar-font: 'Archivo Variable', system-ui, sans-serif;
  --scalar-font-code: 'Geist Mono Variable', ui-monospace, Menlo, monospace;
  --scalar-radius: 4px;
  --scalar-radius-lg: 6px;
  --scalar-radius-xl: 6px;
}
.light-mode {
  --scalar-background-1: #fcfcfc;
  --scalar-background-2: #f3f3f3;
  --scalar-background-3: #e8e8e8;
  --scalar-background-accent: rgb(88 196 238 / 0.22);
  --scalar-color-1: #0a0a0a;
  --scalar-color-2: #3a3a3a;
  --scalar-color-3: #5c5c5c;
  --scalar-color-accent: #0b5f80;
  --scalar-border-color: rgb(0 0 0 / 0.12);
  --scalar-sidebar-background-1: #fcfcfc;
  --scalar-sidebar-color-1: #0a0a0a;
  --scalar-sidebar-color-2: #505050;
  --scalar-sidebar-border-color: rgb(0 0 0 / 0.1);
  --scalar-sidebar-item-hover-background: rgb(0 0 0 / 0.04);
  --scalar-sidebar-item-active-background: rgb(88 196 238 / 0.28);
  --scalar-sidebar-color-active: #0c1418;
  --scalar-sidebar-search-background: #ffffff;
  --scalar-sidebar-search-border-color: rgb(0 0 0 / 0.18);
  --scalar-button-1: var(--pgh-ink);
  --scalar-button-1-color: #ffffff;
  --scalar-button-1-hover: #263137;
  --scalar-color-green: #00703a;
  --pgh-method-get: #00703a;
  --pgh-method-post: #1b5fc4;
}
.dark-mode {
  --scalar-background-1: #0a0a0a;
  --scalar-background-2: #141414;
  --scalar-background-3: #1c1c1c;
  --scalar-background-accent: rgb(88 196 238 / 0.14);
  --scalar-color-1: #f7f7f7;
  --scalar-color-2: #c4c4c4;
  --scalar-color-3: #949494;
  --scalar-color-accent: var(--pgh-brand);
  --scalar-border-color: rgb(255 255 255 / 0.14);
  --scalar-sidebar-background-1: #0a0a0a;
  --scalar-sidebar-color-1: #f7f7f7;
  --scalar-sidebar-color-2: #a0a0a0;
  --scalar-sidebar-border-color: rgb(255 255 255 / 0.14);
  --scalar-sidebar-item-hover-background: rgb(255 255 255 / 0.05);
  --scalar-sidebar-item-active-background: rgb(88 196 238 / 0.14);
  --scalar-sidebar-color-active: var(--pgh-brand);
  --scalar-sidebar-search-background: #141414;
  --scalar-sidebar-search-border-color: rgb(255 255 255 / 0.18);
  --scalar-button-1: var(--pgh-brand);
  --scalar-button-1-color: var(--pgh-ink);
  --scalar-button-1-hover: var(--pgh-brand-pale);
  --scalar-color-green: #5fd39a;
  --pgh-method-get: #5fd39a;
  --pgh-method-post: #7fb0fa;
}
.t-doc__sidebar::before {
  content: 'PlacesGH';
  display: flex;
  align-items: center;
  flex: none;
  height: 3.25rem;
  padding: 0 1rem 0 2.85rem;
  font-weight: 800;
  font-stretch: 88%;
  font-size: 1.1rem;
  letter-spacing: -0.01em;
  color: var(--pgh-ink);
  background: var(--pgh-brand) url("${LOGO_ON_LIGHT}") no-repeat left 1rem center;
  background-size: 1.4rem;
}
.t-doc__header, .t-doc__header > header {
  color: var(--pgh-ink);
  background: var(--pgh-brand) !important;
}
.t-doc__header > header :is(button, a, span, svg) {
  color: var(--pgh-ink) !important;
}
@media (width < 1000px) {
  .t-doc__sidebar::before {
    display: none;
  }
}
.t-doc__header > header::after {
  content: 'PlacesGH';
  flex: none;
  margin-left: auto;
  padding: 0 0.5rem 0 1.75rem;
  font-weight: 800;
  font-stretch: 88%;
  line-height: 1.4rem;
  background: url("${LOGO_ON_LIGHT}") no-repeat left center;
  background-size: 1.3rem;
}
.section-header h1, .section-header h2, h1.section-header-label, .introduction-section h1 {
  font-weight: 800 !important;
  font-stretch: 85%;
  letter-spacing: -0.02em;
}
.sidebar-heading-type[style*="--scalar-color-blue"],
.endpoint-method[style*="--scalar-color-blue"],
.operation-request-bar-method[style*="--scalar-color-blue"] {
  color: var(--pgh-method-get) !important;
}
.sidebar-heading-type[style*="--scalar-color-green"],
.endpoint-method[style*="--scalar-color-green"],
.operation-request-bar-method[style*="--scalar-color-green"] {
  color: var(--pgh-method-post) !important;
}
.markdown a {
  text-decoration-color: var(--pgh-brand) !important;
  text-decoration-thickness: 2px !important;
}
::selection {
  background: var(--pgh-brand);
  color: var(--pgh-ink);
}
`;
