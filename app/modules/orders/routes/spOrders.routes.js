/**
 * Created by Majid on 5/29/2018.
 */
const spOrdersController = require('../controllers/spOrders.controller'),
    spOrdersMiddleware = require('../middlewares/spOrders.middleware'),
    orderHelper = require('../controllers/helpers/orders.helper'),
    passport = require('../../../../config/passport'),
    globalLib = require('../../globals/global.library'),
    multer = require('../../../../config/multer'),
    receiptUpload = multer.upload(config.aws.s3.receiptLargeResizeDirectory);

let spOrdersModule = '/sp/orders';

module.exports = (app, version) => {

    app.get(
        version + spOrdersModule + '/:orderId/accept',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        //orderHelper.isOrderOpenOrReadyForPickUp,
        orderHelper.getSettings,
        orderHelper.isValidSpForOrderAndTimeout,
        orderHelper.isOrderOpenOrReadyForPickUp,
        orderHelper.isSpConnectedAccountExist,
        spOrdersController.acceptOrder,
        spOrdersController.sendNotifications
    );

    app.get(
        version + spOrdersModule + '/fetch/list',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spOrdersController.fetchOrderList
    );


    app.get(
        version + spOrdersModule + '/:orderId/details',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spOrdersController.fetchOrderDetails
    );

    app.post(
        version + spOrdersModule + '/:orderId/availability',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        spOrdersMiddleware.setOrderProductAvailabilityValidate,
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isValidSpForOrder,
        spOrdersController.setOrderProductAvailability
    );

    app.get(
        version + spOrdersModule + '/:orderId/start',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isValidSpForOrder,
        spOrdersController.startOrderDelivery
    );

    app.get(
        version + spOrdersModule + '/:orderId/start/custom',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isValidSpForOrder,
        spOrdersController.startCustomOrderDelivery
    );

    app.get(
        version + spOrdersModule + '/:orderId/reached',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isValidSpForOrder,
        spOrdersController.orderReachedAtDestination
    );

    app.get(
        version + spOrdersModule + '/:orderId/reached/custom',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isValidSpForOrder,
        spOrdersController.orderReachedAtDestination
    );

    app.post(
        version + spOrdersModule + '/upload/receipt',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        receiptUpload.array('image', 1),
        spOrdersController.uploadReceipt
    );

    app.post(
        version + spOrdersModule + '/:orderId/delivered',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        spOrdersMiddleware.orderDeliveredValidate,
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isValidSpForOrder,
        orderHelper.stripeTransectionMethod,
        spOrdersController.orderDelivered
    );

    app.post(
        version + spOrdersModule + '/:orderId/delivered/custom',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        spOrdersMiddleware.orderDeliveredValidate,
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isValidSpForOrder,
        orderHelper.stripeTransectionCustomOrderMethod,
        spOrdersController.customOrderDelivered
    );

    app.get(
        version + spOrdersModule + '/cancellation/reasons',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spOrdersController.fetchCancellationReasons
    );

    app.post(
        version + spOrdersModule + '/:orderId/cancel',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        spOrdersMiddleware.cancelOrderValidate,
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        orderHelper.isValidSpForOrder,
        spOrdersController.cancelOrder
    );

    app.get(
        version + spOrdersModule + '/fetch/list/:offset/:limit',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spOrdersController.fetchOrderListing
    );

    app.get(
        version + spOrdersModule + '/:orderId/reject',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        orderHelper.isOrderExists,
        // orderHelper.isOrderOpen,
        // orderHelper.isValidSpForOrder,
        spOrdersController.rejectOrder
    );

    app.get(
        version + spOrdersModule + '/latest/request',
        passport.isAuthenticated,
        passport.isAuthorized('sp'),
        globalLib.fetchIPAdress,
        spOrdersController.getLatestJobOffer
    );


};