// utils/profileHandler.js
// Profile page handler: view/edit user name & bakeryName, password-verified email/password changes
// (both log out on success), and 30-day scheduled account deletion.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Material from '../models/Material.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import DeletedAccount from '../models/DeletedAccount.js';
import { setSession, clearSession } from './session.js';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

async function verifyCurrentPassword(user, password) {
	if (!password) {
		return { status: 400, message: 'Current password is required' };
	}
	const match = await bcrypt.compare(password, user.password);
	if (!match) {
		return { status: 401, message: 'Current password is incorrect' };
	}
	return null;
}

async function applyEmailChange(user, rawEmail) {
	const normalizedEmail = String(rawEmail || '').trim().toLowerCase();
	if (!normalizedEmail) {
		return { error: { status: 400, message: 'New email is required' } };
	}
	if (normalizedEmail !== user.email) {
		const existing = await User.findOne({ email: normalizedEmail });
		if (existing && String(existing._id) !== String(user._id)) {
			return { error: { status: 409, message: 'Email already exists' } };
		}
	}
	return { email: normalizedEmail, changed: normalizedEmail !== user.email };
}

/**
 * Permanently deletes any accounts whose 30-day grace period has expired.
 */
export async function purgeExpiredAccounts(now = new Date()) {
	const isMocked = DeletedAccount.find !== mongoose.Model.find;
	if (mongoose.connection.readyState !== 1 && !isMocked) return 0;
	const expired = await DeletedAccount.find({ scheduledDeletionAt: { $lte: now } });
	let purged = 0;

	for (const entry of expired) {
		await Promise.all([
			Material.deleteMany({ user: entry.user }),
			Product.deleteMany({ user: entry.user }),
			StockLog.deleteMany({ user: entry.user }),
		]);
		await User.findByIdAndDelete(entry.user);
		await DeletedAccount.deleteOne({ _id: entry._id });
		purged++;
	}

	return purged;
}

/**
 * GET /api/profile
 */
export async function getProfile(req, res) {
	try {
		const user = await User.findById(req.userId).select('-password').lean();
		if (!user) return res.status(404).json({ message: 'User not found' });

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
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * PUT /api/profile  (also mounted at PUT /api/auth/profile)
 * Updates name and/or bakeryName (and email if verified with currentPassword).
 */
export async function updateProfile(req, res) {
	try {
		const { name, bakeryName, email, newEmail, currentPassword, oldPassword, password } = req.body || {};
		const user = await User.findById(req.userId);
		if (!user) return res.status(404).json({ message: 'User not found' });

		const updates = {};
		if (name !== undefined) updates.name = String(name).trim();
		if (bakeryName !== undefined) updates.bakeryName = String(bakeryName).trim();

		let emailChanged = false;
		const nextEmailInput = newEmail !== undefined ? newEmail : email;
		if (nextEmailInput !== undefined) {
			const emailCheck = await applyEmailChange(user, nextEmailInput);
			if (emailCheck.error) {
				return res.status(emailCheck.error.status).json({ message: emailCheck.error.message });
			}
			if (emailCheck.changed) {
				const pwdErr = await verifyCurrentPassword(user, currentPassword ?? oldPassword ?? password);
				if (pwdErr) return res.status(pwdErr.status).json({ message: pwdErr.message });
				updates.email = emailCheck.email;
				emailChanged = true;
			}
		}

		if (Object.keys(updates).length === 0) {
			return res.status(400).json({
				message: 'Provide name, bakeryName, or a new email to update (use PUT /api/profile/password to change password)',
			});
		}

		const updated = await User.findByIdAndUpdate(
			req.userId,
			{ $set: updates },
			{ new: true }
		);

		const responseUser = {
			_id: updated._id,
			name: updated.name,
			email: updated.email,
			bakeryName: updated.bakeryName || '',
		};

		if (emailChanged) {
			clearSession(req.userId);
			return res.status(200).json({
				message: 'Email updated. You have been logged out — please log in again.',
				requiresLogin: true,
				user: responseUser,
			});
		}

		const header = req.headers.authorization || '';
		const token = header.startsWith('Bearer ') ? header.slice(7) : null;
		setSession({
			userId: updated._id,
			email: updated.email,
			name: updated.name,
			bakeryName: updated.bakeryName || '',
			token,
		});

		res.status(200).json({
			message: 'Profile updated',
			requiresLogin: false,
			user: responseUser,
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * PUT /api/profile/email  (also mounted at PUT /api/auth/email)
 * Verifies current/old password, updates email, and logs the user out.
 */
export async function changeEmail(req, res) {
	try {
		const { email, newEmail, currentPassword, oldPassword, password } = req.body || {};
		const user = await User.findById(req.userId);
		if (!user) return res.status(404).json({ message: 'User not found' });

		const pwdErr = await verifyCurrentPassword(user, currentPassword ?? oldPassword ?? password);
		if (pwdErr) return res.status(pwdErr.status).json({ message: pwdErr.message });

		const emailCheck = await applyEmailChange(user, newEmail ?? email);
		if (emailCheck.error) {
			return res.status(emailCheck.error.status).json({ message: emailCheck.error.message });
		}

		const updated = await User.findByIdAndUpdate(
			req.userId,
			{ $set: { email: emailCheck.email } },
			{ new: true }
		);

		clearSession(req.userId);
		res.status(200).json({
			message: 'Email updated. You have been logged out — please log in again.',
			requiresLogin: true,
			user: {
				_id: updated._id,
				name: updated.name,
				email: updated.email,
				bakeryName: updated.bakeryName || '',
			},
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * PUT /api/profile/password  (also mounted at PUT /api/auth/password)
 * Verifies current/old password, updates password, and logs the user out.
 */
export async function changePassword(req, res) {
	try {
		const { currentPassword, oldPassword, newPassword } = req.body || {};
		const oldPwd = currentPassword ?? oldPassword;
		if (!oldPwd || !newPassword) {
			return res.status(400).json({ message: 'Current password and new password are required' });
		}

		const user = await User.findById(req.userId);
		if (!user) return res.status(404).json({ message: 'User not found' });

		const pwdErr = await verifyCurrentPassword(user, oldPwd);
		if (pwdErr) return res.status(pwdErr.status).json({ message: pwdErr.message });

		const hashedPassword = await bcrypt.hash(newPassword, 10);
		if (typeof user.save === 'function') {
			user.password = hashedPassword;
			await user.save();
		} else {
			await User.findByIdAndUpdate(req.userId, { $set: { password: hashedPassword } });
		}

		clearSession(req.userId);
		res.status(200).json({
			message: 'Password changed. You have been logged out — please log in again.',
			requiresLogin: true,
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}

/**
 * DELETE /api/profile
 * Schedules the account for permanent deletion after 30 days and logs the user out.
 */
export async function deleteAccount(req, res) {
	try {
		const user = await User.findById(req.userId);
		if (!user) return res.status(404).json({ message: 'User not found' });

		const scheduledDeletionAt = new Date(Date.now() + THIRTY_DAYS_MS);
		await DeletedAccount.findOneAndUpdate(
			{ user: req.userId },
			{ $set: { user: req.userId, email: user.email, scheduledDeletionAt } },
			{ upsert: true, new: true }
		);

		clearSession(req.userId);
		res.status(200).json({
			message: 'Your account will stay for 30 days and after 30 days it will be permanently deleted.',
			scheduledDeletionAt,
			requiresLogout: true,
		});
	} catch (error) {
		res.status(error.status || 500).json({ message: error.message || 'Server Error' });
	}
}
