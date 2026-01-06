/**
 * Created by Majid on 5/8/2018.
 */
const winston = require('winston');

let validationResponse = (message, req, next) => {
    return req.getValidationResult().then((result) => {
        if (!result.isEmpty()) {
            let errors = result.array().map((error) => {
                return error.message;
            });
            winston.error(message + errors.join(' && '));
            return next({ msgCode: errors[0] });
        } else {
            return next();
        }
    });
};

let loginValidate = (req, res, next) => {
console.log("loginvaildate")
    req.assert('email', 2000).notEmpty();
    req.assert('password', 2001).notEmpty();

    validationResponse('*************** Admin Login Validate *************** ', req, next);
};

module.exports = {
    loginValidate
};