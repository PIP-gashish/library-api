// OpenAPI 3.0 описание API (Swagger UI: /api/docs)
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ 'application/json': { schema } });
const res = (description, schema) =>
  schema ? { description, content: json(schema) } : { description };
const err = (description) => res(description, ref('Error'));
const secured = [{ bearerAuth: [] }];

const idParam = (description) => ({
  name: 'id',
  in: 'path',
  required: true,
  description,
  schema: { type: 'integer', minimum: 1, example: 1 },
});
const query = (name, description, schema) => ({ name, in: 'query', required: false, description, schema });
const pageParams = [
  query('page', 'Номер страницы (по умолчанию 1)', { type: 'integer', minimum: 1, default: 1 }),
  query('limit', 'Размер страницы (по умолчанию 10, максимум 100)', {
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 10,
  }),
];

const paged = (itemSchema) => ({
  type: 'object',
  properties: {
    data: { type: 'array', items: itemSchema },
    meta: ref('Pagination'),
  },
});

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Library API',
    version: '1.0.0',
    description:
      'API для учёта книг и отзывов. Роли: **user** (изменяет только свои данные) и **admin** (любые данные, список пользователей).',
  },
  servers: [{ url: '/', description: 'Текущий сервер' }],
  tags: [
    { name: 'Auth', description: 'Регистрация и аутентификация' },
    { name: 'Books', description: 'Книги' },
    { name: 'Reviews', description: 'Отзывы на книги' },
    { name: 'Users', description: 'Пользователи (только admin)' },
  ],
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Регистрация нового пользователя (роль user)',
        requestBody: { required: true, content: json(ref('Credentials')) },
        responses: {
          201: res('Пользователь создан', ref('User')),
          400: err('Некорректные данные'),
          409: err('Email уже занят'),
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Вход: выдаёт access и refresh токены',
        requestBody: { required: true, content: json(ref('Credentials')) },
        responses: {
          200: res('Успешный вход', ref('LoginResponse')),
          401: err('Неверный email или пароль'),
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Обновление пары токенов по refresh-токену',
        requestBody: { required: true, content: json(ref('RefreshRequest')) },
        responses: {
          200: res('Новая пара токенов', ref('Tokens')),
          400: err('refreshToken не передан'),
          401: err('Refresh токен недействителен'),
        },
      },
    },
    '/books': {
      get: {
        tags: ['Books'],
        summary: 'Список книг (фильтрация, сортировка, пагинация)',
        parameters: [
          query('genre', 'Фильтр по жанру (частичное совпадение)', { type: 'string', example: 'Fantasy' }),
          query('author', 'Фильтр по автору (частичное совпадение)', { type: 'string', example: 'Tolkien' }),
          query('q', 'Поиск по названию', { type: 'string' }),
          query('year', 'Фильтр по году издания', { type: 'integer', example: 1954 }),
          query('sortBy', 'Поле сортировки', {
            type: 'string',
            enum: ['id', 'title', 'author', 'year', 'createdAt'],
            default: 'id',
          }),
          query('order', 'Направление сортировки', { type: 'string', enum: ['asc', 'desc'], default: 'asc' }),
          ...pageParams,
        ],
        responses: { 200: res('Страница книг', paged(ref('Book'))) },
      },
      post: {
        tags: ['Books'],
        summary: 'Создать книгу (владелец — текущий пользователь)',
        security: secured,
        requestBody: { required: true, content: json(ref('BookInput')) },
        responses: {
          201: res('Книга создана', ref('Book')),
          400: err('Некорректные данные'),
          401: err('Нет или неверный токен'),
        },
      },
    },
    '/books/{id}': {
      get: {
        tags: ['Books'],
        summary: 'Получить книгу по id вместе с отзывами',
        parameters: [idParam('ID книги')],
        responses: {
          200: res('Книга', ref('BookWithReviews')),
          400: err('Некорректный id'),
          404: err('Книга не найдена'),
        },
      },
      put: {
        tags: ['Books'],
        summary: 'Обновить книгу (владелец или admin)',
        security: secured,
        parameters: [idParam('ID книги')],
        requestBody: { required: true, content: json(ref('BookInput')) },
        responses: {
          200: res('Книга обновлена', ref('Book')),
          400: err('Некорректные данные'),
          401: err('Нет или неверный токен'),
          403: err('Чужая книга'),
          404: err('Книга не найдена'),
        },
      },
      delete: {
        tags: ['Books'],
        summary: 'Удалить книгу вместе с отзывами (владелец или admin)',
        security: secured,
        parameters: [idParam('ID книги')],
        responses: {
          204: res('Удалено'),
          401: err('Нет или неверный токен'),
          403: err('Чужая книга'),
          404: err('Книга не найдена'),
        },
      },
    },
    '/books/{id}/reviews': {
      get: {
        tags: ['Reviews'],
        summary: 'Список отзывов книги (фильтр, пагинация)',
        parameters: [
          idParam('ID книги'),
          query('minRating', 'Минимальная оценка', { type: 'integer', minimum: 1, maximum: 5 }),
          ...pageParams,
        ],
        responses: {
          200: res('Страница отзывов', paged(ref('Review'))),
          404: err('Книга не найдена'),
        },
      },
      post: {
        tags: ['Reviews'],
        summary: 'Оставить отзыв на книгу',
        security: secured,
        parameters: [idParam('ID книги')],
        requestBody: { required: true, content: json(ref('ReviewInput')) },
        responses: {
          201: res('Отзыв создан', ref('Review')),
          400: err('Некорректные данные'),
          401: err('Нет или неверный токен'),
          404: err('Книга не найдена'),
        },
      },
    },
    '/reviews/{id}': {
      put: {
        tags: ['Reviews'],
        summary: 'Обновить отзыв (автор или admin)',
        security: secured,
        parameters: [idParam('ID отзыва')],
        requestBody: { required: true, content: json(ref('ReviewInput')) },
        responses: {
          200: res('Отзыв обновлён', ref('Review')),
          400: err('Некорректные данные'),
          401: err('Нет или неверный токен'),
          403: err('Чужой отзыв'),
          404: err('Отзыв не найден'),
        },
      },
      delete: {
        tags: ['Reviews'],
        summary: 'Удалить отзыв (автор или admin)',
        security: secured,
        parameters: [idParam('ID отзыва')],
        responses: {
          204: res('Удалено'),
          401: err('Нет или неверный токен'),
          403: err('Чужой отзыв'),
          404: err('Отзыв не найден'),
        },
      },
    },
    '/users': {
      get: {
        tags: ['Users'],
        summary: 'Список пользователей (только admin)',
        security: secured,
        parameters: pageParams,
        responses: {
          200: res('Страница пользователей', paged(ref('User'))),
          401: err('Нет или неверный токен'),
          403: err('Недостаточно прав (нужна роль admin)'),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: { error: { type: 'string', example: 'Описание ошибки' } },
      },
      Pagination: {
        type: 'object',
        properties: {
          total: { type: 'integer', example: 25 },
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          pages: { type: 'integer', example: 3 },
        },
      },
      Credentials: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'user@example.com' },
          password: { type: 'string', minLength: 6, example: 'secret123' },
        },
      },
      RefreshRequest: {
        type: 'object',
        required: ['refreshToken'],
        properties: { refreshToken: { type: 'string' } },
      },
      Tokens: {
        type: 'object',
        properties: { accessToken: { type: 'string' }, refreshToken: { type: 'string' } },
      },
      LoginResponse: {
        type: 'object',
        properties: {
          accessToken: { type: 'string' },
          refreshToken: { type: 'string' },
          user: ref('User'),
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          email: { type: 'string', example: 'user@example.com' },
          role: { type: 'string', enum: ['user', 'admin'], example: 'user' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      BookInput: {
        type: 'object',
        required: ['title', 'author'],
        properties: {
          title: { type: 'string', example: 'The Hobbit' },
          author: { type: 'string', example: 'J.R.R. Tolkien' },
          genre: { type: 'string', example: 'Fantasy' },
          year: { type: 'integer', example: 1937 },
        },
      },
      Book: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          title: { type: 'string', example: 'The Hobbit' },
          author: { type: 'string', example: 'J.R.R. Tolkien' },
          genre: { type: 'string', example: 'Fantasy' },
          year: { type: 'integer', example: 1937 },
          ownerId: { type: 'integer', example: 2 },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      BookWithReviews: {
        allOf: [
          ref('Book'),
          { type: 'object', properties: { reviews: { type: 'array', items: ref('Review') } } },
        ],
      },
      ReviewInput: {
        type: 'object',
        required: ['rating'],
        properties: {
          rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
          text: { type: 'string', example: 'Отличная книга' },
        },
      },
      Review: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          rating: { type: 'integer', example: 5 },
          text: { type: 'string', example: 'Отличная книга' },
          bookId: { type: 'integer', example: 1 },
          userId: { type: 'integer', example: 2 },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
};
