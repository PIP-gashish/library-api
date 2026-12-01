const request = require('supertest');
const app = require('../src/app');
const { sequelize, User } = require('../src/models');

const userA = { email: 'a@example.com', password: 'secret123' };
const userB = { email: 'b@example.com', password: 'secret123' };
const adminCreds = { email: 'admin@example.com', password: 'admin123' };

let tokenA, tokenB, tokenAdmin, refreshA;
let bookId;

const auth = (t) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  await sequelize.sync({ force: true });
  await User.create({ ...adminCreds, role: 'admin' });
});

afterAll(async () => {
  await sequelize.close();
});

describe('Регистрация и логин', () => {
  test('регистрация: 201 и пароль не возвращается', async () => {
    const r = await request(app).post('/auth/register').send(userA);
    expect(r.status).toBe(201);
    expect(r.body.email).toBe(userA.email);
    expect(r.body.role).toBe('user');
    expect(r.body.password).toBeUndefined();
    await request(app).post('/auth/register').send(userB);
  });

  test('регистрация с занятым email: 409', async () => {
    const r = await request(app).post('/auth/register').send(userA);
    expect(r.status).toBe(409);
  });

  test('регистрация с коротким паролем: 400', async () => {
    const r = await request(app).post('/auth/register').send({ email: 'c@example.com', password: '1' });
    expect(r.status).toBe(400);
  });

  test('логин: выдаёт access и refresh токены', async () => {
    const r = await request(app).post('/auth/login').send(userA);
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeDefined();
    expect(r.body.refreshToken).toBeDefined();
    tokenA = r.body.accessToken;
    refreshA = r.body.refreshToken;
    tokenB = (await request(app).post('/auth/login').send(userB)).body.accessToken;
    tokenAdmin = (await request(app).post('/auth/login').send(adminCreds)).body.accessToken;
  });

  test('логин с неверным паролем: 401', async () => {
    const r = await request(app).post('/auth/login').send({ email: userA.email, password: 'wrong' });
    expect(r.status).toBe(401);
  });

  test('refresh: новый access токен', async () => {
    const r = await request(app).post('/auth/refresh').send({ refreshToken: refreshA });
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeDefined();
    const bad = await request(app).post('/auth/refresh').send({ refreshToken: 'bad.token' });
    expect(bad.status).toBe(401);
  });
});

describe('Книги: CRUD, права, владелец', () => {
  test('создание без токена: 401', async () => {
    const r = await request(app).post('/books').send({ title: 'X', author: 'Y' });
    expect(r.status).toBe(401);
  });

  test('создание с токеном: 201, владелец — автор запроса', async () => {
    const r = await request(app)
      .post('/books')
      .set(auth(tokenA))
      .send({ title: 'The Hobbit', author: 'Tolkien', genre: 'Fantasy', year: 1937 });
    expect(r.status).toBe(201);
    expect(r.body.title).toBe('The Hobbit');
    expect(r.body.ownerId).toBeDefined();
    bookId = r.body.id;
  });

  test('создание с невалидными данными: 400', async () => {
    const r = await request(app).post('/books').set(auth(tokenA)).send({ title: '' });
    expect(r.status).toBe(400);
  });

  test('получение по id: 200, а несуществующей — 404', async () => {
    const ok = await request(app).get(`/books/${bookId}`);
    expect(ok.status).toBe(200);
    expect(ok.body.reviews).toEqual([]);
    const nf = await request(app).get('/books/9999');
    expect(nf.status).toBe(404);
  });

  test('список: фильтрация и пагинация', async () => {
    await request(app).post('/books').set(auth(tokenA)).send({ title: 'Silmarillion', author: 'Tolkien', genre: 'Fantasy' });
    await request(app).post('/books').set(auth(tokenB)).send({ title: 'Dune', author: 'Herbert', genre: 'Sci-Fi' });

    const all = await request(app).get('/books?page=1&limit=2');
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.meta).toMatchObject({ total: 3, page: 1, limit: 2, pages: 2 });

    const fantasy = await request(app).get('/books?genre=Fantasy');
    expect(fantasy.body.meta.total).toBe(2);

    const page2 = await request(app).get('/books?page=2&limit=2');
    expect(page2.body.data).toHaveLength(1);
  });

  test('обновление своей книги: 200', async () => {
    const r = await request(app).put(`/books/${bookId}`).set(auth(tokenA)).send({ year: 1938 });
    expect(r.status).toBe(200);
    expect(r.body.year).toBe(1938);
  });

  test('обновление чужой книги: 403', async () => {
    const r = await request(app).put(`/books/${bookId}`).set(auth(tokenB)).send({ title: 'Hacked' });
    expect(r.status).toBe(403);
  });

  test('удаление чужой книги обычным пользователем: 403', async () => {
    const r = await request(app).delete(`/books/${bookId}`).set(auth(tokenB));
    expect(r.status).toBe(403);
  });

  test('admin может удалить чужую книгу: 204', async () => {
    const created = await request(app).post('/books').set(auth(tokenA)).send({ title: 'Temp', author: 'Me' });
    const r = await request(app).delete(`/books/${created.body.id}`).set(auth(tokenAdmin));
    expect(r.status).toBe(204);
    const check = await request(app).get(`/books/${created.body.id}`);
    expect(check.status).toBe(404);
  });
});

describe('Отзывы и роли', () => {
  let reviewId;

  test('создание отзыва: 201; невалидная оценка: 400', async () => {
    const bad = await request(app).post(`/books/${bookId}/reviews`).set(auth(tokenB)).send({ rating: 10 });
    expect(bad.status).toBe(400);
    const r = await request(app).post(`/books/${bookId}/reviews`).set(auth(tokenB)).send({ rating: 5, text: 'Great' });
    expect(r.status).toBe(201);
    reviewId = r.body.id;
  });

  test('список отзывов с пагинацией', async () => {
    const r = await request(app).get(`/books/${bookId}/reviews?page=1&limit=5`);
    expect(r.status).toBe(200);
    expect(r.body.meta.total).toBe(1);
  });

  test('изменение чужого отзыва: 403, своего: 200', async () => {
    const forbidden = await request(app).put(`/reviews/${reviewId}`).set(auth(tokenA)).send({ rating: 1 });
    expect(forbidden.status).toBe(403);
    const ok = await request(app).put(`/reviews/${reviewId}`).set(auth(tokenB)).send({ rating: 4 });
    expect(ok.status).toBe(200);
    expect(ok.body.rating).toBe(4);
  });

  test('удаление своего отзыва: 204', async () => {
    const r = await request(app).delete(`/reviews/${reviewId}`).set(auth(tokenB));
    expect(r.status).toBe(204);
  });

  test('GET /users: user — 403, admin — 200', async () => {
    const denied = await request(app).get('/users').set(auth(tokenA));
    expect(denied.status).toBe(403);
    const ok = await request(app).get('/users').set(auth(tokenAdmin));
    expect(ok.status).toBe(200);
    expect(ok.body.data.length).toBeGreaterThanOrEqual(3);
  });
});

describe('Документация', () => {
  test('Swagger spec и UI доступны', async () => {
    const spec = await request(app).get('/api/docs.json');
    expect(spec.status).toBe(200);
    expect(spec.body.components.schemas.Book).toBeDefined();
    const ui = await request(app).get('/api/docs/');
    expect(ui.status).toBe(200);
  });
});
