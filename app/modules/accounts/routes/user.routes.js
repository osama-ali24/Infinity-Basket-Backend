/*
 Programmer: Muhammad Waqar
 Date: May 15, 2018.
 These routes will be used for only user related activities
 */

const passport = require('../../../../config/passport'),
    userMiddleWare = require('../middlewares/user.middleware'),
    commonLib = require('../../globals/global.library'),
    userHelper = require('../controller/helpers/user_accounts.helper'),
    commonController = require('../controller/common.controller'),
    userController = require('../controller/user.controller');

// profileImageUpload = multer.upload(config.aws.s3.profileImageLargeResizeDirectory);

module.exports = (app, version) => {
    let moduleName = '/user/';
    app.get(
        version + moduleName + 'fetch/address',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        commonLib.fetchIPAdress,
        userController.fetchAddresses
    );
    app.post(
        version + moduleName + 'address/add',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userMiddleWare.validateAddressParams,
        commonLib.fetchIPAdress,
        userController.addAddress
    );
    app.post(
        version + moduleName + 'address/edit',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userMiddleWare.validateAddressParams,
        userMiddleWare.validateAddressIdParam,
        commonLib.fetchIPAdress,
        userHelper.isAddressExists,
        userController.editAddress
    );
    app.post(
        version + moduleName + 'address/delete',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userMiddleWare.validateAddressIdParam,
        commonLib.fetchIPAdress,
        userHelper.isAddressExists,
        userController.deleteAddress
    );
    app.post(
        version + '/auth/facebook',
        userMiddleWare.facebookLogInValidate,
        userController.facebookLogIn,
        userHelper.enForceSingleSession,
        commonController.registerForPushNotification,
        userController.loginSuccessResponse
    );
    app.post(
        version + '/add/email/password',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userMiddleWare.validateUpdateEmailPasswordParams,
        commonLib.fetchIPAdress,
        userHelper.isAllowedToAddPassword,
        userController.updateEmailAndPassword
    );
    app.get(
        version + moduleName + 'fetch/cities/list',
        userController.getCitiesList
    );
    app.post(
        version + moduleName + 'fetch/merchant/types',
        userMiddleWare.validateMerchantTypesParams,
        userController.getMerchantTypes
    );

    // for the web
    app.post(
        version + moduleName + 'fetch/merchant/listing',
        userMiddleWare.validateMerchantTypesParams,
        userController.getMerchantTypesListing
    );
    app.post(
        version + moduleName + 'fetch/merchants',
        userMiddleWare.validateMerchantListParams,
        // userHelper.isValidMerchantTypeId,
        userController.getMerchantsList
    );
    app.post(
        version + moduleName + 'fetch/nearest-merchant',
        userMiddleWare.validateMerchantListParams,
        // userHelper.isValidMerchantTypeId,
        userController.getAllMerchantsList,
        userController.fetchMerchantBannerImagesInDetails,
        userController.getMerchantDetails
    );
    
    app.post(
        version + moduleName + 'fetch/nearest-merchant-web',
        userMiddleWare.validateMerchantListParams,
        // userHelper.isValidMerchantTypeId,
        userController.getAllMerchantsList,
        userController.fetchMerchantBannerImagesInDetails,
        userController.getMerchantWebDetails
    );

    app.get(
        version + moduleName + 'fetch/merchant/:merchantId/details',
        userController.fetchMerchantBannerImages,
        userController.getMerchantDetails
    );
    app.get(
        version + moduleName + 'fetch/merchant/:merchantId/details/web',
        userController.fetchMerchantBannerImagesForWeb,
        userController.getMerchantDetailListing
    );
    app.post(
        version + moduleName + 'fetch/category/products',
        userMiddleWare.validateCategoryProductsParams,
        userController.getProductsList
    );
    app.get(
        version + moduleName + 'fetch/product/:productId/details',
        userController.getProductDetails
    );
    app.get(
        version + moduleName + 'fetch/promotion/:promotionId/products',
        userController.getPromotionProducts
    );
    app.get(
        version + moduleName + 'fetch/:merchantId/promotions/products',
        userHelper.isValidMerchantId,
        userController.getPromotionProductsOfMerchant
    );
    app.post(version + moduleName + 'changePwd',
        passport.isAuthenticated,
        userMiddleWare.validateChangePwdParams,
        userController.changePwd
    );
    app.post(version + moduleName + 'update/dob',
        passport.isAuthenticated,
        userController.updateDateOfBirth
    );
    app.post(version + moduleName + 'update/dob/docs',
        passport.isAuthenticated,
        userController.updateDateOfBirthDocs
    );

    app.post(
        version + moduleName + 'promoCodes',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        commonLib.fetchIPAdress,
        userController.getUserPromoCodes,
    );

    app.post(
        version + moduleName + 'promoCode/apply',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userMiddleWare.validatePromoCode,
        userController.isValidPromoCode,
        userController.isAllowedToUserToAvailPromoCode,
        userController.addUserPromoCode,
    );

    app.post(
        version + moduleName + 'advertisements',
        // passport.isAuthenticated,
        // passport.isAuthorized('user'),
        userController.getUserAdvertismentsListings,
    );

    app.get(
        version + moduleName + 'fetch/categories/promotions',
        // passport.isAuthenticated,
        // passport.isAuthorized('user'),
        commonLib.fetchIPAdress,
        userController.getCategoryAndPromotionList
    );

    app.get(
        version + moduleName + 'fetch/address-postcode',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        commonLib.fetchIPAdress,
        userController.fetchAddressAgainstPostalCodes
    );

    app.get(
        version + moduleName + 'fetch/address-postcode/web',
        commonLib.fetchIPAdress,
        userController.fetchAddressAgainstPostalCodes
    );

    app.post(
        version + moduleName + 'set/default-address',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userMiddleWare.validateDefaultAddressParams,
        commonLib.fetchIPAdress,
        userController.setAddressAsDefault
    );

    app.post(
        version + moduleName + 'set/contact-data',
        userController.setContactData
    );

    app.post(
        version + '/auth/apple',
        userMiddleWare.appleLoginValidate,
        userController.appleLogIn,
        commonController.registerForPushNotification,
        userController.loginSuccessResponse
    );

    app.post(
        version + moduleName + 'google/places',
        userMiddleWare.validateGooglePlaces,
        userController.getGooglePlaces
    );

    app.get(
        version + moduleName + 'banners',
        userController.getSystemAvailableBanners
    );

    app.get(
        version + '/webhook/email-sent',
        userController.getWebHookResponse
    );

};