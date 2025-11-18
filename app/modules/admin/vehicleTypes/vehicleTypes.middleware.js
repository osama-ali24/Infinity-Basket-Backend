/**
 * Created by Majid on 5/17/2018.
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

let addVehicleTypeValidate = (req, res, next) => {

    req.assert('name', 5000).notEmpty();

    validationResponse('*************** Add Vehicle Validate *************** ', req, next);
};

let editVehicleTypeValidate = (req, res, next) => {

    req.assert('vehicleTypeId', 5003).notEmpty();

    validationResponse('*************** Edit Vehicle Validate *************** ', req, next);
};

module.exports = {
    addVehicleTypeValidate,
    editVehicleTypeValidate
};