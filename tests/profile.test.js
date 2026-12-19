// Run with: node --test tests/profile.test.js
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

process.env.JWT_SECRET = 'test-secret';
process.env.DEV_AUTO_LOGIN = 'false';

import { createApp } from '../server.js';
import User from '../models/User.js';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import DeletedAccount from '../models/DeletedAccount.js';
import { purgeExpiredAccounts } from '../utils/profileHandler.js';
import { getSessionEmail, getSessionBakeryName, clearSession } from '../utils/session.js';

const servers = [];
after(() => {
	servers.forEach((server) => {
		server.closeAllConnections();
		server.close();
	});
});

async function startTestServer() {
	const app = createApp();
	const server = app.listen(0);
	servers.push(server);
	await new Promise((resolve) => server.once('listening', resolve));
	return {
		baseUrl: `http://localhost:${server.address().port}`,
		stop: () => server.close(),
	};
}

function fakeDb({ users = [], materials = [], products = [], logs = [], deletedAccounts = [] }) {
	User.findOne = async (filter) => users.find((u) => u.email === filter.email) || null;
	User.findById = (id) => {
		const user = users.find((u) => String(u._id) === String(id)) || null;
		const q = {
			select: () => q,
			lean: async () => user,
			then: (resolve, reject) => Promise.resolve(user).then(resolve, reject),
		};
		return q;
	};
	User.findByIdAndUpdate = async (id, update) => {
		const user = users.find((u) => String(u._id) === String(id));
		if (user && update?.$set) Object.assign(user, update.$set);
		return user || null;
	};
	User.findByIdAndDelete = async (id) => {
		const idx = users.findIndex((u) => String(u._id) === String(id));
		return idx === -1 ? null : users.splice(idx, 1)[0];
	};

	DeletedAccount.findOne = async (filter) =>
		deletedAccounts.find((d) => String(d.user) === String(filter.user)) || null;
	DeletedAccount.find = async (filter) => {
		const cutoff = filter?.scheduledDeletionAt?.$lte;
		return deletedAccounts.filter((d) => !cutoff || new Date(d.scheduledDeletionAt) <= new Date(cutoff));
	};
	DeletedAccount.findOneAndUpdate = async (filter, update) => {
		let entry = deletedAccounts.find((d) => String(d.user) === String(filter.user));
		if (!entry) {
			entry = { _id: `del${deletedAccounts.length + 1}`, ...update.$set };
			deletedAccounts.push(entry);
		} else {
			Object.assign(entry, update.$set);
		}
		return entry;
	};
	DeletedAccount.deleteOne = async (filter) => {
		const idx = deletedAccounts.findIndex((d) => String(d._id) === String(filter._id));
		if (idx !== -1) deletedAccounts.splice(idx, 1);
	};

	const removeByUser = (arr, userId) => {
		for (let i = arr.length - 1; i >= 0; i--) {
			if (String(arr[i].user) === String(userId)) arr.splice(i, 1);
		}
	};

	Material.find = async (filter) => materials.filter((m) => String(m.user) === String(filter.user));
	Product.find = async (filter) => products.filter((p) => String(p.user) === String(filter.user));
	StockLog.find = async (filter) => logs.filter((l) => String(l.user) === String(filter.user));
	Material.deleteMany = async (filter) => removeByUser(materials, filter.user);
	Product.deleteMany = async (filter) => removeByUser(products, filter.user);
	StockLog.deleteMany = async (filter) => removeByUser(logs, filter.user);
}

