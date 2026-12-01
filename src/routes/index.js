const router = require('express').Router();
const { authenticate, authorize, parseId } = require('../middleware/auth');
const auth = require('../controllers/authController');
const books = require('../controllers/bookController');
const reviews = require('../controllers/reviewController');
const users = require('../controllers/userController');

// Auth
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.post('/auth/refresh', auth.refresh);

// Books (чтение — публично, изменение — только с токеном)
router.get('/books', books.list);
router.get('/books/:id', parseId, books.getOne);
router.post('/books', authenticate, books.create);
router.put('/books/:id', authenticate, parseId, books.update);
router.delete('/books/:id', authenticate, parseId, books.remove);

// Reviews
router.get('/books/:id/reviews', parseId, reviews.listForBook);
router.post('/books/:id/reviews', authenticate, parseId, reviews.create);
router.put('/reviews/:id', authenticate, parseId, reviews.update);
router.delete('/reviews/:id', authenticate, parseId, reviews.remove);

// Users — только admin
router.get('/users', authenticate, authorize('admin'), users.list);

module.exports = router;
