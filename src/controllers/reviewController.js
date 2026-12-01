const { Op } = require('sequelize');
const { Book, Review } = require('../models');
const { isOwnerOrAdmin } = require('../middleware/auth');
const { getPagination, buildMeta } = require('./pagination');

function validateReview(body, partial) {
  const { rating, text } = body || {};
  if (!partial || rating !== undefined) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return 'rating — целое число от 1 до 5';
  }
  if (text !== undefined && typeof text !== 'string') return 'text должен быть строкой';
  return null;
}

exports.listForBook = async (req, res, next) => {
  try {
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ error: 'Книга не найдена' });

    const { page, limit, offset } = getPagination(req.query);
    const where = { bookId: book.id };
    const minRating = parseInt(req.query.minRating, 10);
    if (Number.isInteger(minRating)) where.rating = { [Op.gte]: minRating };

    const { rows, count } = await Review.findAndCountAll({
      where,
      limit,
      offset,
      order: [['id', 'ASC']],
    });
    res.json({ data: rows, meta: buildMeta(count, page, limit) });
  } catch (e) {
    next(e);
  }
};

exports.create = async (req, res, next) => {
  try {
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ error: 'Книга не найдена' });
    const err = validateReview(req.body, false);
    if (err) return res.status(400).json({ error: err });
    const review = await Review.create({
      text: req.body.text,
      rating: req.body.rating,
      bookId: book.id,
      userId: req.user.id,
    });
    res.status(201).json(review);
  } catch (e) {
    next(e);
  }
};

exports.update = async (req, res, next) => {
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review) return res.status(404).json({ error: 'Отзыв не найден' });
    if (!isOwnerOrAdmin(req.user, review.userId)) {
      return res.status(403).json({ error: 'Можно изменять только свои отзывы' });
    }
    const err = validateReview(req.body, true);
    if (err) return res.status(400).json({ error: err });
    await review.update({ text: req.body.text, rating: req.body.rating });
    res.json(review);
  } catch (e) {
    next(e);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const review = await Review.findByPk(req.params.id);
    if (!review) return res.status(404).json({ error: 'Отзыв не найден' });
    if (!isOwnerOrAdmin(req.user, review.userId)) {
      return res.status(403).json({ error: 'Можно удалять только свои отзывы' });
    }
    await review.destroy();
    res.status(204).send();
  } catch (e) {
    next(e);
  }
};
