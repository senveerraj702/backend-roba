const Joi = require('joi');

const validate = (schema) => (req, res, next) => {
  const validSchema = Joi.object(schema);
  const object = Object.keys(schema).reduce((obj, key) => {
    if (Object.prototype.hasOwnProperty.call(req, key)) {
      obj[key] = req[key];
    }
    return obj;
  }, {});

  const { value, error } = validSchema.validate(object, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    const errorMessage = error.details.map((details) => details.message).join(', ');
    const err = new Error(errorMessage);
    err.statusCode = 400;
    return next(err);
  }

  Object.assign(req, value);
  return next();
};

module.exports = validate;
