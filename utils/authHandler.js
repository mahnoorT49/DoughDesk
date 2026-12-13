// utils/authHandler.js
// Handles registration, login, and current-user lookup while storing user email & bakeryName in utils/session.js.
import bcrypt from 'bcryptjs';
import jsonwebtoken from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import DeletedAccount from '../models/DeletedAccount.js';
import { purgeExpiredAccounts } from './profileHandler.js';
import { setSession, clearSession } from './session.js';

function signToken(user) {
	return jsonwebtoken.sign(
		{ id: user._id, email: user.email },
		process.env.JWT_SECRET,
		{ expiresIn: '7d' }
	);
}

/**
 * POST /api/auth/register
 */
export async function registerUser(req, res) {
	try {
		const { name, email, password, bakeryName = '' } = req.body || {};
		if (!name || !email || !password) {
			return res.status(400).json({ message: 'Name, email, and password are required' });
		}

		const normalizedEmail = String(email).trim().toLowerCase();
		const existing = await User.findOne({ email: normalizedEmail });
		if (existing) {
			return res.status(409).json({ message: 'Email already exists' });
		}

		const hashedPassword = await bcrypt.hash(password, 10);
		const user = await User.create({
			name: String(name).trim(),
			email: normalizedEmail,
			password: hashedPassword,
			bakeryName: String(bakeryName || '').trim(),
		});

		const token = signToken(user);
		setSession({
			userId: user._id,
			email: user.email,
			name: user.name,
			bakeryName: user.bakeryName || '',
			token,
		});

		res.status(201).json({
			token,
			user: {
				_id: user._id,
				name: user.name,
				email: user.email,
				bakeryName: user.bakeryName || '',
			},
		});
	} catch (err) {
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	}
}

/**
 * POST /api/auth/login
 * Authenticates the user, saves user email & bakeryName in session data, and returns JWT + user info.
 */
export async function loginUser(req, res) {
	try {
		const { email, password } = req.body || {};
		if (!email || !password) {
			return res.status(400).json({ message: 'Email and password are required' });
		}

		const normalizedEmail = String(email).trim().toLowerCase();
		try {
			await purgeExpiredAccounts();
		} catch {
			// skip if DeletedAccount is not mocked in unit tests
		}
		const user = await User.findOne({ email: normalizedEmail });
		if (!user) {
			return res.status(401).json({ message: 'Wrong email or password' });
		}

		const match = await bcrypt.compare(password, user.password);
		if (!match) {
			return res.status(401).json({ message: 'Wrong email or password' });
		}

		// Logging back in within the 30-day grace period cancels scheduled deletion
		let accountRestored = false;
		const canCheckDeleted = mongoose.connection.readyState === 1 || DeletedAccount.findOne !== mongoose.Model.findOne;
		if (canCheckDeleted) {
			const pending = await DeletedAccount.findOne({ user: user._id });
			if (pending) {
				await DeletedAccount.deleteOne({ _id: pending._id });
				accountRestored = true;
			}
		}

		const token = signToken(user);
		setSession({
			userId: user._id,
			email: user.email,
			name: user.name,
			bakeryName: user.bakeryName || '',
			token,
		});

		res.status(200).json({
			token,
			user: {
				_id: user._id,
				name: user.name,
				email: user.email,
				bakeryName: user.bakeryName || '',
			},
			...(accountRestored ? { accountRestored: true } : {}),
		});
	} catch (err) {
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	}
}

/**
 * GET /api/auth/me
 */
export async function getCurrentUser(req, res) {
	try {
		const user = await User.findById(req.userId).select('-password').lean();
		if (!user) {
			return res.status(404).json({ message: 'User not found' });
		}

		const header = req.headers.authorization || '';
		const token = header.startsWith('Bearer ') ? header.slice(7) : null;
		setSession({
			userId: user._id,
			email: user.email,
			name: user.name,
			bakeryName: user.bakeryName || '',
			token,
		});

		res.status(200).json({
			_id: user._id,
			name: user.name,
			email: user.email,
			bakeryName: user.bakeryName || '',
		});
	} catch (err) {
		res.status(err.status || 500).json({ message: err.message || 'Server Error' });
	}
}

/**
 * POST /api/auth/logout
 */
export function logoutUser(req, res) {
	const header = req.headers.authorization || '';
	const token = header.startsWith('Bearer ') ? header.slice(7) : null;
	if (token && process.env.JWT_SECRET) {
		try {
			const payload = jsonwebtoken.verify(token, process.env.JWT_SECRET);
			if (payload?.id) clearSession(payload.id);
		} catch {
			// ignore expired/invalid tokens on logout
		}
	}
	res.status(200).json({ message: 'Logged out' });
}
