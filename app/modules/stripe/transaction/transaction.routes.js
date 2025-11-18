

const passport = require('../../../../config/passport'),
      commonLib = require('../../globals/global.library'),
      transactionController = require('../transaction/transaction.controller');

module.exports = (app, version) => {
    var moduleRoute = '/sp/stripe';
    app.get(
        version + moduleRoute + '/status/:transactionId',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        transactionController.testMethod
    );
};