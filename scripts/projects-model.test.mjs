import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const P = require('./projects-model.js');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('crew text rejects prices, cents, and estimate numbers', function () {
  assert.equal(P.hasMoney('Install the front yard plants'), false);
  assert.equal(P.hasMoney('Trim 3 shrubs along the fence'), false);
  assert.equal(P.hasMoney('Cost is $40'), true);
  assert.equal(P.hasMoney('total 125.00'), true);
  assert.equal(P.hasMoney('estimate #4401'), true);
  assert.equal(P.hasMoney('invoice 12'), true);
  assert.equal(P.hasMoney('900 dollars'), true);
});

test('a pasted home list becomes one section per address', function () {
  const parsed = P.parseStopList([
    'Address | Description',
    '100 Example Lane | Front yard install',
    '102 Example Lane\tMulch the front bed',
    '104 Example Lane — Irrigation check',
    '',
    '106 Example Lane'
  ].join('\n'));
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.stops.length, 4);
  assert.equal(parsed.stops[1].description, 'Mulch the front bed');
  assert.equal(parsed.stops[3].description, '');
  const priced = P.parseStopList('108 Example Lane | Quote 4401 for the hedge');
  assert.equal(priced.stops.length, 0);
  assert.match(priced.errors[0].message, /price/);
});

test('one property defaults to a single Front yard section and keeps money off the crew doc', function () {
  const built = P.plan({
    name: "TEST Jay sections",
    date: '2026-12-12',
    description: 'Install and clean up each area.',
    propertyName: 'TEST Hummingbird',
    addressLabel: '1317 Example Dr',
    sections: [
      { name: 'Podocarpus hedge', description: 'Side fence' },
      { name: 'Back fence', description: '' }
    ],
    contractAmount: '$1,250.00',
    privateNotes: 'Office only. Invoice 88 is paid.',
    createdBy: 'owner@example.com',
    now: '2026-12-11T15:00:00.000Z'
  });
  assert.equal(built.ok, true);
  assert.equal(built.project.assignedTo, '__team__');
  assert.equal(built.project.kind, 'single');
  assert.equal(built.sections.length, 2);
  assert.equal(built.sections[0].name, 'Podocarpus hedge');
  assert.equal(built.sections[0].status, 'open');
  assert.equal(built.sections[0].beforePhotos.length, 0);
  assert.equal(built.project.contractAmount, undefined);
  assert.equal(built.privateDoc.contractAmount, 1250);
  assert.match(built.privateDoc.notes, /Invoice 88/);
  assert.deepEqual(P.moneyInCrewFields(built.project, built.sections), []);
  assert.match(built.project.id, /^prj_[a-z0-9]{8,22}$/);
  assert.match(built.sections[0].id, /^sec_[a-z0-9]{8,22}$/);
});

test('a blank single project gets one Front yard section', function () {
  const built = P.plan({
    name: 'TEST single',
    date: '2026-12-12',
    description: 'Front yard only',
    now: '2026-12-11T15:00:00.000Z'
  });
  assert.equal(built.ok, true);
  assert.equal(built.sections.length, 1);
  assert.equal(built.sections[0].name, 'Front yard');
  assert.equal(built.sections[0].stopKey, 'main');
});

test('many homes match a community address only when it is unambiguous', function () {
  const addresses = [
    { id: 'u1', fullAddress: '100 Example Lane, Delray Beach, FL', label: '100' },
    { id: 'u2', fullAddress: '102 Example Lane, Delray Beach, FL', label: '102' },
    { id: 'u3', fullAddress: '100 Example Court, Delray Beach, FL', label: '100 Court' }
  ];
  const built = P.plan({
    name: 'TEST batch',
    date: '2026-12-12',
    description: 'Front yards',
    mode: 'stops',
    sectionName: 'Front yard',
    paste: '100 Example Lane | Front yard install\n102 Example Lane | Front yard install',
    addresses: addresses,
    propertyId: 'lexington-club',
    propertyName: 'Lexington Club',
    now: '2026-12-11T15:00:00.000Z'
  });
  assert.equal(built.ok, true);
  assert.equal(built.project.kind, 'stops');
  assert.equal(built.sections.length, 2);
  assert.equal(built.sections[0].unitId, 'u1');
  assert.equal(built.sections[1].name, 'Front yard');
  assert.equal(built.sections[0].stopKey, 'home-1');
  assert.equal(P.matchAddress(addresses, '100 Example'), null);
});

