/**
 * Created by Majid on 5/29/2018.
 */
const merchantOrdersController = require('../controllers/merchantOrders.controller'),
    merchantOrdersMiddleware = require('../middlewares/merchantOrders.middleware'),
    orderHelper = require('../controllers/helpers/orders.helper'),
    passport = require('../../../../config/passport'),
    globalLib = require('../../globals/global.library');

let merchantOrdersModule = '/merchant/orders';

module.exports = (app, version) => {

    app.get(
        version + merchantOrdersModule + '/:orderId/accept',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isOrderTypeNormal,
        orderHelper.isOrderTimeOut,
        orderHelper.isValidMerchantForOrder,
        merchantOrdersController.acceptOrder
    );

    app.post(
        version + merchantOrdersModule + '/fetch/list/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantOrdersController.fetchOrderList
    );

    app.get(
        version + merchantOrdersModule + '/:orderId/details',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantOrdersController.fetchOrderDetails
    );

    app.get(
        version + merchantOrdersModule + '/:orderId/ready',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isOrderTypeNormal,
        orderHelper.isValidMerchantForOrder,
        merchantOrdersController.orderReadyForPickup
    );

    app.get(
        version + merchantOrdersModule + '/:orderId/order-picked',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isOrderTypeNormal,
        orderHelper.isValidMerchantForOrder,
        merchantOrdersController.orderPickedup,
        // merchantOrdersController.stripeTransectionToPickupOrder
    );

    app.get(
        version + merchantOrdersModule + '/notifications/:offset/:limit',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        merchantOrdersController.getNotifications
    );

    app.get(
        version + merchantOrdersModule + '/:orderId/reject',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isOrderTypeNormal,
        // orderHelper.isOrderOpen,
        orderHelper.isValidMerchantForOrder,
        merchantOrdersController.rejectOrder
    );

    app.get(
        version + merchantOrdersModule + '/:orderId/cancel',
        passport.isAuthenticatedAdmin,
        passport.isAuthorized('merchant'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isOrderTypeNormal,
        orderHelper.isValidMerchantForOrder,
        merchantOrdersController.cancelOrder
    );
};