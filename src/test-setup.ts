import '@testing-library/jest-dom/vitest';

// jsdom (used by UI tests) lacks ResizeObserver, which Radix tooltips need.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
