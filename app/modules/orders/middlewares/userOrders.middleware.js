/**
 * Created by Majid on 5/22/2018.
 */

const winston = require('winston');

let validationResponse = (message, req, next) => {
    return req.getValidationResult().then((result) => {
        if (!result.isEmpty()) {
            let errors = result.array().map((error) => {
                return error.message;
            });
            winston.error(message + errors.join(' && '));
            return next({msgCode: errors[0]});
        } else {
            return next();
        }
    });
};

let customPickUpValidate = (req, res, next) => {

    req.assert('pickUpAddress', 31004).notEmpty();
    req.assert('pickUpLat', 31005).notEmpty();
    req.assert('pickUpLat', 31007).isNumber();
    req.assert('pickUpLong', 31006).notEmpty();
    req.assert('pickUpLong', 31008).isNumber();
    req.assert('deliveryAddress', 31009).notEmpty();
    req.assert('deliveryLat', 31010).notEmpty();
    req.assert('deliveryLat', 31011).isNumber();
    req.assert('deliveryLong', 31012).notEmpty();
    req.assert('deliveryLong', 31013).isNumber();
    req.assert('packageSizeId', 31014).notEmpty();
    req.assert('packageSizeId', 31020).isValidObjectId();
    req.assert('isFragile', 31015).notEmpty();
    req.assert('isFragile', 31018).isBoolean();
    req.assert('distance', 31016).notEmpty();
    req.assert('distance', 31017).isNumber();

    validationResponse('*************** Custom PickUp Validate *************** ', req, next);
};

let validateOrderIdParams = (req, res, next) => {
    req.assert('orderId', 31039).isValidObjectId();

    validationResponse('*************** OrderId Validate *************** ', req, next);
};

let validateProductIdParams = (req, res, next) => {
    req.assert('productId', 31040).isValidObjectId();

    validationResponse('*************** ProductId Validate *************** ', req, next);
};

let validateRateParams = (req, res, next) => {
    req.assert('orderId', 31039).isValidObjectId();
    req.assert('merchantRating', 31051).notEmpty();
    req.assert('spRating', 31051).notEmpty();
    req.assert('merchantRating', 31051).isNumber();
    req.assert('spRating', 31051).isNumber();
    // req.assert('isTipOffered', 310103).notEmpty();

    if (req.body.rating < 0 || req.body.rating > 5) {
        return next({msgCode: 31051});
    }

    validationResponse('*************** Rate Validate *************** ', req, next);
};

let validateOrderCalculations = (req, res, next) => {
    req.assert('deliveryType', 31085).notEmpty();
    req.assert('deliveryType', 31086).isNumber();

    if (parseInt(req.body.deliveryType) < 1 || parseInt(req.body.deliveryType) > 2) {
        return next({msgCode: 31086});
    }

    req.assert('products', 31087).isArray();
    req.assert('products', 31088).arrayIsNotEmpty();

    validationResponse('Order Calculation Validation', req, next);
};

let validateOrderPostParams = (req, res, next) => {
    console.log(req.body)
    req.assert('deliveryType', 31085).notEmpty();
    req.assert('deliveryType', 31086).isNumber();
    if (parseInt(req.body.deliveryType) === 2) {
        req.assert('addressId', 31092).notEmpty();
    }

    if (parseInt(req.body.deliveryType) < 1 || parseInt(req.body.deliveryType) > 2) {
        return next({msgCode: 31086});
    }

    req.assert('products', 31087).isArray();
    req.assert('products', 31088).arrayIsNotEmpty();

    validationResponse('Order Calculation Validation', req, next);
};

let validatePreOrderPostParams = (req, res, next) => {

        req.assert('products', 31087).isArray();
        req.assert('products', 31088).arrayIsNotEmpty();

        validationResponse('Order Calculation Validation', req, next);
    },
    checkMerchantCount = (req, res, next) => {

        req.isSingleMerchant = true;
        req.merchantDataArray = [];

        let firstMerchantId = '';

        let products = req.body.products;

        products.forEach(data => {

            if (!firstMerchantId) {
                firstMerchantId = data.merchantId.toString();
            }

            req.merchantDataArray.push(data.merchantId.toString());

            if (firstMerchantId && firstMerchantId !== data.merchantId.toString()) {
                req.isSingleMerchant = false;
            }

        });

        console.log('isSingleMerchant', req.isSingleMerchant);
        console.log('req.merchantDataArray', req.merchantDataArray);

        return next();
    };

module.exports = {
    customPickUpValidate,
    validateOrderIdParams,
    validateProductIdParams,
    validateRateParams,
    validateOrderCalculations,
    validateOrderPostParams,
    validatePreOrderPostParams,
    checkMerchantCount
};
