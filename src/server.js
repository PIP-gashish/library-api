require('dotenv').config();
const app = require('./app');
const { sequelize, User } = require('./models');

const PORT = process.env.PORT || 3000;

async function start() {
  await sequelize.sync();

  // создаём администратора при первом запуске
  const email = process.env.ADMIN_EMAIL || 'admin@example.com';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const exists = await User.findOne({ where: { email } });
  if (!exists) {
    await User.create({ email, password, role: 'admin' });
    console.log(`Создан администратор: ${email}`);
  }

  app.listen(PORT, () => console.log(`Server: http://localhost:${PORT}  Docs: /api/docs`));
}

start().catch((e) => {
  console.error('Ошибка запуска:', e);
  process.exit(1);
});
