/**
 * Created by Mushahid on 08/01/2018.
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

let addPromotionValidate = (req, res, next) => {

    req.assert('label', 11030).notEmpty();
    req.assert('image', 11031).notEmpty();
    req.assert('startDate', 11033).notEmpty();
    req.assert('startDate', 11036).isNumber();
    req.assert('endDate', 11034).notEmpty();
    req.assert('endDate', 11036).isNumber();

    validationResponse('*************** Add City Validate *************** ', req, next);
};


module.exports = {
    addPromotionValidate
};