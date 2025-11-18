/**
 * Created by Bilal on 1/19/2018.
 */
const analyticsController = require('./analytics.controller');
const passport = require('../../../../config/passport');
const middleWares = require('../analytics/analytics.middleware');
const commonLib = require('../../globals/global.library');


module.exports = (app, version) => {
    // Get Jobs And User And Helper Analytics
    app.get(
        version + '/admin/analytics',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('admin'),
        analyticsController.getAnalytics
    );

};