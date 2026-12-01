import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumberWords, parseEntry, parseYesNo, parseFieldOnly, checkMath, missingFields } from './parse.ts';

const TODAY = new Date(2026, 11, 1); // 2026-12-01
const p = (s: string) => parseEntry(s, TODAY);

test('number words', () => {
  const cases: [string, number | null][] = [
    ['dedh sau', 150], ['dhai sau', 250], ['paune do sau', 175], ['saade saat sau', 750],
    ['sava sau', 125], ['saat sau', 700], ['hazaar', 1000], ['hajar', 1000],
    ['do hazaar paanch sau', 2500], ['teen sau pachaas', 350], ['teen sau', 300],
    ['700', 700], ['७००', 700], ['1,200', 1200], ['₹700', 700], ['700 rs', 700], ['700rs', 700],
    ['सात सौ', 700], ['डेढ़ सौ', 150], ['साढ़े सात सौ', 750],
    ['सव्वा सातशे', 725], ['साडेसातशे', 750], ['पावणे दोनशे', 175], ['shambhar', 100],
    ['dodshe', 150], ['adichshe', 250], ['दीडशे', 150], ['satshe', 700], ['pachshe', 500],
    ['saade aath', 8.5], ['kuch nahi', null], ['', null],
  ];
  for (const [s, n] of cases) assert.equal(parseNumberWords(s), n, s);
});

test('Hinglish full entry', () => {
  assert.deepEqual(p('Aaj Wakad site, Sharma thekedar, 9 ghante, 700 roz, 200 mile.'), {
    date: '2026-12-01', site: 'Wakad', contractor: 'Sharma', hours: 9, rate: 700, paid: 200, due: 500,
  });
});

test('Devanagari full entry', () => {
  assert.deepEqual(p('आज वाकड साइट शर्मा ठेकेदार 9 घंटे 700 रोज 200 मिले'), {
    date: '2026-12-01', site: 'वाकड', contractor: 'शर्मा', hours: 9, rate: 700, paid: 200, due: 500,
  });
});

test('Devanagari digits', () => {
  const e = p('आज शर्मा ठेकेदार ९ घंटे ७०० रोज २०० मिले');
  assert.equal(e.hours, 9); assert.equal(e.rate, 700); assert.equal(e.paid, 200);
});

test('kal + number words', () => {
  assert.deepEqual(
    p('kal Hinjewadi site pe kaam kiya, Patil thekedar, aath ghante, saade saat sau rupaye roz, dedh sau mile'),
    { date: '2026-11-30', site: 'Hinjewadi', contractor: 'Patil', hours: 8, rate: 750, paid: 150, due: 600 },
  );
});

test('Bhojpuri keyword-before-number for paid', () => {
  assert.deepEqual(p('aaj kaam kaile Sharma thekedar ke saathe, 8 ghanta, 600 rozana, paisa mila 300'), {
    date: '2026-12-01', contractor: 'Sharma', hours: 8, rate: 600, paid: 300, due: 300,
  });
});

test('Marathi Latin', () => {
  assert.deepEqual(p('aaj Wakad la kaam kela, Patil mukadam, 8 taas, 700 roj, 200 milale'), {
    date: '2026-12-01', site: 'Wakad', contractor: 'Patil', hours: 8, rate: 700, paid: 200, due: 500,
  });
});

test('Marathi Devanagari with fused numbers', () => {
  const e = p('काल वाकडला काम केले पाटील मुकादम 8 तास साडेसातशे रोज पावणे दोनशे मिळाले');
  assert.equal(e.date, '2026-11-30');
  assert.equal(e.site, 'वाकड');
  assert.equal(e.contractor, 'पाटील');
  assert.equal(e.rate, 750); assert.equal(e.paid, 175); assert.equal(e.due, 575);
});

test('parso => 2 days ago', () => {
  assert.equal(p('parso 700 roz').date, '2026-11-29');
});

test('per day / din ka multi-word rate', () => {
  assert.equal(p('700 per day').rate, 700);
  assert.equal(p('600 rupaye din ka').rate, 600);
});

