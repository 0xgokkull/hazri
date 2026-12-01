import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLang } from './i18n.ts';

test('detects the spoken language', () => {
  assert.equal(detectLang('Today Wakad site, Sharma contractor, 9 hours, 700 a day, got 200'), 'en');
  assert.equal(detectLang('आज वाकड साइट, शर्मा ठेकेदार, 9 घंटे, 700 रोज़, 200 मिले'), 'hi');
  assert.equal(detectLang('Aaj Wakad site, Sharma thekedar, 9 ghante, 700 roz, 200 mile'), 'hi');
  assert.equal(detectLang('आज वाकड साइट, पाटील मुकादम, 8 तास, 700 रोज, 200 मिळाले'), 'mr');
  assert.equal(detectLang('आज वाकड साइट, शर्मा ठेकेदार, 9 घंटा, 700 रोज, 200 मिलल'), 'bho');
  // English heard by the Hindi listener comes out in Devanagari.
  assert.equal(detectLang('सम पैड में रस 200 फॉर वर्किंग 3 हॉर्स'), 'en');
  // Too little to tell: no switch.
  assert.equal(detectLang('Sharma 700'), null);
  assert.equal(detectLang('हाँ'), null);
});
