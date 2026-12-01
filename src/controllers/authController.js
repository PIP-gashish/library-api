const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const ACCESS_SECRET = () => process.env.ACCESS_SECRET || 'dev_access_secret';
const REFRESH_SECRET = () => process.env.REFRESH_SECRET || 'dev_refresh_secret';

const signAccess = (user) =>
  jwt.sign({ id: user.id, role: user.role }, ACCESS_SECRET(), { expiresIn: '15m' });
const signRefresh = (user) => jwt.sign({ id: user.id }, REFRESH_SECRET(), { expiresIn: '7d' });

exports.register = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: 'Некорректный email' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Пароль минимум 6 символов' });
    }
    const exists = await User.findOne({ where: { email } });
    if (exists) return res.status(409).json({ error: 'Email уже занят' });

    // роль всегда "user": админом через регистрацию стать нельзя
    const user = await User.create({ email, password, role: 'user' });
    res.status(201).json(user);
  } catch (e) {
    next(e);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const user = email ? await User.findOne({ where: { email } }) : null;
    const ok = user && typeof password === 'string' && (await bcrypt.compare(password, user.password));
    if (!ok) return res.status(401).json({ error: 'Неверный email или пароль' });

    res.json({ accessToken: signAccess(user), refreshToken: signRefresh(user), user });
  } catch (e) {
    next(e);
  }
};

exports.refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken обязателен' });
    let payload;
    try {
      payload = jwt.verify(refreshToken, REFRESH_SECRET());
    } catch (e) {
      return res.status(401).json({ error: 'Refresh токен недействителен' });
    }
    const user = await User.findByPk(payload.id);
    if (!user) return res.status(401).json({ error: 'Пользователь не найден' });
    res.json({ accessToken: signAccess(user), refreshToken: signRefresh(user) });
  } catch (e) {
    next(e);
  }
};
