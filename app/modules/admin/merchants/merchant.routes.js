/**
 * Created by Beelal on 04/16/2018.
 */
const controller = require('./merchant.controller'),
    middleware = require('./merchant.middleware'),
    passport = require('../../../../config/passport'),
    commonLib = require('../../globals/global.library');
module.exports = (app, version) => {

    app.post(version + '/admin/merchant/getAllMerchants/:offset/:limit',
        passport.isAuthenticated,
        middleware.getAllMerchantParams,
        commonLib.fetchIPAdress,
        controller.getAllMerchants
    );

    app.get(version + '/admin/merchant/getMerchantDetails/:spId',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        controller.getMerchantDetails
    );

    app.post(version + '/admin/merchant/updateMerchantStatus',
        passport.isAuthenticated,
        middleware.updateMerchantStatusParams,
        commonLib.fetchIPAdress,
        controller.updateMerchantStatus
    );
    app.get(version + '/admin/merchant/getMerchantReports',
        passport.isAuthenticatedAdmin,
        commonLib.fetchIPAdress,
        controller.getMerchantReports
    );
    app.post(version + '/admin/merchant/getMerchantReports',
        passport.isAuthenticatedAdmin,
        commonLib.fetchIPAdress,
        middleware.getMerchantReportsParam,
        controller.getMerchantReportDetails
    );
    app.post(version + '/admin/merchant/getMerchantCSV',
        passport.isAuthenticatedAdmin,
        commonLib.fetchIPAdress,
        controller.getMerchantCSV
    );

};