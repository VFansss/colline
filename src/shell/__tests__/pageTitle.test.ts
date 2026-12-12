/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import indexHtml from '../../../index.html?raw';
import enMessages from '../../../messages/en.json';
import itMessages from '../../../messages/it.json';
import { m } from '../../paraglide/messages';
import { getLocale, overwriteGetLocale } from '../../paraglide/runtime';

describe('browser tab page title', () => {
  it('sets <title> to CollineOS in index.html', () => {
    const match = indexHtml.match(/<title>([^<]*)<\/title>/);
    expect(match?.[1]).toBe('CollineOS');
  });

  it('defines page_title as CollineOS in both it and en message catalogs', () => {
    expect(itMessages.page_title).toBe('CollineOS');
    expect(enMessages.page_title).toBe('CollineOS');
  });

  it('resolves m.page_title() to CollineOS for both it and en locales', () => {
    expect(m.page_title({}, { locale: 'it' })).toBe('CollineOS');
    expect(m.page_title({}, { locale: 'en' })).toBe('CollineOS');

    const originalGetLocale = getLocale;
    try {
      overwriteGetLocale(() => 'it');
      expect(m.page_title()).toBe('CollineOS');

      overwriteGetLocale(() => 'en');
      expect(m.page_title()).toBe('CollineOS');
    } finally {
      overwriteGetLocale(originalGetLocale);
    }
  });
});
