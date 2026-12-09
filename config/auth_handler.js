import jsonwebtoken from 'jsonwebtoken';

export default function reqAuth(req, res, next) {
	let header = req.headers.authorization || '';
	let token = header.startsWith('Bearer ') ? header.slice(7) : null;
	if (!token) return res.status(401).json({ message: 'Please log in' });
	try {
		const payload = jsonwebtoken.verify(token, process.env.JWT_SECRET);
		req.userId = payload.id;
		req.userEmail = payload.email || null;
		next();
	}
	catch (err) {
		res.status(401).json({ message: 'Session expired, please log in again' });
	}
}
