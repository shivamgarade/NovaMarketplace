const { body, validationResult } = require("express-validator");

const respondWithValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

const registerUserValidations = [
  body("username")
    .isString()
    .withMessage("Username must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Username is required")
    .isLength({ min: 3 })
    .withMessage("Username must be at least 3 characters long"),
  body("email")
    .isString()
    .withMessage("Email must be a string")
    .bail()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Invalid email address"),
  body("password")
    .isString()
    .withMessage("Password must be a string")
    .bail()
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long"),
  body("fullName.firstName")
    .isString()
    .withMessage("First name must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("First name is required"),
  body("fullName.lastName")
    .isString()
    .withMessage("Last name must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Last name is required"),
  body("role")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Role must be a string")
    .bail()
    .trim()
    .isIn(["user", "seller"])
    .withMessage("Role must be either user or seller"),
  respondWithValidationErrors,
];

const loginUserValidations = [
  body("email")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Email must be a string")
    .bail()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Invalid email address"),
  body("username")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Username must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Username cannot be empty"),
  body().custom((_, { req }) => {
    const email = req.body?.email;
    const username = req.body?.username;
    if (!email && !username) {
      throw new Error("Either email or username is required");
    }
    return true;
  }),
  body("password")
    .isString()
    .withMessage("Password must be a string")
    .bail()
    .notEmpty()
    .withMessage("Password is required"),
  respondWithValidationErrors,
];

const addUserAddressValidations = [
  body("street")
    .isString()
    .withMessage("Street must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Street is required"),
  body("city")
    .isString()
    .withMessage("City must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("City is required"),
  body("state")
    .isString()
    .withMessage("State must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("State is required"),
  body("zip")
    .isString()
    .withMessage("Zip must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Zip is required"),
  body("country")
    .isString()
    .withMessage("Country must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Country is required"),
  body("isDefault")
    .optional()
    .isBoolean()
    .withMessage("isDefault must be a boolean"),
  respondWithValidationErrors,
];

module.exports = {
  registerUserValidations,
  loginUserValidations,
  addUserAddressValidations,
};
