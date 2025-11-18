/**
 * Created by Majid on 5/9/2018.
 */
const merchantController = require('./merchantTypes.controller'),
    merchantMiddleware = require('./merchantTypes.middleware'),
    passport = require('../../../../config/passport'),
    multer = require('../../../../config/multer'),
    merchantTypeImageUpload = multer.upload(config.aws.s3.merchantTypeLargeResizeDirectory);

module.exports = (app, version) => {

    app.post(
        version + '/admin/upload/merchantType/image',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        merchantTypeImageUpload.array('image', 1),
        merchantController.uploadMerchantTypeImage
    );

    app.post(
        version + '/admin/add/merchantType',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        merchantMiddleware.addMerchantTypeValidate,
        merchantController.addMerchantType
    );

    app.post(
        version + '/admin/edit/merchantType',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        merchantMiddleware.editMerchantTypeValidate,
        merchantController.editMerchantType
    );

    app.post(
        version + '/admin/merchantTypes/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        merchantController.getMerchantTypes
    );
};
