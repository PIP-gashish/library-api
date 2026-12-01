const { User } = require('../models');
const { getPagination, buildMeta } = require('./pagination');

exports.list = async (req, res, next) => {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const { rows, count } = await User.findAndCountAll({ limit, offset, order: [['id', 'ASC']] });
    res.json({ data: rows, meta: buildMeta(count, page, limit) });
  } catch (e) {
    next(e);
  }
};
