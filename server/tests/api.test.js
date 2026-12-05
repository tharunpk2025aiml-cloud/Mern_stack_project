const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key_pulseworks_2026';
process.env.NODE_ENV = 'test';
process.env.AI_API_KEY = '';

const { connectDB, disconnectDB } = require('../config/db');
const { createApp } = require('../app');
const User = require('../models/User');
const { UPLOADS_DIR } = require('../middleware/uploadMiddleware');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/pulseworks_ai_test';

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);
// Minimal valid JPEG header bytes
const TINY_JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }
  capture(res) {
    const setCookieHeaders = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const header of setCookieHeaders) {
      const [pair] = header.split(';');
      const eqIdx = pair.indexOf('=');
      if (eqIdx > 0) {
        const name = pair.slice(0, eqIdx).trim();
        const val = pair.slice(eqIdx + 1).trim();
        if (!val) {
          this.cookies.delete(name);
        } else {
          this.cookies.set(name, val);
        }
      }
    }
  }
  header() {
    if (this.cookies.size === 0) return '';
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }
  clear() {
    this.cookies.clear();
  }
}

const apiRequest = async (baseUrl, jar, method, urlPath, body = null, isFormData = false) => {
  const headers = {};
  const cookieHeader = jar?.header();
  if (cookieHeader) headers.Cookie = cookieHeader;

  let payload = body;
  if (body && !isFormData) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: payload,
  });

  if (jar) jar.capture(res);
  const json = await res.json();
  return { status: res.status, headers: res.headers, body: json };
};

