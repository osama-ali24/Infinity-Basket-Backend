/**
 * Created by Bilal on 1/18/2018.
 */
const configurationController = require('./configuration.controller');
const configurationValidation = require('./configuration.middleware');
const passport = require('../../../../config/passport');
const commonLib = require('../../globals/global.library');


module.exports = (app, version) => {
    app.get(version + '/admin/rate', passport.isAuthenticatedAdmin, configurationController.getRates);
    app.get(version + '/admin/getIdentityDocs', passport.isAuthenticatedAdmin, configurationController.getIdentityDocs);
    app.post(version + '/admin/rate/update', passport.isAuthenticatedAdmin, configurationValidation.validateUpdateRate, configurationController.updateRate);
    app.post(version + '/admin/rate/updateIdentity', passport.isAuthenticatedAdmin, configurationController.updateIdentity);
    app.post(version + '/admin/rate/addIdentity', passport.isAuthenticatedAdmin, configurationValidation.validateAddIdentity, configurationController.addIdentity);
    app.post(version + '/admin/getReasons', passport.isAuthenticatedAdmin, configurationController.getReasons);
    app.post(version + '/admin/reason/add', passport.isAuthenticatedAdmin, configurationValidation.validateAddReason, configurationController.addReason);
    app.post(version + '/admin/reason/edit', passport.isAuthenticatedAdmin, configurationValidation.validateEditReason, configurationController.editReason);
    app.post(version + '/admin/reason/delete', passport.isAuthenticatedAdmin, configurationValidation.validateDeleteReason, configurationController.deleteReason);
    app.post(version + '/admin/package/charges', passport.isAuthenticatedAdmin, configurationController.getPackageCharges);
    app.post(version + '/admin/cost/updatePackageCharges', passport.isAuthenticatedAdmin, configurationValidation.validateUpdatePackageCharges, configurationController.updatePackageCharges);
    app.post(version + '/admin/getVersions', passport.isAuthenticatedAdmin, configurationController.getVersions);
    app.post(version + '/admin/updateVersion', passport.isAuthenticatedAdmin, configurationValidation.validateUpdateVersion, configurationController.updateVersion);
    app.post(version + '/admin/deliveryCharges/listing', passport.isAuthenticatedAdmin, configurationController.getDeliveryCharges);
    app.post(version + '/admin/deliveryCharges/addEdit', passport.isAuthenticatedAdmin, configurationValidation.validateAddEditDeliveryCharges, configurationController.addEditDeliveryCharges);
    app.post(version + '/admin/deliveryCharges/delete', passport.isAuthenticatedAdmin, configurationController.deleteDeliveryCharges);
    app.post(
        version + '/admin/send/notifications',
        passport.isAuthenticatedAdmin,
        configurationValidation.validateSendNotificationsParams,
        configurationController.sendNotificationsMethod
    );

};
