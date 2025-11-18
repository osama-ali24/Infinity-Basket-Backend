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

let validatePromoCodeParams = (req, res, next) => {
    req.assert('code', 8001).notEmpty();
    req.assert('name', 8002).notEmpty();
    req.assert('startDate', 8003).notEmpty();
    req.assert('startDate', 8004).isNumber();
    req.assert('expiryDate', 8005).notEmpty();
    req.assert('expiryDate', 8006).isNumber();
    req.assert('maxDiscount', 8007).notEmpty();
    req.assert('promoType', 8009).notEmpty();
    req.assert('promoType', 8010).isNumber();
    req.assert('status', 8027).notEmpty();
    req.assert('status', 8028).isNumber();
    // req.assert('applicantType', 8011).notEmpty();
    // req.assert('applicantType', 8012).isNumber();
    req.assert('numberOfApplications', 8013).notEmpty();
    req.assert('numberOfApplications', 8014).isNumber();

    if (req.body.promoType === 1) {
        req.assert('percentage', 8016).notEmpty();
    }

    if (req.body.applicantType === 2) {
        req.assert('lastOrderAmount', 8020).notEmpty();
        req.assert('lastOrderAmount', 8021).isNumber();
    }

    validationResponse('There was error adding promo code.', req, next);
};

let validatePromoCodeUpdateParams = (req, res, next) => {
    req.assert('expiryDate', 8005).notEmpty();
    req.assert('expiryDate', 8006).isNumber();


    req.assert('status', 8027).notEmpty();
    req.assert('status', 8028).isNumber();

    req.assert('numberOfApplications', 8013).notEmpty();
    req.assert('numberOfApplications', 8014).isNumber();

    validationResponse('There was error adding promo code.', req, next);
};

let validatePromoCodeIdParam = (req, res, next) => {
    req.assert('promoCodeId', 8024).notEmpty();

    validationResponse('Promo Code Id validator:', req, next);
};

let validateProductCatalogueParams = (req, res, next) => {
    req.assert('productsArray', 8035).isArray();
    req.assert('productsArray', 8036).arrayIsNotEmpty();

    validationResponse('Promo Code Id validator:', req, next);
};

let validateProductCatalogueV2Params = (req, res, next) => {
    req.assert('productName', 8040).notEmpty();
    req.assert('merchantType', 8041).notEmpty();
    req.assert('imageUrl', 8042).notEmpty();
    req.assert('imageUrl', 8042).notEmpty();

    validationResponse('Add product in catalouge validator:', req, next);
};

let validateEditProductCatalogueV2Params = (req, res, next) => {
    req.assert('productId', 8045).notEmpty();

    validationResponse('Edit product in catalogue validator:', req, next);
};

module.exports = {
    validatePromoCodeParams,
    validatePromoCodeUpdateParams,
    validatePromoCodeIdParam,
    validateProductCatalogueParams,
    validateProductCatalogueV2Params,
    validateEditProductCatalogueV2Params,
};