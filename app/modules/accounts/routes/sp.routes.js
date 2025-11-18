/**
 * Created by Majid on 5/17/2018.
 */

const spMiddleWare = require('../middlewares/sp.middleware'),
    spController = require('../controller/sp.controller'),
    globalLib = require('../../globals/global.library'),
    passport = require('../../../../config/passport'),
    multer = require('../../../../config/multer'),
    stripeInfo = require('../../stripe/mover/stripeMover.validation'),
    verificationDocumentsImageUpload = multer.upload(config.aws.s3.verificationDocumentsLargeResizeDirectory);

let spModule = '/sp';

module.exports = (app, version) => {

    app.get(
        version + spModule + '/fetch/vehicleTypes',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spController.getVehicleTypes
    );

    app.post(
        version + spModule + '/update/vehicle/info',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        spMiddleWare.updateVehicleInfoValidate,
        globalLib.fetchIPAdress,
        spController.updateVehicleInfo
    );

    app.get(
        version + spModule + '/fetch/identity/document/types',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spController.getIdentityDocumentTypes
    );

    app.post(
        version + spModule + '/upload/verification/document/image',
        passport.isAuthenticated,
        verificationDocumentsImageUpload.array('image', 1),
        spController.uploadVerificationDocumentImage
    );

    app.post(
        version + spModule + '/update/verification/document',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        spMiddleWare.updateVerificationDocumentsValidate,
        globalLib.fetchIPAdress,
        spController.updateVerificationDocuments
    );

    app.post(
        version + spModule + '/isOnline',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        spMiddleWare.toggleDriverIsOnlineValidate,
        globalLib.fetchIPAdress,
        spController.toggleDriverIsOnline
    );

    app.get(
        version + spModule + '/fetch/verification/document',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spController.getVerificationDocument
    );

    app.get(
        version + spModule + '/weekly/reports',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spController.getWeeklyReports
    );

    app.get(
        version + spModule + '/transaction/details/:orderId',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spController.getTransactionDetails
    );

    app.get(
        version + spModule + '/monthly/reports',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spController.getMonthlyReports
    );

    app.get(
        version + spModule + '/yearly/reports',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spController.getYearlyReports
    );

    app.post(
        version + spModule + '/update/lat/long',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spMiddleWare.updateLatLongValidate,
        spController.updateLatLong
    );


    app.get(version + spModule + '/fetch/bankInfo/:spId',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        stripeInfo.isStripeConnectAccountExists,
        spController.getSpBankInfo
    );

    app.get(
        version + spModule + '/get/riderBanks',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spController.getSpBanks
    );

    app.post(
        version + spModule + '/update/bankInfo',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spMiddleWare.updateBankInfoValidate,
        spController.updateBankInfo
    );
};