import test from 'node:test';
import assert from 'node:assert/strict';
import {
  flattenCommunityAddresses, findAspenProperty, hasMoney, nextAspenFriday,
  crewWorkOrder, completionEmail, slotPlans, dayKey, validDescription,
  validResidentName, photoPath, ASPEN_COMMUNITY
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
