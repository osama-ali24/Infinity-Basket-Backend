/**
 * Created by Majid on 5/9/2018.
 */

const commonController = require('../controller/common.controller');

const userMiddleWare = require('../middlewares/merchant.middleware'),
    // userHelper = require('../controller/helpers/user_accounts.helper'),
    userController = require('../controller/merchant.controller'),
    globalLib = require('../../globals/global.library'),
    passport = require('../../../../config/passport'),
    multer = require('../../../../config/multer'),
    merchantImageUpload = multer.upload(config.aws.s3.merchantLargeResizeDirectory);

let merchantModule = '/merchant';

module.exports = (app, version) => {

    app.get(
        version + merchantModule + '/get/signUp/data',
        globalLib.fetchIPAdress,
        userController.getSignUpData
    );

    app.post(
        version + merchantModule + '/upload/merchantType/image',
        merchantImageUpload.array('image', 1),
        userController.uploadMerchantImage
    );

    app.post(
        version + merchantModule + '/signUp',
        userMiddleWare.signUpValidate,
        globalLib.fetchIPAdress,
        // userController.addMailChimpContact,
        userController.signUp,
        userController.registerForPushNotification,
        userController.sendSuccessEmail,
        userController.loginSuccessResponse
    );

    app.post(
        version + merchantModule + '/forget/password',
        globalLib.fetchIPAdress,
        userController.forgetPassword
    );

    // aman added these line to check the flow of login. this line is added after asking the chatgpt but not saved and run yet
//     app.post(
//     version + merchantModule + '/login',
//     globalLib.fetchIPAdress,
//     (req, res, next) => {
//         passport.authenticateAccount(req, res, next, 'merchant');
//     },
//     userController.loginSuccessResponse
// );


    app.post(
        version + merchantModule + '/reset/password',
        userMiddleWare.resetPasswordValidate,
        globalLib.fetchIPAdress,
        userController.resetPassword
    );

    app.get(
        version + merchantModule + '/get/profile',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        passport.differentiateUserType,
        globalLib.fetchIPAdress,
        userController.getStripeAccountStatus,
        userController.getProfile
    );

    app.post(
        version + merchantModule + '/update/profile',
        passport.isAuthenticatedAdmin,
        passport.differentiateUserType,
        globalLib.fetchIPAdress,
        userController.updateProfile
    );

    app.post(
        version + merchantModule + '/change/password',
        passport.isAuthenticatedAdmin,
        passport.differentiateUserType,
        userMiddleWare.changePasswordValidate,
        globalLib.fetchIPAdress,
        userController.changePassword
    );

    app.post(
        version + merchantModule + '/monthly/statement/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.differentiateUserType,
        globalLib.fetchIPAdress,
        userController.getStatement
    );

    app.get(
        version + merchantModule + '/get/timings',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        passport.differentiateUserType,
        globalLib.fetchIPAdress,
        userController.getMerchantTimings
    );

    app.put(
        version + merchantModule + '/update/settings/timings',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        passport.differentiateUserType,
        globalLib.fetchIPAdress,
        userController.updateMerchantTimings
    );

};