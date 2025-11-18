/**
 * Created by Majid on 5/9/2018.
 */
const adminLoginController = require('./login.controller'),
    adminLoginMiddleware = require('./login.middleware'),
    passport = require('../../../../config/passport');

module.exports = (app, version) => {
    app.post(
        version + '/admin/logIn',
        adminLoginMiddleware.loginValidate,
        adminLoginController.adminLogInAccount,
        adminLoginController.loginSuccessResponse
    );

    app.post(
        version + '/merchant/logIn',
        adminLoginMiddleware.loginValidate,
        adminLoginController.merchantLogInAccount,
        adminLoginController.registerForPushNotification,
        adminLoginController.loginSuccessResponse
    );

    app.get(
        version + '/admin/merchant/logOut',
        passport.isAuthenticatedAdmin,
        passport.differentiateUserType,
        adminLoginController.logOutAccount
    );

    app.get(
        version + '/admin/current/account',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        passport.differentiateUserType,
        adminLoginController.getCurrentAccount
    );

    app.get(
        version + '/merchant/current/account',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        passport.differentiateUserType,
        adminLoginController.getCurrentAccount
    );

};