test('never guess: no paid amount => paid undefined', () => {
  const e = p('aaj Sharma thekedar 700 roz');
  assert.equal(e.paid, undefined); assert.equal(e.due, undefined); assert.equal(e.rate, 700);
  assert.equal(p('aaj 500').rate, undefined); // a bare number binds to nothing
  assert.deepEqual(missingFields(e), ['paid']);
});

test('kuch nahi mila => paid 0', () => {
  assert.equal(p('700 roz, kuch nahi mila').paid, 0);
});

test('explicit baaki overrides computed due', () => {
  assert.equal(p('700 roz 200 mile baaki 400').due, 400);
  assert.equal(p('700 roz 200 mile 500 baaki').due, 500);
});

test('partial corrections', () => {
  assert.deepEqual(p('mile 300'), { date: '2026-12-01', paid: 300 });
  assert.deepEqual(p('rate 650'), { date: '2026-12-01', rate: 650 });
  assert.deepEqual(p('ghante 10'), { date: '2026-12-01', hours: 10 });
  assert.deepEqual(p('300 mile'), { date: '2026-12-01', paid: 300 });
  const e = p('mile 300 rate 650');
  assert.equal(e.paid, 300); assert.equal(e.rate, 650);
});

test('parseFieldOnly', () => {
  assert.deepEqual(parseFieldOnly('teen sau', 'paid'), { paid: 300 });
  assert.deepEqual(parseFieldOnly('saade saat sau', 'rate'), { rate: 750 });
  assert.deepEqual(parseFieldOnly('300 mile', 'paid'), { paid: 300 });
  assert.deepEqual(parseFieldOnly('sharma ji', 'contractor'), { contractor: 'Sharma' });
  assert.deepEqual(parseFieldOnly('Patil thekedar', 'contractor'), { contractor: 'Patil' });
  assert.deepEqual(parseFieldOnly('hmm pata nahi', 'paid'), {});
});

test('yes/no', () => {
  for (const y of ['haan', 'ha', 'sahi', 'theek hai', 'हाँ', 'हो', 'barobar', 'Haan ji, sahi hai.'])
    assert.equal(parseYesNo(y), 'yes', y);
  for (const n of ['nahi', 'galat', 'नहीं', 'नाही', 'theek nahi hai'])
    assert.equal(parseYesNo(n), 'no', n);
  assert.equal(parseYesNo('kya?'), null);
});

test('checkMath', () => {
  assert.equal(checkMath({ rate: 700, paid: 200, due: 500 }), true);
  assert.equal(checkMath({ rate: 700, paid: 200, due: 400 }), false);
  assert.equal(checkMath({ rate: 700, paid: 200 }), true);
  assert.equal(checkMath(p('700 roz 200 mile baaki 400')), false);
});

test('missingFields order', () => {
  assert.deepEqual(missingFields({}), ['contractor', 'rate', 'paid']);
  assert.deepEqual(missingFields({ contractor: 'X', paid: 0 }), ['rate']);
});

test('Marathi verb before contractor is not part of the name', () => {
  const e = parseEntry('आज वाकड ला काम केलं पाटील मुकादम 8 तास 700 रोज 200 मिळाले');
  assert.equal(e.contractor, 'पाटील');
  assert.equal(e.site, 'वाकड');
});

test('English sentences', () => {
  assert.deepEqual(
    p('Today Wakad site, Sharma contractor, 9 hours, 700 a day, got 200'),
    { date: '2026-12-01', hours: 9, rate: 700, paid: 200, due: 500, contractor: 'Sharma', site: 'Wakad' },
  );
  const y = p('Yesterday I worked 8 hours for Patil contractor, 600 per day, paid 600');
  assert.equal(y.date, '2026-11-30');
  assert.equal(y.rate, 600);
  assert.equal(y.paid, 600);
  assert.equal(y.contractor, 'Patil');
  assert.equal(parseYesNo('yes'), 'yes');
  assert.equal(parseYesNo('no, wrong'), 'no');
  assert.equal(parseYesNo('यस'), 'yes');
});

test('English written in Devanagari by the Hindi listener', () => {
  const e = p('सम पैड में रस 200 फॉर वर्किंग 3 हॉर्स');
  assert.equal(e.paid, 200);
  assert.equal(e.hours, 3);
});
