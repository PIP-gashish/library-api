const { Op } = require('sequelize');
const { Book, Review, sequelize } = require('../models');
const { isOwnerOrAdmin } = require('../middleware/auth');
const { getPagination, buildMeta } = require('./pagination');

const like = () => (sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like);
const SORT_FIELDS = ['id', 'title', 'author', 'year', 'createdAt'];

function validateBook(body, partial) {
  const { title, author, genre, year } = body || {};
  if (!partial || title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) return 'title обязателен';
  }
  if (!partial || author !== undefined) {
    if (typeof author !== 'string' || !author.trim()) return 'author обязателен';
  }
  if (genre !== undefined && typeof genre !== 'string') return 'genre должен быть строкой';
  if (year !== undefined && year !== null && !Number.isInteger(year)) return 'year должен быть целым числом';
  return null;
}

exports.list = async (req, res, next) => {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const { genre, author, year, q } = req.query;
    const where = {};
    if (genre) where.genre = { [like()]: `%${genre}%` };
    if (author) where.author = { [like()]: `%${author}%` };
    if (q) where.title = { [like()]: `%${q}%` };
    if (year && Number.isInteger(Number(year))) where.year = Number(year);

    const sortBy = SORT_FIELDS.includes(req.query.sortBy) ? req.query.sortBy : 'id';
    const order = req.query.order === 'desc' ? 'DESC' : 'ASC';

    const { rows, count } = await Book.findAndCountAll({
      where,
      limit,
      offset,
      order: [[sortBy, order]],
    });
    res.json({ data: rows, meta: buildMeta(count, page, limit) });
  } catch (e) {
    next(e);
  }
};

exports.getOne = async (req, res, next) => {
  try {
    const book = await Book.findByPk(req.params.id, {
      include: [{ model: Review, as: 'reviews' }],
    });
    if (!book) return res.status(404).json({ error: 'Книга не найдена' });
    res.json(book);
  } catch (e) {
    next(e);
  }
};

exports.create = async (req, res, next) => {
  try {
    const err = validateBook(req.body, false);
    if (err) return res.status(400).json({ error: err });
    const { title, author, genre, year } = req.body;
    const book = await Book.create({ title, author, genre, year, ownerId: req.user.id });
    res.status(201).json(book);
  } catch (e) {
    next(e);
  }
};

exports.update = async (req, res, next) => {
  try {
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ error: 'Книга не найдена' });
    if (!isOwnerOrAdmin(req.user, book.ownerId)) {
      return res.status(403).json({ error: 'Можно изменять только свои книги' });
    }
    const err = validateBook(req.body, true);
    if (err) return res.status(400).json({ error: err });
    const { title, author, genre, year } = req.body;
    await book.update({ title, author, genre, year });
    res.json(book);
  } catch (e) {
    next(e);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ error: 'Книга не найдена' });
    if (!isOwnerOrAdmin(req.user, book.ownerId)) {
      return res.status(403).json({ error: 'Можно удалять только свои книги' });
    }
    await Review.destroy({ where: { bookId: book.id } });
    await book.destroy();
    res.status(204).send();
  } catch (e) {
    next(e);
  }
};
