import { LOGO_ON_LIGHT } from './brand';

/** The website's palette and fonts for the Scalar reference. The brand colour is never text on white: it is too pale to read, so links use a deeper shade. */
export const DOCS_CSS = `
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/archivo@5/wdth.css');
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist-mono@5/index.css');

:root {
  --pgh-brand: #8ce1b5;
  --pgh-brand-pale: #c2e7ce;
  --pgh-ink: #171c19;
  --scalar-font: 'Archivo Variable', system-ui, sans-serif;
  --scalar-font-code: 'Geist Mono Variable', ui-monospace, Menlo, monospace;
  --scalar-radius: 6px;
  --scalar-radius-lg: 6px;
  --scalar-radius-xl: 12px;
}
.light-mode {
  --scalar-color-blue: #006b3f;
  --scalar-background-1: #faf8f2;
  --scalar-background-2: #eaf5ef;
  --scalar-background-3: #dcebe2;
  --scalar-background-accent: rgb(82 181 126 / 0.22);
  --scalar-color-1: #101713;
  --scalar-color-2: #3a3a3a;
  --scalar-color-3: #5c5c5c;
  --scalar-color-accent: #006b3f;
  --scalar-border-color: rgb(0 0 0 / 0.12);
  --scalar-sidebar-background-1: #faf8f2;
  --scalar-sidebar-color-1: #101713;
  --scalar-sidebar-color-2: #505050;
  --scalar-sidebar-border-color: rgb(0 0 0 / 0.1);
  --scalar-sidebar-item-hover-background: rgb(0 0 0 / 0.04);
  --scalar-sidebar-item-active-background: #ccebd9;
  --scalar-sidebar-color-active: #171c19;
  --scalar-sidebar-search-background: #ffffff;
  --scalar-sidebar-search-border-color: rgb(0 0 0 / 0.18);
  --scalar-button-1: #006b3f;
  --scalar-button-1-color: #ffffff;
  --scalar-button-1-hover: #004c30;
  --scalar-color-green: #00703a;
  --pgh-method-get: #00703a;
  --pgh-method-post: #815600;
}
.dark-mode {
  --scalar-color-blue: #8ce1b5;
  --scalar-background-1: #101713;
  --scalar-background-2: #171c19;
  --scalar-background-3: #21312a;
  --scalar-background-accent: rgb(82 181 126 / 0.14);
  --scalar-color-1: #f7f7f7;
  --scalar-color-2: #c4c4c4;
  --scalar-color-3: #949494;
  --scalar-color-accent: var(--pgh-brand);
  --scalar-border-color: rgb(255 255 255 / 0.14);
  --scalar-sidebar-background-1: #101713;
  --scalar-sidebar-color-1: #f7f7f7;
  --scalar-sidebar-color-2: #a0a0a0;
  --scalar-sidebar-border-color: rgb(255 255 255 / 0.14);
  --scalar-sidebar-item-hover-background: rgb(255 255 255 / 0.05);
  --scalar-sidebar-item-active-background: rgb(82 181 126 / 0.14);
  --scalar-sidebar-color-active: var(--pgh-brand);
  --scalar-sidebar-search-background: #171c19;
  --scalar-sidebar-search-border-color: rgb(255 255 255 / 0.18);
  --scalar-button-1: var(--pgh-brand);
  --scalar-button-1-color: var(--pgh-ink);
  --scalar-button-1-hover: var(--pgh-brand-pale);
  --scalar-color-green: #5fd39a;
  --pgh-method-get: #5fd39a;
  --pgh-method-post: #e9b949;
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
  box-shadow: inset 0 -3px #e9b949;
  background: #eaf5ef url("${LOGO_ON_LIGHT}") no-repeat left 1rem center;
  background-size: 1.4rem;
}
.t-doc__header, .t-doc__header > header {
  color: var(--pgh-ink);
  background: #eaf5ef !important;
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
/* Keep collapsed groups on the page background. */
.light-mode .section-container.tag-section-collapsed {
  background-color: transparent;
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
.markdown p, .markdown li {
  line-height: 1.65;
}
.markdown p {
  max-width: 76ch;
}
.markdown a {
  color: var(--scalar-color-accent) !important;
  text-decoration-color: var(--pgh-brand) !important;
  text-decoration-thickness: 2px !important;
}
::selection {
  background: var(--pgh-brand);
  color: var(--pgh-ink);
}
`;