test('a section cannot be completed until it has a before and an after', function () {
  const built = P.plan({
    name: 'TEST photos',
    date: '2026-12-12',
    description: 'One area',
    now: '2026-12-11T15:00:00.000Z'
  });
  let section = built.sections[0];
  assert.equal(P.canComplete(section), false);
  const before = P.appendPhoto(section, 'before', {
    url: 'https://example.com/before.jpg',
    path: P.photoPath(built.project.id, section.id, 'before'),
    at: '2026-12-12T14:00:00.000Z',
    by: 'Alex'
  });
  assert.equal(before.ok, true);
  section = before.section;
  assert.equal(P.canComplete(section), false);
  const after = P.appendPhoto(section, 'after', {
    url: 'https://example.com/after.jpg',
    path: P.photoPath(built.project.id, section.id, 'after'),
    at: '2026-12-12T16:00:00.000Z',
    by: 'Alex'
  });
  section = after.section;
  assert.equal(P.canComplete(section), true);
  const done = P.completeSection(section, 'Alex', '2026-12-12T16:05:00.000Z');
  assert.equal(done.ok, true);
  assert.equal(done.section.status, 'complete');
  const prog = P.progress([done.section]);
  assert.deepEqual(prog, { done: 1, total: 1, complete: true });
  const reopened = P.reopenSection(done.section);
  assert.equal(reopened.status, 'open');
  assert.equal(reopened.completedBy, '');
  assert.equal(P.progress([reopened]).done, 0);
  assert.equal(P.appendPhoto(section, 'before', { url: 'https://x/$', path: 'p', at: '2026-12-12T14:00:00.000Z', by: 'Alex' }).ok, false);
});

test('profit ignores labor when the service day already paid the crew', function () {
  const covered = P.financeOf({
    contractAmount: 4800,
    materialsCost: 900,
    otherCost: 150,
    laborCost: 600,
    laborCovered: true
  });
  assert.equal(covered.profit, 3750);
  assert.equal(covered.laborCounted, 0);
  assert.equal(Math.round(covered.margin * 100), 78);
  const counted = P.financeOf({
    contractAmount: 8700,
    materialsCost: 3200,
    otherCost: 400,
    laborCost: 2100,
    laborCovered: false
  });
  assert.equal(counted.profit, 3000);
  assert.equal(counted.costs, 5700);
  const week = P.weekBounds('2026-12-11');
  assert.equal(week.start <= '2026-12-12' && week.end >= '2026-12-12', true);
  const summary = P.summarizeProjects([
    { date: '2026-12-12', progress: { done: 1, total: 6, complete: false }, private: { contractAmount: 4800, materialsCost: 900, otherCost: 150, laborCost: 600, laborCovered: true } },
    { date: '2026-12-12', progress: { done: 1, total: 3, complete: false }, private: { contractAmount: 8700, materialsCost: 3200, otherCost: 400, laborCost: 2100, laborCovered: false } }
  ], week);
  assert.equal(summary.contract, 13500);
  assert.equal(summary.profit, 6750);
  assert.equal(summary.active, 2);
  assert.equal(summary.sectionsDone, 2);
  assert.equal(summary.sectionsTotal, 9);
  assert.equal(summary.dueThisWeek, 2);
  const empty = P.financeOf({});
  assert.equal(empty.profit, null);
  assert.equal(empty.contractAmount, null);
});

