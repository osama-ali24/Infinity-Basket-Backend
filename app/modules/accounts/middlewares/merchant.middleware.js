/**
 * Created by Majid on 5/9/2018.
 */

const winston = require('winston'),
    _ = require('lodash');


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

let signUpValidate = (req, res, next) => {

    req.assert('name', 10001).notEmpty();
    // req.assert('merchantTypeId', 10002).notEmpty();
    // req.assert('cityId', 10003).notEmpty();
    req.assert('phoneNumber', 10004).notEmpty();
    req.assert('email', 10005).notEmpty();
    req.assert('password', 10006).notEmpty();
    req.assert('password', 20009).isPasswordValid();
    req.assert('image', 10011).notEmpty();
    req.assert('logoImage', 10011).notEmpty();

    validationResponse('*************** SingUp Validate *************** ', req, next);
};

let resetPasswordValidate = (req, res, next) => {

    req.assert('token', 10019).notEmpty();
    req.assert('password', 10020).notEmpty();
    req.assert('password', 20009).isPasswordValid();

    validationResponse('*************** Reset Password Validate *************** ', req, next);
};

let changePasswordValidate = (req, res, next) => {

    req.assert('currentPassword', 10025).notEmpty();
    req.assert('currentPassword', 20009).isPasswordValid();
    req.assert('newPassword', 10026).notEmpty();
    req.assert('newPassword', 20009).isPasswordValid();


    validationResponse('*************** Change Password Validate *************** ', req, next);
};



module.exports = {
    signUpValidate,
    resetPasswordValidate,
    changePasswordValidate
};