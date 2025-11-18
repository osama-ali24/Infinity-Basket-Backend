/*
 Programmer: Muhammad Waqar
 Date: May 10, 2018.
 These middleware functions will be used for account related validations
 */
const commonLib = require('../../globals/global.library');

let validateSignUpPersonalInfo = (req, res, next) => {
    if (req.body.email) {
        req.body.email = req.body.email.toLowerCase();
    }

    req.assert('firstName', 20000).notEmpty();
    // req.assert('firstName', 20001).isValidName();
    // req.assert('lastName', 20002).notEmpty();
    // req.assert('lastName', 20003).isValidName();
    req.assert('phoneNumber', 20004).notEmpty();
    // req.assert('phoneNumber', 20005).isPhoneNumberValid();
    req.assert('email', 20006).notEmpty();
    req.assert('email', 20007).isEmail();
    req.assert('password', 20008).notEmpty();
    req.assert('password', 20009).isPasswordValid();
    req.assert('userType', 20010).notEmpty();
    req.assert('userType', 20011).isUserTypeValid();

    if (req.body.userType === 'sp') {
        req.assert('streetAddress', 20012).notEmpty();
        req.assert('city', 20013).notEmpty();
        // req.assert('state', 20014).notEmpty();
        req.assert('country', 20015).notEmpty();
        req.assert('postalCode', 20049).notEmpty();
        req.assert('dob', 20053).notEmpty();
    }

    commonLib.validationResponse('*************** Signup Validate ***************', req, next);
};

let validateVerificationCodeParams = (req, res, next) => {
    req.assert('email', 20006).notEmpty();
    req.assert('email', 20007).isEmail();
    req.assert('verificationCode', 20017).notEmpty();
    req.assert('userType', 20010).notEmpty();
    req.assert('userType', 20011).isUserTypeValid();
    req.assert('deviceType', 20018).isValidDeviceType();
    if (req.body.deviceType !== 'web') {
        req.assert('deviceToken', 20019).notEmpty();
    }

    commonLib.validationResponse('*************** Confirm Verification Code ***************', req, next);
};

let validateLoginParams = (req, res, next) => {
    req.assert('email', 20006).notEmpty();
    req.assert('email', 20007).isEmail();
    req.assert('password', 20008).notEmpty();
    req.assert('userType', 20010).notEmpty();
    req.assert('userType', 20011).isUserTypeValid();
    req.assert('deviceType', 20018).isValidDeviceType();
    if (req.body.deviceType !== 'web') {
        req.assert('deviceToken', 20019).notEmpty();
    }

    commonLib.validationResponse('*************** Login ***************', req, next);
};

let validateSendVerificationCode = (req, res, next) => {
    req.assert('phoneNumber', 20004).notEmpty();
    req.assert('userType', 20010).notEmpty();
    req.assert('userType', 20011).isUserTypeValid();
    req.assert('actionType', 20025).notEmpty();

    if (req.body.actionType === 1) {
        req.assert('email', 20006).notEmpty();
        req.assert('email', 20007).isEmail();
    }

    commonLib.validationResponse('*************** Send Verification Code ***************', req, next);
};

let validatePasswordConfirmationParams = (req, res, next) => {
    req.assert('phoneNumber', 20004).notEmpty();
    req.assert('verificationCode', 20017).notEmpty();
    req.assert('userType', 20010).notEmpty();
    req.assert('userType', 20011).isUserTypeValid();

    commonLib.validationResponse('*************** Reset Password Code Verification ***************', req, next);
};

let validateNewPasswordParams = (req, res, next) => {
    req.assert('password', 20008).notEmpty();
    req.assert('password', 20009).isPasswordValid();

    commonLib.validationResponse('*************** Reset Password ***************', req, next);
};

let validateChangePasswordParams = (req, res, next) => {
    req.assert('currentPassword', 20033).notEmpty();
    req.assert('password', 20034).notEmpty();
    req.assert('password', 20009).isPasswordValid();

    commonLib.validationResponse('*************** Update Password ***************', req, next);
};

let validateUpdateProfileParams = (req, res, next) => {
    req.assert('firstName', 20000).notEmpty();
    req.assert('firstName', 20001).isValidName();
    req.assert('lastName', 20002).notEmpty();
    req.assert('lastName', 20003).isValidName();
    req.assert('phoneNumber', 20004).notEmpty();

    if (req.user.userType === 'sp') {
        req.assert('streetAddress', 20012).notEmpty();
        req.assert('city', 20013).notEmpty();
        // req.assert('state', 20014).notEmpty();
        req.assert('vehicleTypeId', 40001).notEmpty();
        req.assert('vehiclePlateNumber', 40002).notEmpty();
        req.assert('postalCode', 20049).notEmpty();
    }

    commonLib.validationResponse('*************** Update Profile ***************', req, next);
};

let validatePhoneVerificationParams = (req, res, next) => {
    req.assert('verificationCode', 20017).notEmpty();

    commonLib.validationResponse('*************** Confirm Phone Verification ***************', req, next);
};

let validateVersionParams = (req, res, next) => {
    req.assert('version', 20048).notEmpty();
    req.assert('deviceType', 20046).notEmpty();
    req.assert('role', 20047).notEmpty();

    commonLib.validationResponse('*************** Verify App Version ***************', req, next);
};

module.exports = {
    validateSignUpPersonalInfo,
    validateVerificationCodeParams,
    validateLoginParams,
    validateSendVerificationCode,
    validatePasswordConfirmationParams,
    validateNewPasswordParams,
    validateChangePasswordParams,
    validateUpdateProfileParams,
    validatePhoneVerificationParams,
    validateVersionParams
};