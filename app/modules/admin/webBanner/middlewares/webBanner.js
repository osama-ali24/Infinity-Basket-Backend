/**
 * Created by Mushahid on 08/01/2018.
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

let validatedAddWebBanner = (req, res, next) => {
    req.assert('type', 11202).notEmpty();
    req.assert('type', 11203).isNumber();
    req.assert('startDate', 11206).notEmpty();
    req.assert('startDate', 11207).isNumber();
    req.assert('endDate', 11208).notEmpty();
    req.assert('endDate', 11209).isNumber();
    req.assert('url', 11210).notEmpty();

    validationResponse('*************** Add Web Banner Validation *************** ', req, next);
};

let validateWebBannerId = (req, res, next) => {
    req.assert('_id', 11220).notEmpty();
    validationResponse('*************** Edit Web Banner Validation *************** ', req, next);
};


module.exports = {
    validatedAddWebBanner,
    validateWebBannerId
};
