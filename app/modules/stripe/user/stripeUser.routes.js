/**
 * Created by Muhammad Raza
 * on 17/1/2017.
 */

const stripeController = require('./stripeUser.controller'),
    stripeValidation = require('./stripeUser.validation'),
    passport = require('../../../../config/passport'),
    commonLib = require('../../globals/global.library');


module.exports = (app, version) => {
    let moduleName = '/stripe/user/',
        vendorModuleName = '/stripe/vendor/';

    app.get(
        version + moduleName + 'fetch',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        stripeValidation.isStripeCustomerExists,
        commonLib.fetchIPAdress,
        stripeController.stripeCustomer
    );

    app.post(
        version + moduleName + 'card/add', //deprecated
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        stripeValidation.validateStripeCardParams,
        stripeValidation.isStripeCustomerExists,
        stripeController.createStripeCustomer,
        commonLib.fetchIPAdress,
        //commonLib.isValidUKPostalCode,
        stripeController.addNewPaymentCard
    );

    app.post(
        version + moduleName + 'card/add/v2',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        stripeValidation.validateStripeCardParamsV2,
        stripeValidation.isStripeCustomerExists,
        stripeController.createStripeCustomer,
        commonLib.fetchIPAdress,
        //commonLib.isValidUKPostalCode,
        stripeController.addNewPaymentCardV2
    );


    app.post(
        version + moduleName + 'card/default',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        stripeValidation.validateStripeCardId,
        stripeValidation.isStripeCustomerExists,
        stripeValidation.isValidPaymentCardId,
        commonLib.fetchIPAdress,
        stripeController.updateDefaultPaymentCard
    );

    app.post(
        version + moduleName + 'card/default/v2',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        stripeValidation.validateStripeCardId,
        stripeValidation.isStripeCustomerExists,
        stripeValidation.isValidPaymentCardId,
        commonLib.fetchIPAdress,
        stripeController.updateDefaultPaymentCardV2
    );

    app.post(
        version + moduleName + 'card/delete',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        stripeValidation.validateStripeCardId,
        stripeValidation.isStripeCustomerExists,
        stripeValidation.isValidPaymentCardId,
        commonLib.fetchIPAdress,
        stripeController.deletePaymentCard
    );

    app.post(
        version + moduleName + 'card/delete/v2',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        stripeValidation.validateStripeCardId,
        stripeValidation.isStripeCustomerExists,
        stripeValidation.isValidPaymentCardId,
        commonLib.fetchIPAdress,
        stripeController.deletePaymentCardV2
    );

    app.get(
        version + moduleName + 'card/token',
        stripeController.getCardToken
    );

    /************************************************************** Merchant Cards Routs *********************************************/
    app.get(
        version + vendorModuleName + 'fetch',
        passport.isAuthenticated,
        passport.isAuthorized('merchant'),
        stripeValidation.isStripeCustomerExists,
        commonLib.fetchIPAdress,
        stripeController.stripeCustomer
    );

    app.post(
        version + vendorModuleName + 'card/add',
        passport.isAuthenticated,
        passport.isAuthorized('merchant'),
        stripeValidation.validateStripeCardParams,
        stripeValidation.isStripeCustomerExists,
        stripeController.createStripeCustomer,
        commonLib.fetchIPAdress,
        stripeController.addNewPaymentCard
    );

    app.post(
        version + vendorModuleName + 'card/default',
        passport.isAuthenticated,
        passport.isAuthorized('merchant'),
        stripeValidation.validateStripeCardId,
        stripeValidation.isStripeCustomerExists,
        stripeValidation.isValidPaymentCardId,
        commonLib.fetchIPAdress,
        stripeController.updateDefaultPaymentCard
    );

    app.post(
        version + vendorModuleName + 'card/delete',
        passport.isAuthenticated,
        passport.isAuthorized('merchant'),
        stripeValidation.validateStripeCardId,
        stripeValidation.isStripeCustomerExists,
        stripeValidation.isValidPaymentCardId,
        commonLib.fetchIPAdress,
        stripeController.deletePaymentCard
    );

    app.get(
        version + moduleName + 'setup/customer',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        stripeValidation.isStripeCustomerExists,
        stripeController.createStripeCustomer,
        stripeController.paymentIntent

    )
};
