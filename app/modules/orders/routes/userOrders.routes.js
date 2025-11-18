/**
 * Created by Majid on 5/22/2018.
 */
const userOrdersController = require('../controllers/userOrders.controller'),
    userOrdersMiddleware = require('../middlewares/userOrders.middleware'),
    passport = require('../../../../config/passport'),
    globalLib = require('../../globals/global.library'),
    orderHelper = require('../controllers/helpers/orders.helper');

let userOrdersModule = '/user/orders';

module.exports = (app, version) => {

    app.get(
        version + userOrdersModule + '/fetch/package/sizes',
        passport.isAuthenticated,
        passport.isAuthorized(['user', 'merchant']),
        globalLib.fetchIPAdress,
        orderHelper.fetchAdminSettings,
        userOrdersController.isUserPaymentMethod,
        userOrdersController.getPackageSizes
    );
    //deprecated
    app.post(
        version + userOrdersModule + '/custom/pickup',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.customPickUpValidate,
        globalLib.fetchIPAdress,
        orderHelper.fetchAdminSettings,
        userOrdersController.checkRoute,
        userOrdersController.customPickUp
    );

    app.post(
        version + userOrdersModule + '/custom/pickup/order',
        passport.isAuthenticated,
        passport.isAuthorized(['user', 'merchant']),
        userOrdersMiddleware.customPickUpValidate,
        globalLib.fetchIPAdress,
        orderHelper.fetchAdminSettings,
        userOrdersController.checkRoute,
        userOrdersController.isUserPaymentMethodExists,
        userOrdersController.customPickUpOrder,
        userOrdersController.stripCreateUserTransection
    );

    app.post(
        version + userOrdersModule + '/checkout',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        orderHelper.validateOrderDetails,
        orderHelper.isOrderDetailsExists,
        orderHelper.checkMerchantTimings, // TODO : Change Merchant timings according to new merchant Timing Structure.
        orderHelper.fetchAdminSettings,
        orderHelper.addRangesDeliveryCharges,
        orderHelper.fetchDefaultDeliveryAddress,
        globalLib.fetchIPAdress,
        orderHelper.isUserAddressesExists,
        orderHelper.checkAgeRestriction,
        userOrdersController.isPromoCodeApplied,
        userOrdersController.checkoutOrder
    );

    app.post(
        version + userOrdersModule + '/confirm',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.validateOrderIdParams,
        orderHelper.isOrderExists,
        orderHelper.checkMerchantTimings,
        orderHelper.isAuthorizedUser,
        orderHelper.isOrderPreConfirm,
        orderHelper.isDeliveryAddressExists,
        globalLib.fetchIPAdress,
        userOrdersController.makeTransaction,
        userOrdersController.confirmOrder
    );

    app.put(
        version + userOrdersModule + '/update/instructions',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.validateOrderIdParams,
        userOrdersMiddleware.validateProductIdParams,
        orderHelper.isOrderExists,
        orderHelper.isAuthorizedUser,
        orderHelper.isOrderPreConfirm,
        globalLib.fetchIPAdress,
        userOrdersController.updateInstructions
    );

    app.delete(
        version + userOrdersModule + '/remove/product',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.validateOrderIdParams,
        userOrdersMiddleware.validateProductIdParams,
        orderHelper.isOrderExists,
        orderHelper.isProductExistsInOrder,
        orderHelper.isAuthorizedUser,
        orderHelper.isOrderPreConfirm,
        orderHelper.fetchAdminSettings,
        orderHelper.addRangesDeliveryCharges,
        globalLib.fetchIPAdress,
        userOrdersController.removeProductFromOrder
    );

    app.post(
        version + userOrdersModule + '/fetch/instructions',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.validateOrderIdParams,
        userOrdersMiddleware.validateProductIdParams,
        orderHelper.isOrderExists,
        orderHelper.isProductExistsInOrder,
        orderHelper.isAuthorizedUser,
        globalLib.fetchIPAdress,
        userOrdersController.fetchInstructions
    );

    app.put(
        version + userOrdersModule + '/update/address',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.validateOrderIdParams,
        orderHelper.isOrderExists,
        orderHelper.isAuthorizedUser,
        orderHelper.isOrderPreConfirm,
        orderHelper.isValidDeliveryAddress,
        orderHelper.fetchAdminSettings,
        globalLib.fetchIPAdress,
        userOrdersController.updateDeliveryAddressOfOrder
    );

    app.get(
        version + userOrdersModule + '/list/fetch',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        globalLib.fetchIPAdress,
        userOrdersController.fetchOrdersList
    );

    app.get(
        version + userOrdersModule + '/:orderId/details',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        orderHelper.isOrderExists,
        orderHelper.getSettings,
        globalLib.fetchIPAdress,
        orderHelper.isStripeCustomerExists,
        orderHelper.stripeCustomer,
        userOrdersController.fetchOrdersDetails
    );

    app.post(
        version + userOrdersModule + '/rate',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.validateRateParams,
        orderHelper.isOrderExists,
        orderHelper.isAuthorizedUser,
        orderHelper.isRateOrderAllowed,
        globalLib.fetchIPAdress,
        // orderHelper.fetchStripeCustomerId,
        // userOrdersController.giverTipToDriverMethod,
        userOrdersController.rateOrder
    );

    app.post(
        version + userOrdersModule + '/rate/v2',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.validateRateParams,
        orderHelper.isOrderExists,
        orderHelper.isAuthorizedUser,
        orderHelper.isRateOrderAllowed,
        globalLib.fetchIPAdress,
        // orderHelper.fetchStripeCustomerId,
        // userOrdersController.giverTipToDriverMethod,
        userOrdersController.rateOrder
    );

    app.get(
        version + userOrdersModule + '/unRated',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        globalLib.fetchIPAdress,
        userOrdersController.fetchUnRatedOrders
    );

    app.get(
        version + userOrdersModule + '/:orderId/rate/dismiss',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        orderHelper.isOrderExists,
        globalLib.fetchIPAdress,
        userOrdersController.orderRateDismiss
    );

    app.post(
        version + userOrdersModule + '/calculations',
        // passport.isAuthenticated,
        // passport.isAuthorized('user'),
        globalLib.fetchIPAdress,
        userOrdersMiddleware.validateOrderCalculations,
        userOrdersController.isValidProducts,
        orderHelper.fetchAdminSettings,
        userOrdersController.isPromoCodeApplied,
        userOrdersController.isPaymentMethodExists,
        userOrdersController.isDefaultAddressSelected,
        userOrdersController.isProductDetailsExists,
        // orderHelper.fetchSelectedDeliveryAddress,
        userOrdersController.getOrderCalculations
    );

    app.post(
        version + userOrdersModule + '/post-order',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        globalLib.fetchIPAdress,
        userOrdersMiddleware.validateOrderPostParams,
        userOrdersController.isValidProducts,
        // userOrdersController.isPreOrderExist,
        userOrdersController.isProductDetailsExists,
        // orderHelper.checkMerchantsTimingMethod,
        orderHelper.fetchAdminSettings,
        orderHelper.addRangesDeliveryCharges,
        // orderHelper.fetchSelectedDeliveryAddress,
        userOrdersController.isDefaultAddressSelected,
        orderHelper.isUserAddressesExists,
        orderHelper.checkAgeRestriction,
        userOrdersController.isPromoCodeApplied,
        userOrdersController.isUserPaymentMethodExists,
        userOrdersController.isYourCurrentCityExist,
        userOrdersController.orderPostMethod,
        userOrdersController.manageStockAvailabilityMethod,
        userOrdersController.stripCreateUserTransection
    );

    app.get(
        version + '/fetch/google-direction-api-data',
        passport.isAuthenticated,
        passport.isAuthorized(['user', 'merchant']),
        globalLib.fetchIPAdress,
        userOrdersController.fetchGoogleResponseMethod
    );

    app.post(
        version + userOrdersModule + '/pre-order-check',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        globalLib.fetchIPAdress,
        userOrdersMiddleware.validatePreOrderPostParams,
        userOrdersMiddleware.checkMerchantCount,
        orderHelper.checkMerchantsPreOrderTimingMethod,
        userOrdersController.sendPreOrderCheckResponse
    );

    app.post(
        version + userOrdersModule + '/cancel-order',
        passport.isAuthenticated,
        passport.isAuthorized('user'),
        userOrdersMiddleware.validateOrderIdParams,
        orderHelper.canCancelOrder,
        userOrdersController.cancelOrder
    );
};