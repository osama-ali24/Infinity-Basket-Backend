/**
 * Created by Majid on 5/9/2018.
 */

let validationResponse = (message, req, next) => {
    return req.getValidationResult().then((result) => {
        if ( !result.isEmpty() ) {
            let errors = result.array().map((error) => {
                return error.message;
            });
            winston.error(message + errors.join(' && '));
            return next({ msgCode: errors[ 0 ] });
        } else {
            return next();
        }
    });
};

let addCityValidate = (req, res, next) => {

    req.assert('name', 4000).notEmpty();
    req.assert('country', 4006).notEmpty();

    validationResponse('*************** Add City Validate *************** ', req, next);
};

let editCityValidate = (req, res, next) => {

    req.assert('cityId', 4003).notEmpty();

    validationResponse('*************** Edit City Validate *************** ', req, next);
};

let detailCityValidate = (req, res, next) => {

    req.assert('cityId', 4003).notEmpty();

    validationResponse('*************** Edit City Validate *************** ', req, next);
};

let addCityValidateCustom = (req, res, next) => {

    req.assert('name', 4000).notEmpty();
    req.assert('country', 4006).notEmpty();
    req.assert('zeroPointLocation', 4008).notEmpty();

    validationResponse('*************** Add City Validate Custom *************** ', req, next);
};

module.exports = {
    addCityValidate,
    editCityValidate,
    detailCityValidate,
    addCityValidateCustom
};