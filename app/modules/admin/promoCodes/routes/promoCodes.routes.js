const promoCodesMiddleWare = require('../middlewares/promoCodes.middleware'),
    promoCodesController = require('../controllers/promoCodes.controller'),
    promoCodesHelper = require('../controllers/helpers/promoCodes.helper'),
    passport = require('../../../../../config/passport'),
    multer = require('../../../../../config/multer'),
    commonLib = require('../../../globals/global.library'),
    promoImageUpload = multer.upload(config.aws.s3.promoImageDirectory),
    productImageUpload = multer.uploadProductsInCatalouge(config.aws.s3.productCatalougeDirectory);

module.exports = (app, version) => {
    let moduleName = '/admin';
    app.get(
        version + moduleName + '/promoCodes',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesController.fetchPromoCodeListing
    );

    app.post(
        version + moduleName + '/promoCode/create',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesMiddleWare.validatePromoCodeParams,
        promoCodesHelper.isValidPromoCodeDetails,
        promoCodesHelper.isPromoCodeAlreadyActive,
        promoCodesController.addPromoCode
    );

    app.put(
        version + moduleName + '/promoCode/update',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesMiddleWare.validatePromoCodeUpdateParams,
        promoCodesMiddleWare.validatePromoCodeIdParam,
        promoCodesHelper.isPromoCodeExist,
        promoCodesController.updatePromoCode
    );

    app.get(
        version + moduleName + '/promoCode/:promoCodeId',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesController.fetchPromoCodeDetails
    );

    app.delete(
        version + moduleName + '/promoCode/:promoCodeId',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesController.deletePromoCode
    );

    app.post(
        version + moduleName + '/promoCode/image',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoImageUpload.array('image', 1),
        promoCodesController.promoImageMediaUploaded
    );

    app.post(
        version + moduleName + '/promoCode/mobileImage',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoImageUpload.array('image', 1),
        promoCodesController.promoMobileImageMediaUploaded
    );

    app.post(
        version + moduleName + '/multiple-files',
        // passport.isAuthenticated,
        // commonLib.fetchIPAdress,
        productImageUpload.array('image'),
        promoCodesController.uploadMultipleFiles
    );

    app.get(
        version + moduleName + '/mark-archive/:id/:type',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesController.productMarkAsArchive
    );

    app.get(
        version + '/admin/product-catalouge/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        promoCodesController.getProducts
    );

    app.post(
        version + moduleName + '/add-products-in-catalogue',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesMiddleWare.validateProductCatalogueParams,
        promoCodesController.addMultiplesFiles
    );

    app.post(
        version + moduleName + '/add-products-in-catalogue-v2',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesMiddleWare.validateProductCatalogueV2Params,
        promoCodesController.addProductInCatalogueMethod
    );

    app.post(
        version + moduleName + '/edit-products-in-catalogue-v2',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesMiddleWare.validateEditProductCatalogueV2Params,
        promoCodesMiddleWare.validateProductCatalogueV2Params,
        promoCodesController.editProductInCatalogueMethod
    );

    app.get(
        version + moduleName + '/get-product-catalogue-detail',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesMiddleWare.validateEditProductCatalogueV2Params,
        promoCodesController.getProductCatalogueDetail
    );

    app.get(
        version + moduleName + '/get-colors',
        passport.isAuthenticated,
        promoCodesController.getColors
    );

    app.put(
        version + moduleName + '/promoCode/toggle',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        promoCodesMiddleWare.validatePromoCodeIdParam,
        promoCodesHelper.isPromoCodeExist,
        promoCodesController.togglePromoCodeStatus
    );
};