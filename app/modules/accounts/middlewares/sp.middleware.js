/**
 * Created by Majid on 5/17/2018.
 */

const winston = require('winston'),
    _ = require('lodash');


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

let updateVehicleInfoValidate = (req, res, next) => {

    req.assert('vehicleTypeId', 40001).notEmpty();
    req.assert('vehicleTypeId', 40003).isValidObjectId();
    req.assert('vehiclePlateNumber', 40002).notEmpty();

    validationResponse('*************** Update Vehicle Info Validate *************** ', req, next);
};

let updateVerificationDocumentsValidate = (req, res, next) => {

    req.assert('identityDocumentTypeId', 40006).notEmpty();
    req.assert('identityDocumentFront', 40007).notEmpty();
    req.assert('drivingLicenseFront', 40008).notEmpty();

    validationResponse('*************** Update Verification Document Validate *************** ', req, next);
};

let toggleDriverIsOnlineValidate = (req, res, next) => {

    req.assert('isOnline', 40011).notEmpty();
    req.assert('isOnline', 40012).isBoolean();

    validationResponse('*************** Toggle Driver IsOnline Validate *************** ', req, next);
};

let updateLatLongValidate = (req, res, next) => {

    req.assert('lat', 40020).notEmpty();
    req.assert('lat', 40021).isNumber();
    req.assert('long', 40022).notEmpty();
    req.assert('long', 40023).isNumber();

    validationResponse('*************** Update lat long sp Validate *************** ', req, next);
};

let updateBankInfoValidate = (req, res, next) => {

    req.assert('spId', 40027).notEmpty();
    req.assert('bankId', 40029).notEmpty();
    req.assert('accountNumber', 40030).notEmpty();
    req.assert('accountTitle', 40031).notEmpty();

    validationResponse('*************** Bank sp Validate *************** ', req, next);
};

module.exports = {
    updateVehicleInfoValidate,
    updateVerificationDocumentsValidate,
    toggleDriverIsOnlineValidate,
    updateLatLongValidate,
    updateBankInfoValidate
};
