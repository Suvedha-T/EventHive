process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_eventhive_integration_suite';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const User = require('../models/User');
const Department = require('../models/Department');
const { validateExtractedFilters, parseJsonSafe } = require('../services/geminiService');

let mongod;
let adminToken;
let organizerToken;
let student1Token;
let student2Token;
let cseDeptId;
let eceDeptId;
let approvedEventId;
let registrationId;

const futureDate = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

describe('EventHive End-to-End API Integration Suite', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);

    const cse = await Department.create({
      name: 'Computer Science & Engineering',
      code: 'CSE',
      description: 'CSE Department',
    });
    const ece = await Department.create({
      name: 'Electronics & Communication Engineering',
      code: 'ECE',
      description: 'ECE Department',
    });
    cseDeptId = String(cse._id);
    eceDeptId = String(ece._id);

    const admin = await User.create({
      name: 'Test Admin',
      email: 'admin@test.edu',
      password: 'Password123!',
      role: 'admin',
    });
    adminToken = jwt.sign({ id: admin._id, role: 'admin' }, process.env.JWT_SECRET, {
      expiresIn: '1d',
    });

    const organizer = await User.create({
      name: 'CSE Organizer',
      email: 'org.cse@test.edu',
      password: 'Password123!',
      role: 'organizer',
      department: cse._id,
    });
    await Department.updateOne({ _id: cse._id }, { $push: { assignedOrganizers: organizer._id } });
    organizerToken = jwt.sign({ id: organizer._id, role: 'organizer' }, process.env.JWT_SECRET, {
      expiresIn: '1d',
    });
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('GET /api/health returns connected status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
  });

  it('Authentication: registers students, blocks privilege escalation, validates JWT', async () => {
    const rogue = await request(app).post('/api/auth/register').send({
      name: 'Rogue User',
      email: 'rogue@test.edu',
      registrationNumber: 'REG000',
      department: cseDeptId,
      year: 2,
      role: 'admin',
      password: 'Password123!',
    });
    assert.equal(rogue.status, 403);

    const reg1 = await request(app).post('/api/auth/register').send({
      name: 'Student One',
      email: 'student1@test.edu',
      registrationNumber: 'EH2026CSE01',
      department: cseDeptId,
      year: 2,
      password: 'Password123!',
    });
    assert.equal(reg1.status, 201);
    assert.equal(reg1.body.user.role, 'student');
    student1Token = reg1.body.token;

    const reg2 = await request(app).post('/api/auth/register').send({
      name: 'Student Two',
      email: 'student2@test.edu',
      registrationNumber: 'EH2026ECE02',
      department: eceDeptId,
      year: 3,
      password: 'Password123!',
    });
    assert.equal(reg2.status, 201);
    student2Token = reg2.body.token;

    const unauth = await request(app).get('/api/auth/me');
    assert.equal(unauth.status, 401);

    const badToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    assert.equal(badToken.status, 401);
  });

  it('Departments: Admin CRUD and deletion integrity protection', async () => {
    const forbidden = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ name: 'Test Dept', code: 'TST' });
    assert.equal(forbidden.status, 403);

    const created = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Mechanical Engineering', code: 'MECH', description: 'Mech Dept' });
    assert.equal(created.status, 201);
    const mechId = created.body.department._id;

    // CSE has dependent users, so delete must return 409
    const blockedDelete = await request(app)
      .delete(`/api/departments/${cseDeptId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(blockedDelete.status, 409);

    // Unused MECH can be deleted cleanly
    const cleanDelete = await request(app)
      .delete(`/api/departments/${mechId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(cleanDelete.status, 200);
  });

  it('Events & Approvals: Organizer creates Pending event, Admin rejects then approves', async () => {
    // Reject cross-department creation by organizer
    const wrongDept = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        title: 'ECE Unauthorized Event',
        description: 'Should fail',
        department: eceDeptId,
        category: 'Workshop',
        eventScope: 'Inter-department',
        eventDate: futureDate(10),
        startTime: '10:00 AM',
        endTime: '01:00 PM',
        registrationDeadline: futureDate(5),
        venue: 'Hall A',
        maxCapacity: 50,
      });
    assert.equal(wrongDept.status, 403);

    // Invalid deadline > eventDate
    const badDeadline = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        title: 'Bad Deadline Event',
        description: 'Should fail',
        category: 'Workshop',
        eventScope: 'Inter-department',
        eventDate: futureDate(5),
        startTime: '10:00 AM',
        endTime: '01:00 PM',
        registrationDeadline: futureDate(10),
        venue: 'Hall A',
        maxCapacity: 50,
      });
    assert.equal(badDeadline.status, 400);

    // Valid event creation
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        title: 'AI Systems Hackathon',
        description: 'Build AI applications in 24 hours.',
        category: 'Hackathon',
        eventScope: 'Inter-department',
        eventDate: futureDate(14),
        startTime: '09:00 AM',
        endTime: '05:00 PM',
        registrationDeadline: futureDate(10),
        venue: 'Main Auditorium',
        maxCapacity: 1,
        registrationFee: 0,
        registrationType: 'individual',
      });
    assert.equal(created.status, 201);
    assert.equal(created.body.event.status, 'Pending');
    approvedEventId = created.body.event._id;

    // Pending event must NOT appear to students
    const studentListBefore = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(studentListBefore.status, 200);
    assert.equal(studentListBefore.body.events.length, 0);

    const directHidden = await request(app)
      .get(`/api/events/${approvedEventId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(directHidden.status, 403);

    // Admin rejects with reason
    const rejected = await request(app)
      .patch(`/api/events/${approvedEventId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Please clarify venue room.' });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.event.status, 'Rejected');

    // Organizer revises & resubmits
    const revised = await request(app)
      .put(`/api/events/${approvedEventId}`)
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ venue: 'Main Auditorium - Block A', resubmit: true });
    assert.equal(revised.status, 200);
    assert.equal(revised.body.event.status, 'Pending');

    // Admin approves
    const approved = await request(app)
      .patch(`/api/events/${approvedEventId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(approved.status, 200);
    assert.equal(approved.body.event.status, 'Approved');

    // Now visible to students
    const studentListAfter = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(studentListAfter.status, 200);
    assert.equal(studentListAfter.body.events.length, 1);
  });

  it('Registrations: prevents duplicates, enforces capacity atomically, allows update & cancel', async () => {
    const regRes = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ eventId: approvedEventId, registrationType: 'individual', notes: 'Excited!' });
    assert.equal(regRes.status, 201);
    registrationId = regRes.body.registration._id;

    // Duplicate registration blocked
    const dupRes = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ eventId: approvedEventId, registrationType: 'individual' });
    assert.equal(dupRes.status, 409);

    // Capacity is 1, so Student 2 must be rejected with 409
    const fullRes = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ eventId: approvedEventId, registrationType: 'individual' });
    assert.equal(fullRes.status, 409);

    // Student 2 cannot read or cancel Student 1's registration
    const snooping = await request(app)
      .get(`/api/registrations/${registrationId}`)
      .set('Authorization', `Bearer ${student2Token}`);
    assert.equal(snooping.status, 403);

    // Student 1 updates notes
    const updated = await request(app)
      .put(`/api/registrations/${registrationId}`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ notes: 'Bringing laptop' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.registration.notes, 'Bringing laptop');

    // Organizer views event registrations
    const orgRegs = await request(app)
      .get(`/api/registrations/event/${approvedEventId}`)
      .set('Authorization', `Bearer ${organizerToken}`);
    assert.equal(orgRegs.status, 200);
    assert.equal(orgRegs.body.registrations.length, 1);

    // Student 1 cancels -> frees seat so Student 2 can register
    const cancelled = await request(app)
      .patch(`/api/registrations/${registrationId}/cancel`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.registration.status, 'Cancelled');

    const reg2Res = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ eventId: approvedEventId, registrationType: 'individual' });
    assert.equal(reg2Res.status, 201);
  });

  it('External Events, Notifications, and Dashboards return accurate database metrics', async () => {
    const extCreate = await request(app)
      .post('/api/external-events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        organizationName: 'IEEE Chapter',
        eventName: 'IEEE Tech Summit',
        location: 'City Convention Hall',
        eventDate: futureDate(20),
        registrationDeadline: futureDate(15),
        description: 'External symposium',
        externalRegistrationUrl: 'https://example.org/ieee',
      });
    assert.equal(extCreate.status, 201);
    const extId = extCreate.body.externalEvent._id;

    // Hidden before admin approval
    const beforeApprove = await request(app).get('/api/external-events');
    assert.equal(beforeApprove.body.externalEvents.length, 0);

    await request(app)
      .patch(`/api/external-events/${extId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);

    const afterApprove = await request(app).get('/api/external-events');
    assert.equal(afterApprove.body.externalEvents.length, 1);

    // Notifications
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${student2Token}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.notifications.length >= 1);

    const markAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${student2Token}`);
    assert.equal(markAll.status, 200);
    assert.equal(markAll.body.unreadCount, 0);

    // Dashboards + RBAC check
    const stuDash = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${student2Token}`);
    assert.equal(stuDash.status, 200);
    assert.equal(stuDash.body.stats.totalRegistered, 1);

    const orgDash = await request(app)
      .get('/api/dashboard/organizer')
      .set('Authorization', `Bearer ${organizerToken}`);
    assert.equal(orgDash.status, 200);
    assert.equal(orgDash.body.stats.totalCreatedEvents, 1);

    const admDash = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(admDash.status, 200);
    assert.equal(admDash.body.stats.totalStudents, 2);

    const forbiddenDash = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(forbiddenDash.status, 403);
  });

  it('AI Discovery: validates queries, handles missing Gemini key gracefully, and sanitizes filters', async () => {
    const emptyQuery = await request(app)
      .post('/api/ai/discover')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ query: '   ' });
    assert.equal(emptyQuery.status, 400);

    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const missingKeyRes = await request(app)
      .post('/api/ai/discover')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ query: 'Find upcoming AI workshops' });
    assert.equal(missingKeyRes.status, 503);

    if (prevKey) process.env.GEMINI_API_KEY = prevKey;

    // Unit-test filter sanitization against allowlists
    const parsed = parseJsonSafe('```json\n{"category":"Hackathon","isFree":true,"departmentCodes":["cse","FAKE"],"eligibleYear":2,"excludeUserDepartment":true}\n```');
    assert.equal(parsed.category, 'Hackathon');

    const validated = validateExtractedFilters(
      {
        ...parsed,
        category: 'InvalidCategory',
        eventScope: 'Intra-department',
      },
      [{ _id: cseDeptId, code: 'CSE', name: 'Computer Science' }],
      { departmentId: eceDeptId, year: 3 }
    );
    assert.equal(validated.category, null); // Invalid category stripped
    assert.equal(validated.eventScope, 'Intra-department');
    assert.deepEqual(validated.departmentIds, [cseDeptId]);
    assert.equal(validated.excludeDepartmentId, eceDeptId);
    assert.equal(validated.eligibleYear, 2);
  });
});
