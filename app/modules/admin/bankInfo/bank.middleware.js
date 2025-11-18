winston = require('winston');

let validateAddBank = (req, res, next)=>{
    req.assert('name', 80006).notEmpty();
    req.assert('country', 80007).notEmpty();

    validationResponse('*************** Bank Add Validate *************** ', req, next);
};

let validateEditBank = (req, res, next)=>{
    req.assert('bankId', 80005).notEmpty();
    req.assert('name', 80006).notEmpty();
    req.assert('country', 80007).notEmpty();

    validationResponse('*************** Bank Edit Validate *************** ', req, next);
};

let validateDeleteBank = (req, res, next)=>{
    req.assert('_id', 80005).notEmpty();

    validationResponse('*************** Bank Delete Validate *************** ', req, next);
};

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

module.exports = {
    validateAddBank,
    validateEditBank,
    validateDeleteBank,
};