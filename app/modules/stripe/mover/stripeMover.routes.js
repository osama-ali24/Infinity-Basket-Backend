/*
    Programmer: Muhammad Raza
    Date: January 26, 2018.
*/

const passport = require('../../../../config/passport'),
    stripeMoverController = require('./stripeMover.controller'),
    stripeMoverValidation = require('./stripeMover.validation'),
    commonLib = require('../../globals/global.library');

module.exports = (app, version) => {
    let moduleRoute = '/sp/stripe-account/';
    app.get(
        version + moduleRoute + 'create',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        stripeMoverValidation.isStripeConnectAccountExists,
        stripeMoverController.uploadVerificationDocuments,
        stripeMoverController.createConnectedAccount,
        commonLib.fetchIPAdress,
        stripeMoverController.stripeAccountResponse
    );

    app.post(
        version + moduleRoute + 'bank/account/add',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        stripeMoverValidation.isBankTokenProvided,
        stripeMoverValidation.isStripeConnectAccountExists,
        stripeMoverController.uploadVerificationDocuments,
        stripeMoverController.createConnectedAccount,
        commonLib.fetchIPAdress,
        stripeMoverController.addBankAccountToConnectedAccount
    );

    app.post(
        version + moduleRoute + 'token/create',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        stripeMoverController.getBankToken
    );
};
