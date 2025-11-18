/**
 * Created by Majid on 5/9/2018.
 */
const cityController = require('./cities.controller'),
    cityMiddleware = require('./cities.middleware'),
    passport = require('../../../../config/passport');

module.exports = (app, version) => {

    app.post(
        version + '/admin/add/city',
        passport.isAuthenticatedAdmin,
        cityMiddleware.addCityValidate,
        cityController.addCity
    );

    app.post(
        version + '/admin/edit/city',
        passport.isAuthenticatedAdmin,
        cityMiddleware.editCityValidate,
        cityController.editCity
    );

    app.post(
        version + '/admin/detail/city',
        passport.isAuthenticatedAdmin,
        cityMiddleware.detailCityValidate,
        cityController.detailCity
    );

    app.post(
        version + '/admin/cities/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        cityController.getCities
    );

    app.post(
        version + '/admin/add/city/custom',
        passport.isAuthenticatedAdmin,
        cityMiddleware.addCityValidateCustom,
        cityController.addCityCustom
    );
    app.post(
        version + '/admin/fetch/city/coordinates',
        passport.isAuthenticatedAdmin,
        cityMiddleware.addCityValidate,
        cityController.fetchCityCoordinates
    );

};
