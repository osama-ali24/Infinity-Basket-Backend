'use strict';
const winston = require('winston'),
    mongoose = require('mongoose'),
    stripeCustomers = mongoose.model('stripeCustomers');

let validationResponse = (message, req, next) => {
    const errors = req.validationErrors();

    if (errors) {
        winston.error(message, errors[0]);
        return next(errors[0]);
    }
    return next();
};

let isStripeCustomerExists = (req, res, next) => {
    console.log('user===', req.user);
    return stripeCustomers.findOne({userId: req.user._id}).then(customer => {
        if (customer) {
            console.log(11)
            req.isCustomerExists = true;
            req.stripeCustomer = customer;
            return next();
        } else {
            console.log(12)
            req.isCustomerExists = false;
            return next();
        }
    });
};

let validateStripeCardParams = (req, res, next) => {
        req.assert('token', 1900).notEmpty();

    // req.assert('postalCode', 1915).notEmpty();
    // req.assert('address', 1916).notEmpty();
    validationResponse('User could not add credit card', req, next);
};

let validateStripeCardId = (req, res, next) => {
    req.assert('cardId', 'Please provide user cardId.').notEmpty();
    validationResponse('User could not set default credit card', req, next);
};

let isValidPaymentCardId = (req, res, next) => {
    if (req.isCustomerExists) {
        let iscardExist = false;
        req.stripeCustomer.cards.forEach(card => {
            if (card.cardId === req.body.cardId) {
                iscardExist = true;
            }
        });

        if (iscardExist)
            return next();
        else
            return next({msgCode: 1908});
    } else {
        return next({msgCode: 1907});
    }
};

let validateStripeCardParamsV2 = (req, res, next) => {

    req.assert('paymentMethodID', 1900).notEmpty();

    validationResponse('User could not add credit card', req, next);
};

module.exports = {
    isStripeCustomerExists,
    isValidPaymentCardId,
    validateStripeCardParams,
    validateStripeCardParamsV2,
    validateStripeCardId
};
