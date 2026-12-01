const jwt = require('jsonwebtoken');

const ACCESS_SECRET = () => process.env.ACCESS_SECRET || 'dev_access_secret';

// 401 — не авторизован (нет/плохой токен)
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [type, token] = header.split(' ');
  if (type !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Требуется авторизация (Bearer токен)' });
  }
  try {
    const payload = jwt.verify(token, ACCESS_SECRET());
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Токен недействителен или истёк' });
  }
}

// 403 — авторизован, но роль не подходит
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Недостаточно прав' });
    }
    next();
  };
}

// Проверка владельца: владелец ресурса или admin
function isOwnerOrAdmin(user, ownerId) {
  return user.role === 'admin' || user.id === ownerId;
}

function parseId(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Некорректный id' });
  }
  req.params.id = id;
  next();
}

module.exports = { authenticate, authorize, isOwnerOrAdmin, parseId };
