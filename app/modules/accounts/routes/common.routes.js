/*
 Programmer: Muhammad Waqar
 Date: May 10, 2018.
 These are common routes which will be used for account related activities
 */

const multer = require('../../../../config/multer'),
    passport = require('../../../../config/passport'),
    commonMiddleWare = require('../middlewares/common.middleware'),
    commonLib = require('../../globals/global.library'),
    userHelper = require('../controller/helpers/user_accounts.helper'),
    commonController = require('../controller/common.controller'),
    profileImageUpload = multer.upload(config.aws.s3.profileImageLargeResizeDirectory),
    generalImageUpload = multer.upload(config.aws.s3.generalLargeResizeDirectory);


module.exports = (app, version) => {
    app.post(
        version + '/signUp',
        commonMiddleWare.validateSignUpPersonalInfo,
        commonLib.fetchIPAdress,
        // commonLib.isValidPostalCode,
        // commonController.addMailChimpContact,
        commonController.accountSignUpPersonalInfo
    );
    app.post(
        version + '/confirm/verification/code',
        commonMiddleWare.validateVerificationCodeParams,
        commonController.confirmVerificationCode,
        commonController.registerForPushNotification,
        commonLib.fetchIPAdress,
        commonController.sendSuccessEmail,
        commonController.confirmVerificationCodeResponse
    );
    app.post(
        version + '/login',
        commonMiddleWare.validateLoginParams,
        commonController.accountLogin,
        userHelper.enForceSingleSession,
        commonController.registerForPushNotification,
        commonLib.fetchIPAdress,
        commonController.loginSuccessResponse
    );
    app.get(version + '/logout',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        commonController.logoutAccount
    );
    app.post(
        version + '/send/verification/code',
        commonMiddleWare.validateSendVerificationCode,
        commonLib.fetchIPAdress,
        commonController.sendVerificationCode
    );
    app.post(
        version + '/confirm/reset/password/code',
        commonMiddleWare.validatePasswordConfirmationParams,
        commonLib.fetchIPAdress,
        commonController.validatePasswordResetCode,
        commonController.resetPasswordConfirmationResponse
    );
    app.post(
        version + '/reset/password',
        commonMiddleWare.validatePasswordConfirmationParams,
        commonMiddleWare.validateNewPasswordParams,
        commonController.validatePasswordResetCode,
        commonLib.fetchIPAdress,
        commonController.updatePassword
    );
    app.post(
        version + '/update/password',
        passport.isAuthenticated,
        passport.differentiateUserType,
        commonMiddleWare.validateChangePasswordParams,
        userHelper.isAllowedToChangePassword,
        commonLib.fetchIPAdress,
        commonController.updatePassword
    );
    app.get(
        version + '/fetch/profile',
        passport.isAuthenticated,
        passport.differentiateUserType,
        commonLib.fetchIPAdress,
        commonController.fetchProfile
    );
    app.post(
        version + '/update/profile',
        passport.isAuthenticated,
        passport.differentiateUserType,
        commonMiddleWare.validateUpdateProfileParams,
        commonLib.fetchIPAdress,
        commonController.updateProfile
    );

    app.post(
        version + '/upload/profile/image',
        profileImageUpload.array('image', 1),
        commonLib.fetchIPAdress,
        commonController.uploadProfileImage
    );

    app.post(
        version + '/upload/image',
        generalImageUpload.array('image', 1),
        commonLib.fetchIPAdress,
        commonController.uploadImage
    );
    app.post(
        version + '/upload/image-v2',
        generalImageUpload.array('image', 1),
        commonLib.fetchIPAdress,
        commonController.uploadImageMethod
    );
    app.post(
        version + '/confirm/phone',
        passport.isAuthenticated,
        passport.differentiateUserType,
        commonMiddleWare.validatePhoneVerificationParams,
        commonLib.fetchIPAdress,
        commonController.validatePhoneResetCode
    );
    app.get(
        version + '/verify/version',
        commonMiddleWare.validateVersionParams,
        commonLib.fetchIPAdress,
        commonController.verifyVersion
    );
    app.get(
        version + '/country/codes',
        commonLib.fetchIPAdress,
        commonController.fetchCountryCodes
    );

    app.post(
        version + '/delete-profile',
        passport.isAuthenticated,
        passport.differentiateUserType,
        commonLib.fetchIPAdress,
        commonController.deleteUserProfile
    );
};