/**
 * Created by Mushahid on 07/04/2018.
 */
const adminOrdersController = require('./adminOrders.controller'),
    passport = require('../../../../config/passport'),
    orderHelper = require('../../orders/controllers/helpers/orders.helper'),
    commonLib = require('../../globals/global.library');

let adminOrdersModule = '/admin/orders';

module.exports = (app, version) => {
    app.post(version + adminOrdersModule + '/getOrders/:offset/:limit',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        adminOrdersController.fetchOrderList
    );

    app.get(
        version + adminOrdersModule + '/:orderId/details',
        // passport.isAuthenticated,
        commonLib.fetchIPAdress,
        adminOrdersController.fetchOrderDetails
    );

    app.get(
        version + adminOrdersModule + '/notifications/:offset/:limit',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        adminOrdersController.getNotifications
    );

    app.post(
        version + adminOrdersModule + '/assign',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        adminOrdersController.isSpConnectedAccountExist,
        adminOrdersController.assignOrderToRider
    );

    app.post(
        version + adminOrdersModule + '/:orderId/cancel',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        orderHelper.isOrderExists,
        adminOrdersController.cancelOrder
    );

};