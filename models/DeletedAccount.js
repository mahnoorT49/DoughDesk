import mongoose from 'mongoose';

const deletedAccountSchema = new mongoose.Schema(
	{
		user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
		email: { type: String, required: true },
		scheduledDeletionAt: { type: Date, required: true },
	},
	{ timestamps: true }
);

const DeletedAccount = mongoose.model('DeletedAccount', deletedAccountSchema);
export default DeletedAccount;
