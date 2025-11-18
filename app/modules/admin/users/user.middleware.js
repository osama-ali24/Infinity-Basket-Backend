/**
 * Created by Majid on 1/16/2018.
 */

const winston = require('winston');

let updateUserStatusParams = (req, res, next) => {
    req.assert('userId', 90003).notEmpty();


    const errors = req.validationErrors();
    if (errors) {
        winston.error('Error ', errors[0]);
        return next(errors[0]);
    }

    return next();
};


module.exports = {
    updateUserStatusParams
};