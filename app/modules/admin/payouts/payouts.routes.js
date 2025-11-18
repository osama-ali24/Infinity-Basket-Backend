/**
 * Created by Majid on 4/25/2018.
 */
const controller = require('./payouts.controller'),
    middleware = require('./payouts.middleware'),
    passport = require('../../../../config/passport');


module.exports = (app, version) => {

    app.post(version + '/admin/payouts/getAllPayouts/:offset/:limit',
        passport.isAuthenticatedAdmin,
        middleware.getAllPayoutsParams,
        controller.getAllPayouts
    );

    app.post(version + '/admin/payouts/getWeeks',
        passport.isAuthenticatedAdmin,
        middleware.getWeeksParams,
        controller.getWeeks
    );

    app.post(version + '/admin/payouts/get/details',
        passport.isAuthenticatedAdmin,
        middleware.getPayoutDetailsParams,
        controller.getPayoutDetails
    );

    app.post(version + '/admin/payouts/pay',
        passport.isAuthenticatedAdmin,
        middleware.payPayoutParams,
        controller.payPayout
    );

};