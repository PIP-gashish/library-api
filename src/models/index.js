const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const sequelize = require('../config/db');

const User = sequelize.define('User', {
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
  role: { type: DataTypes.ENUM('user', 'admin'), allowNull: false, defaultValue: 'user' },
});

User.beforeCreate(async (user) => {
  user.password = await bcrypt.hash(user.password, 10);
});

User.prototype.toJSON = function () {
  const values = { ...this.get() };
  delete values.password;
  return values;
};

const Book = sequelize.define('Book', {
  title: { type: DataTypes.STRING, allowNull: false },
  author: { type: DataTypes.STRING, allowNull: false },
  genre: { type: DataTypes.STRING },
  year: { type: DataTypes.INTEGER },
});

const Review = sequelize.define('Review', {
  text: { type: DataTypes.TEXT },
  rating: { type: DataTypes.INTEGER, allowNull: false },
});

// Связи: User 1:N Book, User 1:N Review, Book 1:N Review
User.hasMany(Book, { foreignKey: 'ownerId', as: 'books' });
Book.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

Book.hasMany(Review, { foreignKey: 'bookId', as: 'reviews' });
Review.belongsTo(Book, { foreignKey: 'bookId', as: 'book' });

User.hasMany(Review, { foreignKey: 'userId', as: 'reviews' });
Review.belongsTo(User, { foreignKey: 'userId', as: 'author' });

module.exports = { sequelize, User, Book, Review };
