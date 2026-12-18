import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  flattenCommunityAddresses, findAspenProperty, hasMoney, nextAspenFriday,
  crewWorkOrder, completionEmail, slotPlans, dayKey, validDescription,
  validResidentName, photoPath, ASPEN_COMMUNITY,   streetLine, streetName,
  managerBuckets, activityFeed, filterManagerRows, requestsByDay, managerStatus,
  pendingResidentCount, workOrderCommunities, streetsWithCounts, matchCatalogAddresses
} from './resident-portal-model.mjs';

test('flat Aspen address list and village lists both flatten', function() {
  var flat = flattenCommunityAddresses({
    name: 'Aspen Ridge',
    community: {
      enabled: true,
      addresses: [
        { id: 'p1', fullAddress: '100 Ridgeview Ln' },
        { id: 'p1', fullAddress: '102 Ridgeview Ln' },
        { fullAddress: '104 Ridgeview Ln' }
      ]
    }
  });
  assert.equal(flat.length, 3);
  assert.equal(flat[0].addressId, 'p1');
  assert.notEqual(flat[1].addressId, 'p1');
  assert.equal(flat[2].fullAddress, '104 Ridgeview Ln');

  var villages = flattenCommunityAddresses({
    community: {
      enabled: true,
      villages: [
        { name: 'Village 1', addresses: [{ id: 'a|1', streetNumber: '10', street: 'Oak', fullAddress: '10 Oak' }] },
        { name: 'Village 2', addresses: [{ id: 'b', fullAddress: '12 Oak' }] }
      ]
    }
  });
  assert.equal(villages.length, 2);
  assert.equal(villages[0].addressId, 'a_1');
  assert.equal(findAspenProperty([{ name: 'Lexington Club' }, { id: 'x', name: 'Aspen Ridge' }]).id, 'x');
});

test('crew work order is instructions only and lands on Friday for the general team', function() {
  var friday = nextAspenFriday(new Date(2026, 11, 10)); // Thursday Dec 10 2026
  assert.equal(friday, '2026-12-11');
  assert.equal(nextAspenFriday(new Date(2026, 11, 11)), '2026-12-11');
  assert.equal(nextAspenFriday(new Date(2026, 11, 12)), '2026-12-18');

  var wo = crewWorkOrder({
    id: 'ar_abc12345',
    requestType: 'weeds',
    description: 'Weeds along the back fence',
    residentName: 'Pat Homeowner',
    addressLabel: '100 Ridgeview Ln',
    notifyEmail: 'pat@example.com',
    monthlyRate: 250
  }, ['https://example.com/before.jpg'], new Date(2026, 11, 10, 9, 0, 0));

  assert.equal(wo.community, ASPEN_COMMUNITY);
  assert.equal(wo.assignedTo, '__team__');
  assert.equal(wo.dueDate, '2026-12-11');
  assert.equal(wo.woNumber, '');
  assert.equal(wo.requestType, 'Weeds');
  assert.equal(wo.details, 'Weeds along the back fence');
  assert.equal(wo.notifyEmail, undefined);
  assert.equal(wo.monthlyRate, undefined);
  assert.equal(JSON.stringify(wo).indexOf('pat@example.com'), -1);
  assert.equal(JSON.stringify(wo).indexOf('$'), -1);
  assert.equal(wo.residentPhotos.length, 1);
});

test('money, estimate numbers, and weak names are rejected', function() {
  assert.equal(hasMoney('Weeds in the side yard'), false);
  assert.equal(hasMoney('Please trim 3 shrubs'), false);
  assert.equal(hasMoney('Cost is $40'), true);
  assert.equal(hasMoney('estimate #4401'), true);
  assert.equal(hasMoney('invoice 12'), true);
  assert.equal(hasMoney('total 125.00'), true);
  assert.equal(validDescription('Weeds'), false);
  assert.equal(validDescription('Weeds along the walk'), true);
  assert.equal(validResidentName('A'), false);
  assert.equal(validResidentName("Mary O'Brien"), true);
  assert.throws(function() {
    crewWorkOrder({
      id: 'ar_abc12345', requestType: 'estimate', description: 'Need a quote for $500 of mulch',
      residentName: 'Pat', addressLabel: '100 Ridgeview Ln'
    }, [], new Date(2026, 11, 10));
  });
});

