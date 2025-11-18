/**
 * Created by Beelal on 04/16/2018.
 */
const controller = require('./sp.controller'),
    middleware = require('./sp.middleware'),
    passport = require('../../../../config/passport'),
    commonLib = require('../../globals/global.library');
module.exports = (app, version) => {

    app.post(version + '/admin/sp/getAllSp/:offset/:limit',
        passport.isAuthenticated,
        middleware.getAllSpParams, commonLib.fetchIPAdress,
        controller.getAllSp
    );

    app.get(version + '/admin/sp/getSpDetails/:spId',
        passport.isAuthenticated, commonLib.fetchIPAdress,
        controller.getSpDetails
    );

    app.post(version + '/admin/sp/updateSpStatus',
        passport.isAuthenticated,
        middleware.updateSpStatusParams, commonLib.fetchIPAdress,
        controller.updateSpStatus
    );
    app.get(version + '/admin/sp/reports',
        passport.isAuthenticatedAdmin,commonLib.fetchIPAdress,
        controller.getSpReports
    );
    app.post(version + '/admin/sp/getSpReportDetails',
        passport.isAuthenticatedAdmin,
        commonLib.fetchIPAdress,
        middleware.getSpReportsParam,
        controller.getSpReportDetails
    );
    app.post(version + '/admin/sp/getBackupDrivers',
        passport.isAuthenticatedAdmin,commonLib.fetchIPAdress,
        middleware.getBackupDriversParam,
        controller.getBackupDrivers
    );
    app.post(version + '/admin/sp/exportSPCSV',
        passport.isAuthenticatedAdmin,commonLib.fetchIPAdress,
        controller.getSPCSV
    );


};