test('Profile: name/bakeryName keep session, email/password verify old password & log out, delete waits 30 days then purges', async () => {
	clearSession();
	const passwordHash = await bcrypt.hash('oldpass123', 10);
	const userId = '66f000000000000000000001';
	const users = [
		{ _id: userId, name: 'Irina', email: 'irina@example.com', bakeryName: '', password: passwordHash },
		{ _id: 'u2', name: 'Other', email: 'taken@example.com', bakeryName: '', password: passwordHash },
	];
	const materials = [{ _id: 'm1', user: userId, name: 'Flour' }];
	const products = [{ _id: 'p1', user: userId, name: 'Cake' }];
	const logs = [{ _id: 'l1', user: userId, type: 'use' }];
	const deletedAccounts = [];

	fakeDb({ users, materials, products, logs, deletedAccounts });
	const s = await startTestServer();

	// 1. Login
	const loginRes = await fetch(`${s.baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email: 'irina@example.com', password: 'oldpass123' }),
	});
	let token = (await loginRes.json()).token;
	assert.equal(getSessionEmail(userId), 'irina@example.com');

	// 2. Update name and bakeryName -> stays logged in and updates session bakeryName
	const nameRes = await fetch(`${s.baseUrl}/api/profile`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify({ name: 'Irina K', bakeryName: 'Coffee Castle' }),
	});
	assert.equal(nameRes.status, 200);
	const nameData = await nameRes.json();
	assert.equal(nameData.requiresLogin, false);
	assert.equal(nameData.user.name, 'Irina K');
	assert.equal(nameData.user.bakeryName, 'Coffee Castle');
	assert.equal(getSessionEmail(userId), 'irina@example.com');
	assert.equal(getSessionBakeryName(userId), 'Coffee Castle');

	// Dashboard reflects bakeryName and title
	const dashRes = await fetch(`${s.baseUrl}/api/dashboard`, {
		headers: { Authorization: `Bearer ${token}` },
	});
	assert.equal(dashRes.status, 200);
	const dashData = await dashRes.json();
	assert.equal(dashData.bakeryName, 'Coffee Castle');
	assert.equal(dashData.title, 'Coffee Castle at a glance');

	// 3. Changing email without password or with wrong password fails (400 / 401)
	const noPwdEmail = await fetch(`${s.baseUrl}/api/profile/email`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify({ newEmail: 'irinak@example.com' }),
	});
	assert.equal(noPwdEmail.status, 400);

	const badPwdEmail = await fetch(`${s.baseUrl}/api/profile/email`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify({ newEmail: 'irinak@example.com', currentPassword: 'wrong' }),
	});
	assert.equal(badPwdEmail.status, 401);

	// 4. Reject duplicate email even with right password
	const dupRes = await fetch(`${s.baseUrl}/api/profile/email`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify({ newEmail: 'taken@example.com', currentPassword: 'oldpass123' }),
	});
	assert.equal(dupRes.status, 409);

	// 5. Update email with valid password -> logs out and asks user to log in again
	const emailRes = await fetch(`${s.baseUrl}/api/profile/email`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify({ newEmail: 'irinak@example.com', currentPassword: 'oldpass123' }),
	});
	assert.equal(emailRes.status, 200);
	const emailData = await emailRes.json();
	assert.equal(emailData.requiresLogin, true);
	assert.match(emailData.message, /log in again/i);
	assert.equal(getSessionEmail(userId), null);

	// 6. Log back in with new email
	const relogin1 = await fetch(`${s.baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email: 'irinak@example.com', password: 'oldpass123' }),
	});
	assert.equal(relogin1.status, 200);
	token = (await relogin1.json()).token;
	assert.equal(getSessionEmail(userId), 'irinak@example.com');

	// 7. Change password with wrong old password -> 401
	const badPass = await fetch(`${s.baseUrl}/api/profile/password`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify({ oldPassword: 'wrong', newPassword: 'newpass456' }),
	});
	assert.equal(badPass.status, 401);

	// 8. Change password -> 200, logs out (requiresLogin: true, session cleared), can log in with new password
	const goodPass = await fetch(`${s.baseUrl}/api/profile/password`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify({ oldPassword: 'oldpass123', newPassword: 'newpass456' }),
	});
	assert.equal(goodPass.status, 200);
	const passData = await goodPass.json();
	assert.equal(passData.requiresLogin, true);
	assert.match(passData.message, /log in again/i);
	assert.equal(getSessionEmail(userId), null);

	const relogin2 = await fetch(`${s.baseUrl}/api/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email: 'irinak@example.com', password: 'newpass456' }),
	});
	assert.equal(relogin2.status, 200);
	token = (await relogin2.json()).token;

	// 9. Delete account -> says it stays for 30 days, logs out, data still exists until 30 days pass
	const delRes = await fetch(`${s.baseUrl}/api/profile`, {
		method: 'DELETE',
		headers: { Authorization: `Bearer ${token}` },
	});
	assert.equal(delRes.status, 200);
	const delData = await delRes.json();
	assert.equal(delData.requiresLogout, true);
	assert.match(delData.message, /30 days/i);
	assert.equal(getSessionEmail(userId), null);
	assert.equal(deletedAccounts.length, 1);
	assert.equal(users.length, 2);

	// 10. Before 30 days pass, purgeExpiredAccounts does not delete it
	const purgedEarly = await purgeExpiredAccounts(new Date(Date.now() + 10 * 24 * 60 * 60 * 1000));
	assert.equal(purgedEarly, 0);
	assert.equal(users.length, 2);

	// 11. After 30 days pass, purgeExpiredAccounts permanently deletes user + all data
	const purgedAfter30 = await purgeExpiredAccounts(new Date(Date.now() + 31 * 24 * 60 * 60 * 1000));
	assert.equal(purgedAfter30, 1);
	assert.equal(users.length, 1);
	assert.equal(materials.length, 0);
	assert.equal(products.length, 0);
	assert.equal(logs.length, 0);
	assert.equal(deletedAccounts.length, 0);

	s.stop();
});
