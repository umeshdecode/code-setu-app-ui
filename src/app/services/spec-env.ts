// Imported first by specs: assets/env.js is not loaded under Karma, so give ENV a base URL.
(window as any)['env'] = (window as any)['env'] || { CARGO_SETU: 'http://test' };
export {};
