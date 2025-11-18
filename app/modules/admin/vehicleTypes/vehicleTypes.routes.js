/**
 * Created by Majid on 5/17/2018.
 */
const vehicleController = require('./vehicleTypes.controller'),
    vehicleMiddleware = require('./vehicleTypes.middleware'),
    passport = require('../../../../config/passport');

module.exports = (app, version) => {

    app.post(
        version + '/admin/add/vehicleType',
        passport.isAuthenticatedAdmin,
        vehicleMiddleware.addVehicleTypeValidate,
        vehicleController.addVehicleType
    );

    app.post(
        version + '/admin/edit/vehicleType',
        passport.isAuthenticatedAdmin,
        vehicleMiddleware.editVehicleTypeValidate,
        vehicleController.editVehicleType
    );

    app.post(
        version + '/admin/vehicleTypes/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        vehicleController.getVehicleTypes
    );

};
