const winston = require('winston');

let validateUpdateRate = (req, res, next) => {
    req.assert('_id', 70005).notEmpty();
    // req.assert('deliveryChargesPerKm', 70006).notEmpty();
    req.assert('helplineNumber', 20007).notEmpty();
    req.assert('nearByRadiusInKm', 20008).notEmpty();
    req.assert('orderRadiusInKm', 20009).notEmpty();
    req.assert('orderTimeoutInSeconds', 20010).notEmpty();
    req.assert('merchantOrderTimeoutInMins', 20013).notEmpty();

    validationResponse('*************** Settings Validate *************** ', req, next);
};

let validateAddIdentity = (req, res, next) => {
    req.assert('name', 70012).notEmpty();
    req.assert('configId', 70024).notEmpty();

    validationResponse('*************** Identity Docs Validate *************** ', req, next);
};

let validateAddReason = (req, res, next) => {
    req.assert('reason', 70016).notEmpty();
    req.assert('type', 70017).notEmpty();
    req.assert('userType', 70018).notEmpty();

    validationResponse('*************** Reasons Add Validate *************** ', req, next);
};

let validateEditReason = (req, res, next) => {
    req.assert('_id', 70019).notEmpty();
    req.assert('reason', 70016).notEmpty();
    req.assert('type', 70017).notEmpty();
    req.assert('userType', 70018).notEmpty();

    validationResponse('*************** Reasons Edit Validate *************** ', req, next);
};

let validateUpdatePackageCharges = (req, res, next) => {
    req.assert('package._id', 70030).notEmpty();
    req.assert('package.charges', 70031).notEmpty();

    validationResponse('*************** Package Edit Validate *************** ', req, next);
};

let validateDeleteReason = (req, res, next) => {
    req.assert('_id', 70019).notEmpty();

    validationResponse('*************** Reasons Delete Validate *************** ', req, next);
};

let validateUpdateVersion = (req, res, next) => {
    req.assert('version._id', 70035).notEmpty();
    req.assert('version.appLink', 70036).notEmpty();
    req.assert('version.appVersion', 70037).notEmpty();

    validationResponse('*************** Reasons Delete Validate *************** ', req, next);
};

let validationResponse = (message, req, next) => {
    return req.getValidationResult().then((result) => {
        if (!result.isEmpty()) {
            let errors = result.array().map((error) => {
                return error.message;
            });
            winston.error(message + errors.join(' && '));
            return next({
                msgCode: errors[0]
            });
        } else {
            return next();
        }
    });
};

let validateAddEditDeliveryCharges = (req, res, next) => {
    req.assert('startRange', 70042).notEmpty();
    req.assert('endRange', 70043).notEmpty();
    req.assert('charges', 70044).notEmpty();
    req.assert('type', 70045).notEmpty();

    validationResponse('*************** Delivery Charges Validate *************** ', req, next);
};

let validateSendNotificationsParams = (req, res, next) => {
    req.assert('userType', 70046).notEmpty();
    req.assert('text', 70047).notEmpty();

    validationResponse('***************  send notifications Validate *************** ', req, next);
};

module.exports = {
    validateUpdateRate,
    validateAddIdentity,
    validateAddReason,
    validateEditReason,
    validateDeleteReason,
    validateUpdatePackageCharges,
    validateUpdateVersion,
    validateAddEditDeliveryCharges,
    validateSendNotificationsParams
};