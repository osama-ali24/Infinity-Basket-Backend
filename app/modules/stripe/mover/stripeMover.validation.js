/*
    Programmer: Muhammad Raza
    Date: January 26, 2018.
*/
const winston = require('winston');
const stripeLib = require('../stripe.library');

let checkValidation = (logErrorMessage, req, res, next) => {
    const errors = req.validationErrors();

    if (errors) {
        winston.error(logErrorMessage, errors[0]);
        return next(errors[0]);
    }

    return next();
};

let isStripeConnectAccountExists = (req, res, next) => {
    let filter = { accountId: req.user._id };
    let fields = {};
    return stripeLib.isConnectedAccountExits(filter, fields).then(cAccount => {
        if (cAccount) {
            req.userConnectedAccount = cAccount;
        }
        return next();
    });
};

let isBankTokenProvided = (req, res, next) => {
    req.assert('bankToken', 'Please enter bank token.').notEmpty();
    let message = 'Validate bank Token: ';
    return checkValidation(message, req, res, next);
};

module.exports = {
    isStripeConnectAccountExists,
    isBankTokenProvided
};