test('completion email is one resident and includes the photo', function() {
  var mail = completionEmail({
    residentName: 'Pat Homeowner',
    addressLabel: '100 Ridgeview Ln',
    requestType: 'trimming',
    description: 'Hedge along the driveway',
    notifyEmail: 'pat@example.com',
    completedOn: 'Dec 11, 2026',
    completedPhoto: 'https://example.com/after.jpg'
  });
  assert.equal(mail.from, 'contact@yourdiamondlawn.com');
  assert.equal(mail.to, 'pat@example.com');
  assert.match(mail.body, /Hedge along the driveway/);
  assert.match(mail.body, /https:\/\/example.com\/after.jpg/);
  assert.equal(mail.body.indexOf('$'), -1);
  assert.equal(completionEmail({ notifyEmail: '', description: 'Hedge along the driveway', residentName: 'Pat', addressLabel: '1 Main' }), null);
});

test('rate-limit slot ids are UTC and bounded', function() {
  var when = new Date(Date.UTC(2026, 11, 10, 15, 4, 0));
  assert.equal(dayKey(when), '20261210');
  var plans = slotPlans(when, 'ar_100');
  assert.equal(plans.length, 8);
  assert.equal(plans[0].addrSlotId, 'a_20261210_ar_100_1');
  assert.equal(plans[0].hourSlotId, 'h_2026121015_1');
  assert.equal(photoPath('ar_abc12345', 0), 'residentRequests/ar_abc12345/0.jpg');
});

