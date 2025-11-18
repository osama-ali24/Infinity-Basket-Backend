/**
 * Created by Majid on 5/9/2018.
 */
const merchantController = require('../controllers/merchant.controller'),
    merchantMiddleware = require('../middlewares/merchant.middleware'),
    passport = require('../../../../config/passport'),
    globalLib = require('../../globals/global.library'),
    multer = require('../../../../config/multer'),
    stripeMoverController = require('../../stripe/mover/stripeMover.controller'),
    merchantTypeImageUpload = multer.upload(config.aws.s3.productLargeResizeDirectory),
    verificationDocumentsImageUpload = multer.upload(config.aws.s3.verificationDocumentsLargeResizeDirectory);

let categoriesModule = '/merchant/categories',
    productsModule = '/merchant/products',
    promotionsModule = '/merchant/promotions';


module.exports = (app, version) => {

    app.post(
        version + categoriesModule + '/add',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.addCategoryValidate,
        globalLib.fetchIPAdress,
        merchantController.addCategory
    );

    app.post(
        version + categoriesModule + '/edit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.editCategoryValidate,
        globalLib.fetchIPAdress,
        merchantController.editCategory
    );

    app.get(
        version + categoriesModule + '/linked/products/:categoryId/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.getLinkedProducts
    );

    app.get(
        version + categoriesModule + '/list',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.getCategoriesListing
    );

    app.post(
        version + categoriesModule + '/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.getCategoriesList
    );

    app.post(
        version + productsModule + '/upload/image',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantTypeImageUpload.array('image', 1),
        merchantController.uploadProductImage
    );

    app.post(
        version + productsModule + 'admin/upload/image',
        passport.isAuthenticatedAdmin,
        globalLib.fetchIPAdress,
        merchantTypeImageUpload.array('image', 1),
        merchantController.uploadProductImage
    );

    app.post(
        version + productsModule + '/add',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.addProductValidate,
        globalLib.fetchIPAdress,
        merchantController.addProduct
    );

    app.post(
        version + productsModule + '/edit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.editProductValidate,
        globalLib.fetchIPAdress,
        merchantController.editProduct
    );

    app.post(
        version + productsModule + '/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.getProductsList
    );

    app.get(
        version + productsModule + '/fetch/:productId',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.editProductValidate,
        globalLib.fetchIPAdress,
        merchantController.getProductById
    );

    app.get(
        version + productsModule + '/delete/:productId',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.editProductValidate,
        globalLib.fetchIPAdress,
        merchantController.deleteProduct
    );

    app.post(
        version + promotionsModule + '/add',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.addPromotionValidate,
        globalLib.fetchIPAdress,
        merchantController.addPromotion
    );

    app.get(
        version + promotionsModule + '/delete/:promotionId',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.deletePromotion
    );

    app.post(
        version + promotionsModule + '/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.getPromotionsList
    );

    app.get(
        version + productsModule + '/fetch/categories/promotions',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.getCategoryAndPromotionList
    );

    app.get(
        version + '/merchant/get/banks',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.getMerchantBanks
    );

    app.post(
        version + '/merchant/add/bankInfo',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantMiddleware.merchantBankInfoValidate,
        merchantController.fetchMerchantAddress,
        merchantController.isMerchantConnectedAccountExits,
        merchantController.uploadMerchantVerificationDocuments,
        stripeMoverController.getBankToken,
        merchantController.createMerchantConnectedAccount,
        stripeMoverController.addBankAccountToConnectedAccountMerchant,
        merchantController.addMerchantBankInfo
    );

    app.post(
        version + '/merchant/add/additional-bankInfo',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantMiddleware.merchantBankAdditionalInfoValidate,
        merchantController.isValidPostalCode,
        merchantController.isMerchantConnectedAccountExitsOrNot,
        merchantController.uploadMerchantDocuments,
        merchantController.createStripePerson,
        merchantController.updateConnectedAccount,
        merchantController.addMerchantAdditionalBankInfo
    );

    app.post(
        version + '/upload/verification/document/image',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        verificationDocumentsImageUpload.array('image', 1),
        merchantController.uploadVerificationDocumentImage
    );

    app.post(
        version + '/merchant/update/verification/document',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.updateVerificationDocumentsValidate,
        globalLib.fetchIPAdress,
        merchantController.updateVerificationDocuments
    );

    app.post(
        version + '/merchant/update/hygene/document',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        merchantMiddleware.updateHygeneDocumentsValidate,
        globalLib.fetchIPAdress,
        merchantController.updateHygieneDocuments
    );

    app.post(
        version + productsModule + '/bulkUpload',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantMiddleware.addProductsBulkValidate,
        merchantController.addProductsBulk
    );

    app.get(
        version + productsModule + '/fetch-catalouge-images',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantController.getCatalougeImagesMethod
    );

    app.post(
        version + '/web-banner/list',
        passport.isAuthenticatedAdmin,
        merchantController.getWebBannerList
    );

    app.post(
        version + '/web-banner/add',
        passport.isAuthenticatedAdmin,
        merchantMiddleware.validatedAddWebBanner,
        merchantController.addWebBanner
    );

    app.post(
        version + '/web-banner/toggle',
        passport.isAuthenticatedAdmin,
        merchantMiddleware.validateWebBannerId,
        merchantController.toggleWebBanner
    );

    app.post(
        version + '/web-banner/delete',
        passport.isAuthenticatedAdmin,
        merchantMiddleware.validateWebBannerId,
        merchantController.deleteWebBanner
    );

    app.get(
        version + '/web-banner/:webBannerId',
        passport.isAuthenticatedAdmin,
        merchantController.getWebBannerDetail
    );

};
