import type {} from '@testing-library/jest-dom/vitest';
import * as jestDomMatchers from '@testing-library/jest-dom/matchers';
import { notifications } from '@mantine/notifications';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

// Registered directly: '@testing-library/jest-dom/vitest' extended a different
// `expect` instance under Vitest 5, so every jest-dom matcher was "Invalid Chai property".
expect.extend(jestDomMatchers);

// Pages load on demand; the first load of one in a test file can take over the default second.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => cleanup());

// jsdom has no ResizeObserver; Recharts' ResponsiveContainer needs one.
class ResizeObserverStub { observe() {} unobserve() {} disconnect() {} }
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

// jsdom has no matchMedia or scrollIntoView; Mantine uses both.
window.matchMedia ??= ((query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;
Element.prototype.scrollIntoView ??= () => {};

// jsdom's File can't be read with arrayBuffer(); the Import page does that.
Blob.prototype.arrayBuffer ??= function arrayBuffer(this: Blob) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(this);
  });
};

afterEach(() => {
  notifications.clean(); // kept outside React, so it would reach the next test
  localStorage.clear();
  document.documentElement.removeAttribute('data-mantine-color-scheme');
});
