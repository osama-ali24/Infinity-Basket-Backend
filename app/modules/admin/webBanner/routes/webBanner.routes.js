/**
 * Created by Mushahid on 06/12/2019.
 */
const webBannerController = require('../controllers/webBanner.controller'),
    webBannerMiddleware = require('../middlewares/webBanner'),
    passport = require('../../../../../config/passport'),
    multer = require('../../../../../config/multer'),
    bannerDirectory = multer.uploadVideo(config.aws.s3.bannerDirectory);

module.exports = (app, version) => {

    app.post(
        version + '/admin/web-banner/list',
        passport.isAuthenticatedAdmin,
        webBannerController.getWebBannerList
    );

    app.post(
        version + '/admin/web-banner/add',
        passport.isAuthenticatedAdmin,
        webBannerMiddleware.validatedAddWebBanner,
        webBannerController.addWebBanner
    );

    app.post(
        version + '/admin/web-banner/toggle',
        passport.isAuthenticatedAdmin,
        webBannerMiddleware.validateWebBannerId,
        webBannerController.toggleWebBanner
    );

    app.post(
        version + '/admin/web-banner/delete',
        passport.isAuthenticatedAdmin,
        webBannerMiddleware.validateWebBannerId,
        webBannerController.deleteWebBanner
    );

    app.get(
        version + '/admin/web-banner/:webBannerId',
        passport.isAuthenticatedAdmin,
        webBannerController.getWebBannerDetail
    );

    app.post(
        version + '/admin/web-banner/video/upload',
        passport.isAuthenticated,
        bannerDirectory.array('video', 1),
        webBannerController.bannerMediaUploaded,
    );

};