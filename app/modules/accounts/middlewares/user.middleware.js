/*
 Programmer: Muhammad Waqar
 Date: May 10, 2018.
 These middleware functions will be used for account related validations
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

let validateAddressParams = (req, res, next) => {
    req.assert('lat', 30000).notEmpty();
    req.assert('long', 30001).notEmpty();
    req.assert('description', 30002).notEmpty();
    req.assert('city', 20013).notEmpty();
    req.assert('country', 30052).notEmpty();

    validationResponse('*************** Add Address ***************', req, next);
};

let validateAddressIdParam = (req, res, next) => {
    req.assert('addressId', 30007).isValidObjectId();

    validationResponse('*************** Edit Address ***************', req, next);
};

let facebookLogInValidate = (req, res, next) => {
    req.assert('access_token', 30010).notEmpty();
    req.assert('userType', 20010).notEmpty();
    req.assert('userType', 20011).isUserTypeValid();
    req.assert('deviceType', 20018).isValidDeviceType();
    req.assert('deviceToken', 20019).notEmpty();

    if (req.body.userType !== 'user') {
        return next({ msgCode: 30012 });
    }

    validationResponse('*************** Facebook Login ***************', req, next);
};

let validateUpdateEmailPasswordParams = (req, res, next) => {
    req.assert('userType', 20010).notEmpty();
    req.assert('userType', 20011).isUserTypeValid();
    req.assert('newPassword', 20008).notEmpty();
    req.assert('newPassword', 20009).isPasswordValid();
    req.assert('facebookId', 5121).notEmpty();

    if (req.body.email && req.body.email !== '') {
        req.assert('email', 20007).isEmail();
    }

    validationResponse('*************** Update Email And Password ***************', req, next);
};

let validateMerchantTypesParams = (req, res, next) => {
    req.assert('lat', 30000).notEmpty();
    req.assert('long', 30001).notEmpty();
    // req.assert('city', 20013).notEmpty();

    validationResponse('*************** Merchant Types List ***************', req, next);
};

let validateMerchantListParams = (req, res, next) => {
    req.assert('lat', 30000).notEmpty();
    req.assert('long', 30001).notEmpty();
    // req.assert('merchantTypeId', 30020).isValidObjectId();

    validationResponse('*************** Merchant List ***************', req, next);
};


let validateCategoryProductsParams = (req, res, next) => {
    req.assert('merchantId', 30022).isValidObjectId();

    if (req.body.categoryId && req.body.categoryId !== '') {
        req.assert('categoryId', 30025).isValidObjectId();
    }

    validationResponse('*************** Category Products List ***************', req, next);
};


let validateChangePwdParams = (req, res, next) => {

    req.assert('currentPassword', 30033).notEmpty();
    req.assert('newPassword', 30032).notEmpty();
    if (_.trim(req.body.newPassword) !== _.trim(req.body.confirmNewPassword)) {
        return next({ msgCode: 30031 });
    }
    req.assert('confirmNewPassword', 30034).notEmpty();

    if (req.body.newPassword) {
        req.assert('newPassword', 30030)
            .isPasswordValid();
    }

    validationResponse('*************** Change Password ***************', req, next);
};

let validatePromoCode = (req, res, next) => {
    if (req.body.hasOwnProperty('promoCodeId')) {
        req.assert('promoCodeId', 30044).notEmpty();
        validationResponse('Promo Code Id Validation: ', req, next);
    } else if (req.body.hasOwnProperty('promoCode')) {
        req.assert('promoCode', 30044).notEmpty();
        validationResponse('Promo Code Validation: ', req, next);
    } else {
        return next({ msgCode: 30044 });
    }

};

let validateDefaultAddressParams = (req, res, next) => {
    req.assert('addressId', 30053).notEmpty();
    req.assert('addressId', 30007).isValidObjectId();

    validationResponse('*************** Default Address ***************', req, next);
};

let appleLoginValidate = async(req, res, next) => {
    req.assert('appleId', 30055).notEmpty();
    req.assert('deviceType', 20018).isValidDeviceType();
    req.assert('deviceToken', 20019).notEmpty();

    validationResponse('Apple Login Validation: ', req, next);
};

let validateGooglePlaces = (req, res, next) => {
    req.assert('latitude', 5031).notEmpty();
    req.assert('longitude', 5032).notEmpty();

    validationResponse('User google Places Validation: ', req, next);
};

module.exports = {
    validateAddressParams,
    validateAddressIdParam,
    facebookLogInValidate,
    validateUpdateEmailPasswordParams,
    validateMerchantTypesParams,
    validateMerchantListParams,
    validateCategoryProductsParams,
    validateChangePwdParams,
    validatePromoCode,
    validateDefaultAddressParams,
    appleLoginValidate,
    validateGooglePlaces
};