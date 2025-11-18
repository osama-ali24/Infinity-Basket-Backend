/**
 * Created by Mushahid on 06/12/2019.
 */
const advertismentController = require('../controllers/advertisement.controller'),
    advertisementMiddleware = require('../middlewares/advertisement.middlewares'),
    passport = require('../../../../../config/passport');

module.exports = (app, version) => {

    app.post(
        version + '/admin/advertisment/list',
        passport.isAuthenticatedAdmin,
        advertismentController.isValidCityIds,
        advertismentController.getAdvertismentList
    );

    app.post(
        version + '/admin/advertisment/add',
        passport.isAuthenticatedAdmin,
        advertisementMiddleware.validatedAddAdvertisement,
        advertismentController.isValidCityIds,
        advertismentController.addAdvertisement
    );

    app.post(
        version + '/admin/advertisment/update',
        passport.isAuthenticatedAdmin,
        advertisementMiddleware.validateAdvertisemsntId,
        advertisementMiddleware.validatedAddAdvertisement,
        advertismentController.isValidCityIds,
        advertismentController.editAdvertisement
    );

    app.post(
        version + '/admin/advertisment/toggle',
        passport.isAuthenticatedAdmin,
        advertisementMiddleware.validateAdvertisemsntId,
        advertismentController.toggleAdvertisement
    );

    app.post(
        version + '/admin/advertisment/delete',
        passport.isAuthenticatedAdmin,
        advertisementMiddleware.validateAdvertisemsntId,
        advertismentController.deleteAdvertisement
    );

    app.get(
        version + '/admin/advertisment/:advertismentId',
        passport.isAuthenticatedAdmin,
        advertismentController.getAdvertismentDetail
    );

};