test('design drawings and Spanish text stay on the section without word-swapping the English', function () {
  const built = P.plan({
    name: 'Lexington Install – Sat 12/12',
    nameEs: 'Instalación en Lexington, sábado 12/12',
    description: '29 stops in install order: front entrance, then plants as listed. Take a before photo and an after photo of the front yard.',
    descriptionEs: '29 paradas en el orden de instalación: entrada delantera, luego las plantas como están en la lista. Tome una foto de antes y una de después del jardín delantero.',
    sectionNameEs: 'Jardín delantero',
    date: '2026-12-12',
    mode: 'stops',
    paste: '100 Example Lane | Front yard install',
    now: '2026-12-11T15:00:00.000Z'
  });
  assert.equal(built.ok, true);
  assert.equal(built.project.name, 'Lexington Install – Sat 12/12');
  assert.equal(built.project.nameEs, 'Instalación en Lexington, sábado 12/12');
  assert.equal(built.sections[0].name, 'Front yard');
  assert.equal(built.sections[0].nameEs, 'Jardín delantero');
  assert.deepEqual(built.sections[0].referenceImages, []);
  const path = P.referencePath(built.project.id, built.sections[0].id);
  assert.match(path, new RegExp('^projects/' + built.project.id + '/' + built.sections[0].id + '/ref_[a-z0-9]{8}\\.jpg$'));
  const added = P.addReference(built.sections[0], {
    url: 'https://example.com/drawing.jpg',
    path: path,
    caption: 'Entrada'
  });
  assert.equal(added.ok, true);
  assert.equal(added.section.referenceImages.length, 1);
  assert.equal(P.addReference(built.sections[0], { url: 'http://example.com/x.jpg', path: path, caption: '' }).ok, false);
  const removed = P.removeReference(added.section, path);
  assert.equal(removed.referenceImages.length, 0);
});

test('load sheet totals open plant and mulch lines, and the next home skips finished sections', function () {
  const sections = [
    { id: 'a', status: 'complete', stopSort: 0, sort: 0, checklist: [{ kind: 'plant', text: 'Mammy Croton', plant: 'Mammy Croton', size: '3 gal', qty: 9 }] },
    { id: 'b', status: 'open', stopSort: 1, sort: 0, name: 'B', stopLabel: '7817 Example', checklist: [
      { kind: 'plant', text: 'Mammy Croton', plant: 'Mammy Croton', size: '3 gal', qty: 2 },
      { kind: 'plant', text: 'Mammy Croton', plant: 'Mammy Croton', size: '3 gal', qty: 4 },
      { kind: 'mulch', text: 'Brown mulch', plant: 'Brown mulch', size: 'bag', qty: 3 }
    ] },
    { id: 'c', status: 'open', stopSort: 2, sort: 0, name: 'C', stopLabel: '7819 Example', checklist: [] }
  ];
  const lines = P.loadLines(sections);
  const croton = lines.filter(function (l) { return l.name === 'Mammy Croton'; })[0];
  assert.equal(croton.qty, 6);
  assert.equal(croton.key, 'Mammy Croton|3 gal');
  assert.equal(P.nextOpenSection(sections, 'b').id, 'c');
  assert.equal(P.doneSummary({ stopLabel: '7817 Example', name: 'B' }, 12, 30), '7817 B done, 12 of 30');
  const toggled = P.toggleChecklistItem({ checklist: [{ id: 'ck1', done: false, text: 'Keep' }] }, 'ck1', true, 'Alex', '2026-12-12T15:00:00.000Z');
  assert.equal(toggled.checklist[0].done, true);
  assert.equal(toggled.checklist[0].text, 'Keep');
  assert.equal(P.openChecklistCount(toggled), 0);
});

