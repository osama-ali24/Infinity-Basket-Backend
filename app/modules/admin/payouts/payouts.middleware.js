/**
 * Created by Majid on 4/25/2018.
 */

const winston = require('winston');

let getAllPayoutsParams = (req, res, next) => {
    req.assert('weekNumber', 11111).notEmpty();
    req.assert('status', 11117).notEmpty();


    const errors = req.validationErrors();
    if (errors) {
        winston.error('Error ', errors[0]);
        return next(errors[0]);
    }

    return next();
};

let payPayoutParams = (req, res, next) => {
    req.assert('startWeek', 11121).notEmpty();
    req.assert('endWeek', 11121).notEmpty();
    req.assert('userId', 11119).notEmpty();
    req.assert('transactionDate', 11115).notEmpty();
    req.assert('userType', 11122).notEmpty();


    const errors = req.validationErrors();
    if (errors) {
        winston.error('Error ', errors[0]);
        return next(errors[0]);
    }

    return next();
};

let getPayoutDetailsParams = (req, res, next) => {
    req.assert('userId', 11119).notEmpty();
    req.assert('startWeek', 11121).notEmpty();
    req.assert('endWeek', 11121).notEmpty();
    req.assert('userType', 11122).notEmpty();
    // req.assert('bankId', 11123).notEmpty();

    const errors = req.validationErrors();
    if (errors) {
        winston.error('Error ', errors[0]);
        return next(errors[0]);
    }

    return next();
};

let getWeeksParams = (req, res, next) => {
    req.assert('userType', 11122).notEmpty();

    const errors = req.validationErrors();
    if (errors) {
        winston.error('Error ', errors[0]);
        return next(errors[0]);
    }

    return next();
};


module.exports = {
    getAllPayoutsParams,
    getPayoutDetailsParams,
    payPayoutParams,
    getWeeksParams
};