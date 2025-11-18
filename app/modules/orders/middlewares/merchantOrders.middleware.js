/**
 * Created by Majid on 5/29/2018.
 */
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

/*let customPickUpValidate = (req, res, next) => {

    req.assert('pickUpAddress', 31004).notEmpty();

    validationResponse('*************** Custom PickUp Validate *************** ', req, next);
};*/

module.exports = {

};