test('a completion report stays client-safe', function () {
  const project = {
    id: 'prj_test1234',
    name: 'Lexington install',
    propertyName: 'Lexington Club',
    addressLabel: '7799 Example Blvd',
    description: 'Install the front yard. Invoice 1044 is $8700.'
  };
  const sections = [
    {
      id: 'sec_done1111', projectId: project.id, status: 'complete', stopSort: 0, sort: 0,
      stopKey: 'home-1', stopLabel: '100 Example Lane', name: 'Front yard',
      description: 'Front yard install. Quote 12 is $400.',
      stopDescription: 'Private crew note $20',
      completedAt: '2026-12-12T18:00:00.000Z', completedBy: 'Alex Crew',
      checklist: [
        { kind: 'plant', text: 'Mammy Croton', size: '3 gal', qty: 6, done: true },
        { kind: 'plant', text: 'Secret price $5', size: '1 gal', qty: 1, done: true },
        { kind: 'mulch', text: 'Brown mulch', size: 'bag', qty: 2, done: false }
      ],
      beforePhotos: [{ url: 'https://example.com/before.jpg', takenAt: '2026-12-12T15:00:00.000Z', lat: 26.4, lng: -80.1, by: 'Alex' }],
      afterPhotos: [{ url: 'https://example.com/after.jpg', at: '2026-12-12T17:00:00.000Z', by: 'Alex' }]
    },
    {
      id: 'sec_open2222', projectId: project.id, status: 'open', stopSort: 1, sort: 0,
      stopKey: 'home-2', stopLabel: '102 Example Lane', name: 'Front yard',
      beforePhotos: [], afterPhotos: []
    }
  ];
  const priced = P.completionReport(project, sections, { clientNotes: 'Please pay $100' });
  assert.equal(priced.ok, false);
  const built = P.completionReport(project, sections, { clientNotes: 'The new plants are watered.' });
  assert.equal(built.ok, true);
  const report = built.report;
  assert.equal(report.sections.length, 1);
  assert.equal(report.summary, 'Sections done 1 of 2');
  assert.equal(report.sections[0].work, '');
  assert.equal(report.sections[0].checks.length, 1);
  assert.equal(report.sections[0].checks[0].text, 'Mammy Croton');
  assert.equal(report.signoff, 'Completed by Diamond Landscapes');
  const dump = JSON.stringify(report);
  assert.equal(dump.includes('Alex'), false);
  assert.equal(dump.includes('26.4'), false);
  assert.equal(dump.includes('$'), false);
  assert.equal(dump.includes('Invoice'), false);
  const one = P.completionReport(project, sections, { stopKey: 'home-2' });
  assert.equal(one.ok, false);
});

test('rules fragments are not deployable on their own', function () {
  const firestore = fs.readFileSync(path.join(root, 'firestore.projects.rules'), 'utf8');
  const storage = fs.readFileSync(path.join(root, 'storage.projects.rules'), 'utf8');
  assert.match(firestore, /Do not deploy this file by itself/);
  assert.match(storage, /Do not deploy this file by itself/);
  assert.match(firestore, /match \/projectPrivate\/\{projectId\}/);
  assert.match(firestore, /allow read: if isManager\(\);/);
  assert.match(firestore, /assignedTo == '__team__'/);
  assert.match(firestore, /isCrewAuth\(\)/);
  assert.match(firestore, /beforePhotos/);
  assert.match(storage, /match \/projects\/\{projectId\}\/\{sectionId\}\/\{fileName\}/);
  assert.match(storage, /image\/jpeg/);
  assert.match(storage, /request\.resource\.size < 1500 \* 1024/);
  assert.match(firestore, /nameEs/);
  assert.match(firestore, /referenceImages/);
  assert.match(storage, /ref_/);
  assert.equal(/firestore\.get/.test(storage), false);
  assert.equal(/allow read, write: if request\.auth != null/.test(firestore), false);
  assert.equal(/allow read: if true/.test(firestore), false);
});
