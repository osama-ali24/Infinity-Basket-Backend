/**
 * Created by Bilal on 1/16/2018.
 */
const controller = require('./user.controller'),
    middleware = require('./user.middleware'),
    passport = require('../../../../config/passport'),
    commonLib = require('../../globals/global.library');


// User listing
module.exports = (app, version) => {
    app.post(version + '/admin/user/getAllUsers/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        commonLib.fetchIPAdress,
        controller.getAllUsers
    );

    app.post(version + '/admin/user/updateUserStatus',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        middleware.updateUserStatusParams,
        commonLib.fetchIPAdress,
        controller.updateUserStatus
    );

    app.get( version + '/admin/user/getUserDetails/:userId',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        commonLib.fetchIPAdress,
        controller.getUserDetails
    );
};