/**
 * Created by Majid on 5/29/2018.
 */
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

let setOrderProductAvailabilityValidate = (req, res, next) => {

    req.assert('productId', 32006).notEmpty();
    req.assert('availability', 32007).notEmpty();
    req.assert('selectedProductIndex', 32030).notEmpty();

    validationResponse('*************** Set Order Product Availability Validate *************** ', req, next);
};

let orderDeliveredValidate = (req, res, next) => {

    if (req.body.isAllProductUnavailable) {
        return next();
    }

    req.assert('receiptURL', 32018).notEmpty();

    validationResponse('*************** Order Delivered Validate *************** ', req, next);
};

let cancelOrderValidate = (req, res, next) => {

    req.assert('reasonId', 32022).notEmpty();

    validationResponse('*************** Order Cancellation Validate *************** ', req, next);
};

module.exports = {
    setOrderProductAvailabilityValidate,
    orderDeliveredValidate,
    cancelOrderValidate
};