test('portal assets are versioned and the service worker does not keep a stale Aspen copy', function() {
  var root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  var html = fs.readFileSync(path.join(root, 'aspen/index.html'), 'utf8');
  var app = fs.readFileSync(path.join(root, 'aspen/app.js'), 'utf8');
  var sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  var main = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  var core = fs.readFileSync(path.join(root, 'scripts', 'app-core.js'), 'utf8');
  assert.match(html, /app\.js\?v=20261210c/);
  assert.match(html, /tabler-icons\.min\.css\?v=20261210c/);
  assert.match(app, /addresses\.json\?v=20261210c/);
  assert.match(app, /resident-portal-model\.mjs\?v=20261210c/);
  var shellCache = sw.match(/CACHE_NAME\s*=\s*'diamond-shell-v(\d+)'/);
  var appVersion = core.match(/APP_VERSION\s*=\s*'(\d{4}-\d{2}-\d{2})-v(\d+)'/);
  assert.ok(shellCache, 'sw.js CACHE_NAME is diamond-shell-vN');
  assert.ok(appVersion, 'app-core.js APP_VERSION is YYYY-MM-DD-vN');
  var versionDate = new Date(appVersion[1] + 'T00:00:00Z');
  assert.equal(Number.isNaN(versionDate.getTime()), false, 'APP_VERSION date is a real calendar day');
  assert.equal(versionDate.toISOString().slice(0, 10), appVersion[1], 'APP_VERSION date is a real calendar day');
  assert.equal(shellCache[1], appVersion[2], 'shell cache vN matches APP_VERSION');
  assert.match(sw, /\/aspen\//);
  assert.match(sw, /req\.mode === 'navigate'/);
  assert.match(main, /resident-portal-ui\.js\?v=20261210c/);
  assert.equal(main.includes('data-tab="aspenrequests"'), false);
});

test('pending resident requests belong on the Aspen work-order community', function() {
  assert.equal(pendingResidentCount([
    { status: 'pending' },
    { status: 'pending', kind: 'estimate' },
    { status: 'approved' },
    { status: 'completed' },
    null
  ]), 2);
  assert.equal(pendingResidentCount(null), 0);
  assert.deepEqual(
    workOrderCommunities(['The Lexington Club', 'Aspen Ridge'], 3),
    ['The Lexington Club', 'Aspen Ridge']
  );
  assert.deepEqual(
    workOrderCommunities(['The Lexington Club'], 3),
    ['The Lexington Club', ASPEN_COMMUNITY]
  );
  assert.deepEqual(workOrderCommunities(['The Lexington Club'], 0), ['The Lexington Club']);
});

test('manager streets always include every catalog street, even with zero requests', function() {
  var root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  var catalog = JSON.parse(fs.readFileSync(path.join(root, 'aspen/addresses.json'), 'utf8'));
  var streets = streetsWithCounts(catalog.addresses, [
    { addressLabel: '5554 Aspen Ridge Cir, Delray Beach, FL 33484' },
    { addressLabel: '5558 Aspen Ridge Cir, Delray Beach, FL 33484' }
  ]);
  var by = {};
  streets.forEach(function(s) { by[s.label] = s; });
  assert.equal(streets.length, 4);
  assert.equal(by['Aspen Ridge Cir'].homes, 77);
  assert.equal(by['Aspen Ridge Cir'].count, 2);
  assert.equal(by['Aspen Ridge Ct'].homes, 8);
  assert.equal(by['Aspen Ridge Ct'].count, 0);
  assert.equal(by['Aspen Green Ct'].homes, 4);
  assert.equal(by['Aspen Green Ct'].count, 0);
  assert.equal(by['Parker Ridge Ct'].homes, 6);
  assert.equal(by['Parker Ridge Ct'].count, 0);
  var house = matchCatalogAddresses(catalog.addresses, '5734');
  assert.equal(house.length, 1);
  assert.match(house[0].fullAddress, /^5734 Aspen Ridge Cir/);
  assert.equal(matchCatalogAddresses(catalog.addresses, 'aspen green').length, 4);
  assert.equal(matchCatalogAddresses(catalog.addresses, '99999').length, 0);
  var greenOnly = filterManagerRows([
    { status: 'pending', kind: 'maintenance', requestType: 'weeds', addressLabel: '5554 Aspen Ridge Cir, Delray Beach, FL', residentName: 'Pat', createdAt: '2026-12-10T12:00:00' }
  ], { status: 'all', type: 'all', street: 'Aspen Green Ct', when: 'all', q: '' }, new Date(2026, 11, 10));
  assert.equal(greenOnly.length, 0);
});

test('onsite dashboard groups requests and never includes prices', function() {
  assert.equal(streetLine('5554 Aspen Ridge Cir, Delray Beach, FL 33484'), '5554 Aspen Ridge Cir');
  assert.equal(streetName('5554 Aspen Ridge Cir, Delray Beach, FL 33484'), 'Aspen Ridge Cir');
  assert.equal(streetName('14445 Parker Ridge Ct, Delray Beach, FL 33484'), 'Parker Ridge Ct');
  var now = new Date(2026, 11, 10, 15, 0, 0);
  var rows = [
    { id: 'a', kind: 'maintenance', status: 'pending', requestType: 'weeds', addressLabel: '5554 Aspen Ridge Cir, Delray Beach, FL', residentName: 'Pat', description: 'Quote for $40 of mulch', createdAt: now.toISOString() },
    { id: 'b', kind: 'estimate', status: 'pending', requestType: 'estimate', addressLabel: '5600 Aspen Ridge Ct, Delray Beach, FL', residentName: 'Jordan', description: 'Please look at the side yard', createdAt: now.toISOString() },
    { id: 'c', kind: 'maintenance', status: 'approved', requestType: 'trimming', addressLabel: '5725 Aspen Green Ct, Delray Beach, FL', residentName: 'Sam', description: 'Trim the hedge', createdAt: now.toISOString(), decidedAt: now.toISOString() },
    { id: 'd', kind: 'maintenance', status: 'completed', requestType: 'irrigation', addressLabel: '14445 Parker Ridge Ct, Delray Beach, FL', residentName: 'Alex', description: 'Fix two heads', createdAt: '2026-11-02T12:00:00', decidedAt: '2026-11-03T12:00:00', completedAt: now.toISOString() }
  ];
  var buckets = managerBuckets(rows, now);
  assert.equal(buckets.open.length, 1);
  assert.equal(buckets.estimates.length, 1);
  assert.equal(buckets.scheduled.length, 1);
  assert.equal(buckets.completedMonth.length, 1);
  assert.equal(buckets.completed[0].id, 'd');
  var feed = activityFeed(rows);
  assert.ok(feed.some(function(e) { return e.kind === 'completed' && e.where.indexOf('Parker Ridge') !== -1; }));
  assert.equal(JSON.stringify(feed).indexOf('$'), -1);
  assert.equal(JSON.stringify(feed).indexOf('40'), -1);
  var openOnly = filterManagerRows(rows, { status: 'open', type: 'all', street: 'all', when: 'all', q: '5554' }, now);
  assert.equal(openOnly.length, 1);
  assert.equal(openOnly[0].id, 'a');
  var byStreet = filterManagerRows(rows, { status: 'all', type: 'all', street: 'Aspen Green Ct', when: 'all' }, now);
  assert.equal(byStreet.length, 1);
  assert.equal(byStreet[0].id, 'c');
  assert.equal(managerStatus(rows[0]).label, 'Pending');
  assert.equal(managerStatus(rows[2]).label, 'Approved');
  assert.equal(managerStatus(rows[3]).label, 'Completed');
  var days = requestsByDay(rows, now, 14);
  assert.equal(days.length, 14);
  assert.equal(days[days.length - 1].count, 3);
  assert.equal(JSON.stringify(days).indexOf('$'), -1);
});