describe('PulseWorks AI Full-Stack Backend API Integration Tests', () => {
  let server;
  let baseUrl;
  const memberJar = new CookieJar();
  const secondMemberJar = new CookieJar();
  const adminJar = new CookieJar();

  let createdTaskId;
  let uploadedAttachmentId;
  let uploadedAttachmentFilename;

  before(async () => {
    await connectDB(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
  });

  after(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
    await new Promise((resolve) => server.close(resolve));
  });

  describe('Authentication & User Security', () => {
    it('registers a new member, hashes password, creates workspace, and sets HTTP-only cookie', async () => {
      const res = await apiRequest(baseUrl, memberJar, 'POST', '/auth/signup', {
        name: 'Alice Member',
        email: 'alice@pulseworks.test',
        password: 'Password123',
        confirmPassword: 'Password123',
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.role, 'member');
      assert.ok(res.body.data.user.activeWorkspace);
      assert.ok(memberJar.cookies.get('pulseworks_token'));

      const dbUser = await User.findOne({ email: 'alice@pulseworks.test' }).select('+password');
      assert.ok(dbUser.password);
      assert.notEqual(dbUser.password, 'Password123');
      assert.ok(dbUser.password.startsWith('$2'));
    });

    it('rejects duplicate email registration', async () => {
      const res = await apiRequest(baseUrl, new CookieJar(), 'POST', '/auth/signup', {
        name: 'Alice Duplicate',
        email: 'alice@pulseworks.test',
        password: 'Password123',
        confirmPassword: 'Password123',
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    });

    it('rejects unauthenticated access to /auth/me with 401', async () => {
      const res = await apiRequest(baseUrl, new CookieJar(), 'GET', '/auth/me');
      assert.equal(res.status, 401);
    });

    it('maintains session via /auth/me, rejects invalid login, and clears cookie on logout', async () => {
      const meRes = await apiRequest(baseUrl, memberJar, 'GET', '/auth/me');
      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.data.user.email, 'alice@pulseworks.test');

      const badLogin = await apiRequest(baseUrl, new CookieJar(), 'POST', '/auth/login', {
        email: 'alice@pulseworks.test',
        password: 'WrongPassword1',
      });
      assert.equal(badLogin.status, 401);

      const logoutRes = await apiRequest(baseUrl, memberJar, 'POST', '/auth/logout');
      assert.equal(logoutRes.status, 200);

      const afterLogoutMe = await apiRequest(baseUrl, memberJar, 'GET', '/auth/me');
      assert.equal(afterLogoutMe.status, 401);

      // Re-login for remaining tests
      const loginRes = await apiRequest(baseUrl, memberJar, 'POST', '/auth/login', {
        email: 'alice@pulseworks.test',
        password: 'Password123',
      });
      assert.equal(loginRes.status, 200);
    });

    it('prevents role escalation via profile update and requires current password for password changes', async () => {
      const profileRes = await apiRequest(baseUrl, memberJar, 'PATCH', '/auth/profile', {
        name: 'Alice Updated',
        role: 'admin',
      });
      assert.equal(profileRes.status, 200);
      assert.equal(profileRes.body.data.user.name, 'Alice Updated');
      assert.equal(profileRes.body.data.user.role, 'member');

      const badPwRes = await apiRequest(baseUrl, memberJar, 'PATCH', '/auth/password', {
        currentPassword: 'WrongPassword1',
        newPassword: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      });
      assert.equal(badPwRes.status, 400);

      const goodPwRes = await apiRequest(baseUrl, memberJar, 'PATCH', '/auth/password', {
        currentPassword: 'Password123',
        newPassword: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      });
      assert.equal(goodPwRes.status, 200);
    });
  });

  describe('Role-Based Access Control (RBAC)', () => {
    it('blocks member from admin endpoints with HTTP 403 and allows seeded admin', async () => {
      const memberAdminAttempt = await apiRequest(baseUrl, memberJar, 'GET', '/admin/users');
      assert.equal(memberAdminAttempt.status, 403);

      // Provision admin directly in DB (simulating seed script)
      const adminUser = new User({
        name: 'Platform Admin',
        email: 'admin@pulseworks.test',
        password: 'AdminPassword123',
        role: 'admin',
      });
      await adminUser.save();

      const adminLogin = await apiRequest(baseUrl, adminJar, 'POST', '/auth/login', {
        email: 'admin@pulseworks.test',
        password: 'AdminPassword123',
      });
      assert.equal(adminLogin.status, 200);

      const adminUsersRes = await apiRequest(baseUrl, adminJar, 'GET', '/admin/users');
      assert.equal(adminUsersRes.status, 200);
      assert.ok(adminUsersRes.body.data.stats.totalUsers >= 2);
      assert.ok(Array.isArray(adminUsersRes.body.data.users));
    });
  });

  describe('Task CRUD, Validation, Search, Analytics & Isolation', () => {
    it('enforces exact title validation message for < 3 and > 120 chars', async () => {
      const shortRes = await apiRequest(baseUrl, memberJar, 'POST', '/tasks', {
        title: 'Hi',
      });
      assert.equal(shortRes.status, 400);
      assert.equal(shortRes.body.message, 'Title must be 3-120 characters');

      const longRes = await apiRequest(baseUrl, memberJar, 'POST', '/tasks', {
        title: 'A'.repeat(121),
      });
      assert.equal(longRes.status, 400);
      assert.equal(longRes.body.message, 'Title must be 3-120 characters');
    });

    it('creates, reads, filters, searches, updates, and computes analytics from MongoDB', async () => {
      const createRes = await apiRequest(baseUrl, memberJar, 'POST', '/tasks', {
        title: 'Design Architecture Spec',
        description: 'Prepare system architecture diagram and API contract for PulseWorks AI.',
        status: 'To do',
        priority: 'High',
        dueDate: '2026-01-01T00:00:00.000Z',
      });
      assert.equal(createRes.status, 201);
      createdTaskId = createRes.body.data.task._id;

      // Second task marked Done
      await apiRequest(baseUrl, memberJar, 'POST', '/tasks', {
        title: 'Setup CI Pipeline',
        description: 'Configure automated test runs.',
        status: 'Done',
        priority: 'Medium',
      });

      const listRes = await apiRequest(baseUrl, memberJar, 'GET', '/tasks');
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.data.tasks.length, 2);

      const searchRes = await apiRequest(baseUrl, memberJar, 'GET', '/tasks?search=Architecture');
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.data.tasks.length, 1);

      const statusRes = await apiRequest(baseUrl, memberJar, 'GET', '/tasks?status=Done');
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.body.data.tasks.length, 1);

      const updateRes = await apiRequest(baseUrl, memberJar, 'PATCH', `/tasks/${createdTaskId}`, {
        status: 'Doing',
        priority: 'Urgent',
      });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.body.data.task.status, 'Doing');
      assert.equal(updateRes.body.data.task.priority, 'Urgent');

      const analyticsRes = await apiRequest(baseUrl, memberJar, 'GET', '/tasks/analytics');
      assert.equal(analyticsRes.status, 200);
      assert.equal(analyticsRes.body.data.summary.totalTasks, 2);
      assert.equal(analyticsRes.body.data.summary.completedTasks, 1);
      assert.equal(analyticsRes.body.data.summary.inProgressTasks, 1);
      assert.equal(analyticsRes.body.data.summary.overdueTasks, 1);
      assert.equal(analyticsRes.body.data.summary.completionPercentage, 50);

      const activitiesRes = await apiRequest(baseUrl, memberJar, 'GET', '/tasks/activities');
      assert.equal(activitiesRes.status, 200);
      assert.ok(activitiesRes.body.data.activities.some((a) => a.action === 'status_changed'));

      // Verify workspace isolation: second member cannot access first member's task
      await apiRequest(baseUrl, secondMemberJar, 'POST', '/auth/signup', {
        name: 'Bob Stranger',
        email: 'bob@pulseworks.test',
        password: 'Password123',
        confirmPassword: 'Password123',
      });
      const crossAccess = await apiRequest(
        baseUrl,
        secondMemberJar,
        'GET',
        `/tasks/${createdTaskId}`
      );
      assert.equal(crossAccess.status, 403);
    });
  });

  describe('Attachments (PNG/JPG/JPEG, 5 MB limit)', () => {
    it('uploads PNG and JPG, rejects unsupported formats and > 5 MB files, and deletes cleanly', async () => {
      // Upload PNG
      const pngForm = new FormData();
      pngForm.append('file', new Blob([TINY_PNG], { type: 'image/png' }), 'diagram.png');
      const pngRes = await apiRequest(
        baseUrl,
        memberJar,
        'POST',
        `/tasks/${createdTaskId}/attachments`,
        pngForm,
        true
      );
      assert.equal(pngRes.status, 201);
      uploadedAttachmentId = pngRes.body.data.attachment._id;
      uploadedAttachmentFilename = pngRes.body.data.attachment.filename;
      assert.ok(fs.existsSync(path.join(UPLOADS_DIR, uploadedAttachmentFilename)));

      // Upload JPG
      const jpgForm = new FormData();
      jpgForm.append('file', new Blob([TINY_JPG], { type: 'image/jpeg' }), 'photo.jpg');
      const jpgRes = await apiRequest(
        baseUrl,
        memberJar,
        'POST',
        `/tasks/${createdTaskId}/attachments`,
        jpgForm,
        true
      );
      assert.equal(jpgRes.status, 201);
      // Cleanup JPG file later via task delete

      // Reject unsupported TXT file on attachment endpoint
      const txtForm = new FormData();
      txtForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
      const badTypeRes = await apiRequest(
        baseUrl,
        memberJar,
        'POST',
        `/tasks/${createdTaskId}/attachments`,
        txtForm,
        true
      );
      assert.equal(badTypeRes.status, 400);

      // Reject > 5 MB file
      const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024, 1);
      const bigForm = new FormData();
      bigForm.append('file', new Blob([oversizedBuffer], { type: 'image/png' }), 'huge.png');
      const bigRes = await apiRequest(
        baseUrl,
        memberJar,
        'POST',
        `/tasks/${createdTaskId}/attachments`,
        bigForm,
        true
      );
      assert.equal(bigRes.status, 400);

      // Delete PNG attachment and verify disk cleanup
      const delAttRes = await apiRequest(
        baseUrl,
        memberJar,
        'DELETE',
        `/tasks/${createdTaskId}/attachments/${uploadedAttachmentId}`
      );
      assert.equal(delAttRes.status, 200);
      assert.equal(fs.existsSync(path.join(UPLOADS_DIR, uploadedAttachmentFilename)), false);
    });
  });

  describe('AI Summary & Grounded Document Q&A', () => {
    it('generates fallback summary when AI_API_KEY is unset and answers grounded document questions', async () => {
      const sumRes = await apiRequest(
        baseUrl,
        memberJar,
        'POST',
        `/ai/tasks/${createdTaskId}/summarize`
      );
      assert.equal(sumRes.status, 200);
      assert.equal(sumRes.body.data.isFallback, true);
      assert.equal(sumRes.body.data.provider, 'local-fallback');
      assert.ok(sumRes.body.data.summary.includes('Design Architecture Spec'));

      // Upload a queryable text document
      const docContent =
        'PulseWorks AI Release Plan:\nThe production deployment window is scheduled for Friday at 18:00 UTC.\nDatabase backups must be verified by the DevOps lead before migration.';
      const docForm = new FormData();
      docForm.append('file', new Blob([docContent], { type: 'text/plain' }), 'release-plan.txt');
      const uploadDocRes = await apiRequest(
        baseUrl,
        memberJar,
        'POST',
        `/ai/tasks/${createdTaskId}/documents`,
        docForm,
        true
      );
      assert.equal(uploadDocRes.status, 201);
      assert.equal(uploadDocRes.body.data.task.documents[0].hasExtractedText, true);

      // Answerable question
      const askGood = await apiRequest(baseUrl, memberJar, 'POST', `/ai/tasks/${createdTaskId}/ask`, {
        question: 'When is the production deployment window scheduled?',
      });
      assert.equal(askGood.status, 200);
      assert.equal(askGood.body.data.sufficientInformation, true);
      assert.ok(askGood.body.data.answer.includes('Friday at 18:00 UTC'));
      assert.equal(askGood.body.data.sources[0].documentName, 'release-plan.txt');

      // Unanswerable question
      const askMissing = await apiRequest(
        baseUrl,
        memberJar,
        'POST',
        `/ai/tasks/${createdTaskId}/ask`,
        {
          question: 'What is the CEO favorite pizza topping?',
        }
      );
      assert.equal(askMissing.status, 200);
      assert.equal(askMissing.body.data.sufficientInformation, false);
      assert.equal(askMissing.body.data.sources.length, 0);
      assert.match(askMissing.body.data.answer, /do not contain sufficient information/i);
    });

    it('deletes task and cleans up remaining files', async () => {
      const delTaskRes = await apiRequest(
        baseUrl,
        memberJar,
        'DELETE',
        `/tasks/${createdTaskId}`
      );
      assert.equal(delTaskRes.status, 200);

      const afterDeleteGet = await apiRequest(
        baseUrl,
        memberJar,
        'GET',
        `/tasks/${createdTaskId}`
      );
      assert.equal(afterDeleteGet.status, 404);
    });
  });
});

