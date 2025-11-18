/**
 * Created by Mushahid on 08/01/2018.
 */
const promotionController = require('./promotions.controller'),
    promotionMiddleware = require('./promotions.middleware'),
    passport = require('../../../../config/passport');

module.exports = (app, version) => {

    app.post(
        version + '/admin/promotions/add',
        passport.isAuthenticatedAdmin,
        promotionMiddleware.addPromotionValidate,
        promotionController.addPromotion
    );

    app.post(
        version + '/admin/promotions/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        promotionController.getPromotionsList
    );

    app.get(
        version + '/admin/promotions/getAllCitiesMerchants',
        passport.isAuthenticatedAdmin,
        promotionController.getAllCitiesMerchants
    );

    app.post(
        version + '/admin/promotions/update/status',
        passport.isAuthenticatedAdmin,
        promotionController.updatePromotion
    );

};