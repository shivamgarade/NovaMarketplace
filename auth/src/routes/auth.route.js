const express = require("express");
const authController = require("../controllers/auth.controller");
const validators = require("../middlewares/validator.middleware");
const { authMiddleware } = require("../middlewares/auth.middleware");

const router = express.Router();

router.post(
  "/register",
  validators.registerUserValidations,
  authController.registerUser
);

router.post(
  "/login",
  validators.loginUserValidations,
  authController.loginUser
);

router.get("/me", authMiddleware, authController.getCurrentUser);

router.post("/logout", authController.logoutUser);

router.get(
  "/users/me/addresses",
  authMiddleware,
  authController.getUserAddresses
);

router.post(
  "/users/me/addresses",
  authMiddleware,
  validators.addUserAddressValidations,
  authController.addUserAddress
);

router.delete(
  "/users/me/addresses/:addressId",
  authMiddleware,
  authController.deleteUserAddress
);

module.exports = router;
