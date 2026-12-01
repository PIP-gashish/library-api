# Library API

Backend-проект «Учёт книг»: пользователи ведут каталог книг и оставляют отзывы.
Стек: Node.js, Express, Sequelize, PostgreSQL, JWT (access + refresh), Jest + Supertest, Swagger, Docker Compose.

## Модели и связи
- **User** (id, email, password-хэш, role: `user` | `admin`)
- **Book** (id, title, author, genre, year, ownerId → User)
- **Review** (id, rating 1–5, text, bookId → Book, userId → User)

`User 1:N Book`, `User 1:N Review`, `Book 1:N Review`.

## Права доступа
| Действие | Аноним | user | admin |
|---|---|---|---|
| Читать книги и отзывы | да | да | да |
| Создавать книги и отзывы | нет (401) | да | да |
| Изменять/удалять книги и отзывы | нет | только свои (иначе 403) | любые |
| `GET /users` | нет | 403 | да |

Регистрация всегда создаёт роль `user`. Администратор создаётся при старте из `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## Запуск через Docker Compose
```bash
docker compose up --build
```
API: http://localhost:3000, Swagger: http://localhost:3000/api/docs
Админ по умолчанию: `admin@example.com` / `admin123`.

## Локальный запуск
```bash
npm install
cp .env.example .env      # без DATABASE_URL будет использоваться SQLite
npm start
```

## Тесты
```bash
npm test
```
Тесты используют SQLite в памяти, отдельная БД не нужна.

## Эндпоинты
| Метод | Путь | Описание | Доступ |
|---|---|---|---|
| POST | /auth/register | Регистрация | все |
| POST | /auth/login | Вход, access + refresh токены | все |
| POST | /auth/refresh | Обновление токенов | все |
| GET | /books | Список: `genre`, `author`, `q`, `year`, `sortBy`, `order`, `page`, `limit` | все |
| GET | /books/:id | Книга с отзывами | все |
| POST | /books | Создать книгу | авторизованные |
| PUT | /books/:id | Обновить | владелец / admin |
| DELETE | /books/:id | Удалить | владелец / admin |
| GET | /books/:id/reviews | Отзывы книги: `minRating`, `page`, `limit` | все |
| POST | /books/:id/reviews | Оставить отзыв | авторизованные |
| PUT | /reviews/:id | Обновить отзыв | автор / admin |
| DELETE | /reviews/:id | Удалить отзыв | автор / admin |
| GET | /users | Список пользователей | admin |
| GET | /api/docs | Swagger UI | все |

## Деплой на Render
1. Залить проект на GitHub.
2. Render → New → PostgreSQL (бесплатный). Скопировать *Internal Database URL*.
3. Render → New → Web Service → выбрать репозиторий, Runtime: Node, Build: `npm install`, Start: `npm start`.
4. Переменные окружения: `DATABASE_URL`, `ACCESS_SECRET`, `REFRESH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
5. Открыть `https://<имя>.onrender.com/api/docs`.
