// Pretends everybody is logged in as user "u1". No token needed.
export function requireAuth(req, res, next) {
  req.userId = 'u1';
  next();
}
