'use strict'

const { body } = require('express-validator')

const PHONE_PATTERN = /^\+?[0-9\s\-()]{7,20}$/
const NAME_PATTERN = /^[\p{L}][\p{L}' -]*$/u

const email = (optional = false) => {
  const chain = body('email')
  if (optional) chain.optional()
  return chain
    .isString().withMessage('Email має бути рядком').bail()
    .trim().toLowerCase()
    .isEmail().withMessage('Некоректний email').bail()
    .isLength({ max: 254 }).withMessage('Email задовгий')
}

const password = (field = 'password') => body(field)
  .isString().withMessage('Пароль має бути рядком').bail()
  .isLength({ min: 8, max: 128 }).withMessage('Пароль має містити від 8 до 128 символів').bail()
  .matches(/[A-Za-zА-Яа-яІіЇїЄєҐґ]/).withMessage('Пароль має містити хоча б одну літеру').bail()
  .matches(/\d/).withMessage('Пароль має містити хоча б одну цифру')

const personName = (field, label, optional = false) => {
  const chain = body(field)
  if (optional) chain.optional()
  return chain
    .isString().withMessage(`${label} має бути рядком`).bail()
    .trim()
    .isLength({ min: 1, max: 64 }).withMessage(`${label}: від 1 до 64 символів`).bail()
    .matches(NAME_PATTERN).withMessage(`${label} може містити лише літери, апостроф, дефіс і пробіл`)
}

const phone = () => body('phone')
  .optional({ values: 'null' })
  .isString().withMessage('Телефон має бути рядком').bail()
  .trim()
  .custom(value => value === '' || PHONE_PATTERN.test(value)).withMessage('Некоректний номер телефону')

const address = () => [
  body('address').optional().isObject().withMessage('Адреса має бути об\'єктом'),
  body('address.city').optional().isString().trim().isLength({ max: 100 }).withMessage('Місто: до 100 символів'),
  body('address.street').optional().isString().trim().isLength({ max: 200 }).withMessage('Вулиця: до 200 символів'),
  body('address.postalCode').optional().isString().trim()
    .custom(value => value === '' || /^\d{5}$/.test(value)).withMessage('Поштовий індекс має складатися з 5 цифр')
]

module.exports = {
  register: [
    email(),
    password(),
    personName('firstName', 'Ім\'я'),
    personName('lastName', 'Прізвище'),
    phone(),
    ...address()
  ],
  login: [
    body('email').isString().withMessage('Вкажіть email').bail().trim().toLowerCase().notEmpty().withMessage('Вкажіть email'),
    body('password').isString().withMessage('Вкажіть пароль').bail().notEmpty().withMessage('Вкажіть пароль')
  ],
  refreshToken: [
    body('refreshToken').isString().withMessage('Вкажіть refreshToken').bail().notEmpty().withMessage('Вкажіть refreshToken')
  ],
  updateProfile: [
    email(true),
    personName('firstName', 'Ім\'я', true),
    personName('lastName', 'Прізвище', true),
    phone(),
    ...address()
  ],
  changePassword: [
    body('currentPassword').isString().withMessage('Вкажіть поточний пароль').bail().notEmpty().withMessage('Вкажіть поточний пароль'),
    password('newPassword')
  ]
}
