/**
 * Created by Majid on 5/8/2018.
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

let imageValidate = (req, res, next) => {

    req.assert('image', 3000).notEmpty();

    validationResponse('*************** Image Upload Validate *************** ', req, next);
};

let addMerchantTypeValidate = (req, res, next) => {

    req.assert('name', 3002).notEmpty();
    req.assert('image', 3003).notEmpty();

    validationResponse('*************** Add Merchant-Type Validate *************** ', req, next);
};

let editMerchantTypeValidate = (req, res, next) => {

    req.assert('merchantTypeId', 3008).notEmpty();

    validationResponse('*************** Edit Merchant-type Validate *************** ', req, next);
};

module.exports = {
    imageValidate,
    addMerchantTypeValidate,
    editMerchantTypeValidate
};