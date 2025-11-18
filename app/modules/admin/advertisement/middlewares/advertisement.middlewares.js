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

let validatedAddAdvertisement = (req, res, next) => {
    req.assert('type', 11202).notEmpty();
    req.assert('type', 11203).isNumber();
    req.assert('name', 11204).notEmpty();
    req.assert('redirectUrl', 11205).notEmpty();
    req.assert('startDate', 11206).notEmpty();
    req.assert('startDate', 11207).isNumber();
    req.assert('endDate', 11208).notEmpty();
    req.assert('endDate', 11209).isNumber();
    req.assert('imageUrl', 11210).notEmpty();
    req.assert('duration', 11211).notEmpty();
    req.assert('duration', 11212).notEmpty();
    req.assert('cityIds', 11213).isArray();
    req.assert('cityIds', 11213).arrayIsNotEmpty();
    req.assert('cityIds', 11214).arrayElemNotDuplicated();

    // if (req.body.type === 2) {
    //     req.assert('fullScreenAddoptions', 11217).isArray();
    //     req.assert('fullScreenAddoptions', 11217).arrayIsNotEmpty();
    //     req.assert('fullScreenAddoptions', 11218).arrayElemNotDuplicated();
    //     req.assert('fullScreenAddoptions', 11218).isNumArray();
    // } 

    if (req.body.type === 3) {
        req.assert('screensForBannerAdd', 11215).isArray();
        req.assert('screensForBannerAdd', 11215).arrayIsNotEmpty();
        req.assert('screensForBannerAdd', 11216).arrayElemNotDuplicated();
        req.assert('screensForBannerAdd', 11216).isNumArray();
    }

    validationResponse('*************** Add Advertisment Validation *************** ', req, next);
};

let validateAdvertisemsntId = (req, res, next) => {
    req.assert('_id', 11220).notEmpty();
    validationResponse('*************** Edit Advertisment Validation *************** ', req, next);
};


module.exports = {
    validatedAddAdvertisement,
    validateAdvertisemsntId
};