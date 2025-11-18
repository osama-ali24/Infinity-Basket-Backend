/**
 * Created by Mushahid on 07/04/2018.
 */

const // passport = require('passport'),
    // winston = require('winston'),
    _ = require('lodash'),
    moment = require('moment'),
    asyncLib = require('async'),
    responseModule = require('../../../../config/response'),
    logController = require('../../logger/controller/logging.controller'),
    globalLib = require('../../globals/global.library'),
    jsonKeys = require('../../socketIo/socket_keys.json'),
    stripeLibrary = require('../../stripe/stripe.library'),
    mongoose = require('mongoose'),
    // packageSizes = mongoose.model('packageSizes'),
    orders = mongoose.model('orders'),
    orderNotifications = mongoose.model('orderNotifications'),
    stripeConnectedAccounts = mongoose.model('stripeConnectedAccounts'),
    ratings = mongoose.model('ratings'),
    // settings = mongoose.model('settings'),
    accounts = mongoose.model('accounts');


let fetchOrderList = (req, res, next) => {
    let offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 10,
        status = _.trim(req.body.status);

    let orderStatus = 0;
    if (status === 'assigned') {
        orderStatus = 4;
    } else if (status === 'unassigned') {
        orderStatus = { $in: [13, 1, 2, 3] };
    } else if (status === 'complete') {
        orderStatus = { $in: [7, 15] };
    } else if (status === 'cancelled') {
        orderStatus = {$in: [9, 16, 8, 10, 11]};
    }

    let filters = {
            status: orderStatus,
        },
        fields = {
            orderId: 1,
            status: 1,
            type: 1,
            statusText: 1,
            orderDateTimes: 1,
            amounts: 1,
            isOrderAccepted: 1
        },
        totalRecords = 0,
        ordersFoundArray = [];

    asyncLib.parallel([
        totalRecordsCb => {
            return orders.count(filters).then(count => {
                totalRecords = count;
                return totalRecordsCb();
            }).catch(err => {
                return totalRecordsCb(err);
            });
        },
        ordersCb => {
            return orders.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).populate('merchantId').lean()
                .then(ordersFound => {
                    ordersFound.forEach(order => {
                        order.orderDateTime = order.orderDateTimes.orderDate;
                        order.merchant = order.merchantId ? order.merchantId.merchantData : '';
                        order.totalAmount = order.amounts.totalAmount;
                        order.type = order.type;
                        delete order.orderDateTimes;
                        delete order.merchantId;
                        delete order.amounts;
                    });
                    ordersFoundArray = ordersFound;
                    return ordersCb();
                }).catch(err => {
                    ordersCb(err);
                });
        }
    ], err => {
        if (err) {
            logController.createLog('error', 'high', 'Fetching order list.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: 33007 });
        }
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Orders listing fetched successfully.',
            data: {
                orders: ordersFoundArray,
                totalRecords

            }
        });
    });

};

let fetchOrderDetails = async (req, res, next) => {

    const orderId = _.trim(req.params.orderId);

    let fields = {
        orderId: 1,
        status: 1,
        type: 1,
        statusText: 1,
        userId: 1,
        orderDateTimes: 1,
        amounts: 1,
        isRatedByUser: 1,
        deliveryAddress: 1,
        isDeliveryFree: 1,
        products: 1,
        orderNote: 1,
        deliveryType: 1,
        items: 1,
        pickUpAddress: 1,
        isPickUpFargile: 1,
        isVendorOrdered: 1,
        receiptURL: 1,
        distance: 1,
        isOrderAccepted: 1,
        spId: 1,
        isChangeRequired: 1,
        changeType: 1,
        paymentMethod: 1
    };

    let filterRating = {
        orderId: orderId
    };
    // let settingsFound = await settings.findOne({ deliverBaseCharges: 1 }).lean();

    return orders.findOne({ _id: orderId }, fields).populate('userId products.merchantId spId packageSizeId').lean().then(orderFound => {
        if (orderFound) {
            let merchantArray = [],
                appChargesAmount = 0;
            if (orderFound.isVendorOrdered === true) {
                orderFound.user = {
                    name: orderFound.userId.merchantData.name || '',
                    email: orderFound.userId.email,
                    phoneNumber: orderFound.userId.merchantData.phoneNumber || '',
                    profileImage: orderFound.userId.merchantData.image,
                    userId: (orderFound.userId === null) ? '' : orderFound.userId._id
                };
            } else {
                orderFound.user = {
                    name: orderFound.userId.userData.firstName + ' ' + orderFound.userId.userData.lastName,
                    email: orderFound.userId.email,
                    phoneNumber: orderFound.userId.userData.phoneNumber,
                    profileImage: orderFound.userId.userData.profileImage,
                    userId: (orderFound.userId === null) ? '' : orderFound.userId._id
                };
            }
            if (orderFound && orderFound.products && orderFound.products.length) {
                orderFound.products.forEach(element => {
                    let merchantExists = _.find(merchantArray, { merchantId: element.merchantId._id });
                    if (!merchantExists) {
                        merchantArray.push({
                            name: element.merchantId && element.merchantId.merchantData.name || '',
                            email: element.merchantId && element.merchantId.email || '',
                            phoneNumber: element.merchantId && element.merchantId.merchantData.phoneNumber || '',
                            profileImage: element.merchantId && element.merchantId.merchantData.image || '',
                            merchantId: element.merchantId && element.merchantId._id || ''
                        });
                    }
                    // delete element.merchantId;
                    element.merchantId = element.merchantId._id;
                });

                orderFound.amounts.merchantPricing.forEach(element => {
                    appChargesAmount = appChargesAmount + element.appChargesAmount;
                });
            }
            if (parseInt(orderFound.deliveryType) === 1) {
                if (parseInt(orderFound.status) === 3) {
                    orderFound.statusText = 'Ready For Pickup';
                }
            }
            orderFound.rider = {
                name: (orderFound.spId === null) ? '' : orderFound.spId.spData.firstName + ' ' + orderFound.spId.spData.lastName,
                email: (orderFound.spId === null) ? '' : orderFound.spId.email,
                phoneNumber: (orderFound.spId === null) ? '' : orderFound.spId.spData.phoneNumber,
                profileImage: (orderFound.spId === null) ? '' : orderFound.spId.spData.image,
                spId: (orderFound.spId === null) ? '' : orderFound.spId.spData._id
            };
            orderFound.orderDateTime = orderFound.orderDateTimes.orderDate;
            orderFound.merchant = merchantArray;
            orderFound.deliveryAddress = orderFound.deliveryAddress.address;
            if (orderFound.type === 1) {
                let orderMerchantAmount = 0;
                orderFound.amounts.merchantPricing.forEach(function(merchantPrice) {
                    orderMerchantAmount = orderMerchantAmount + merchantPrice.orderAmount;
                });

                orderFound.orderAmount = parseFloat(orderMerchantAmount.toFixed(2));
                // orderFound.orderAmount = orderFound.amounts.orderAmount;
                orderFound.appChargesAmount = appChargesAmount;
                orderFound.deliveryAmount = orderFound.amounts.deliveryAmount - orderFound.amounts.deliveryAppChargesAmount;
                orderFound.deliveryAppChargesAmount = orderFound.amounts.deliveryAppChargesAmount;
                orderFound.totalAmount = orderFound.amounts.totalAmount;
                orderFound.vatAmount = orderFound.amounts.vatCharges;
                orderFound.promoCodeDiscount = orderFound.amounts.promoCodeDiscount;
            } else if (orderFound.type === 2) {
                // orderFound.orderAmount = orderFound.amounts.orderAmount - appChargesAmount;
                // orderFound.appChargesAmount = appChargesAmount;
                orderFound.deliveryAmount = orderFound.amounts.totalAmount;
                orderFound.deliveryAppChargesAmount = orderFound.amounts.deliveryAppChargesAmount;
                orderFound.totalAmount = orderFound.amounts.totalAmount;
                orderFound.vatAmount = orderFound.amounts.vatCharges;
                orderFound.appChargesAmount = orderFound.amounts.appChargesAmount;
                orderFound.promoCodeDiscount = orderFound.amounts.promoCodeDiscount;
                orderFound.distance = orderFound.distance;
            }

            orderFound.promoCodeId = orderFound.amounts.promoCodeId;
            orderFound.paymentMethod = orderFound.paymentMethod || 1;
            orderFound.promoType = orderFound.amounts.promoType;
            orderFound.driverTipAmount = orderFound.amounts && orderFound.amounts.driverTipAmount ? (orderFound.amounts.driverTipAmount + orderFound.amounts.driverTipAmount * 0.052) : 0;
            orderFound.type = orderFound.type;
            orderFound.isChangeRequired = orderFound.isChangeRequired || false;
            orderFound.changeType = orderFound.changeType || 0;
            delete orderFound.userId;
            // delete orderFound.merchantId;
            delete orderFound.spId;
            delete orderFound.orderDateTimes;
            delete orderFound.amounts;

            if (orderFound._id) {
                filterRating.orderId = orderFound._id;
            }
            let ratingFounds = null;
            ratings.find(filterRating).then(ratingFound => {
                ratingFounds = ratingFound;
                return orderNotifications.findOne({
                    orderId: orderId,
                    orderStatus: 13,
                    isRead: false
                });
            }).then(notificationFound => {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Orders details fetched successfully.',
                    data: {
                        order: orderFound,
                        notification: notificationFound,
                        ratings: ratingFounds
                    }
                });
            }).catch(err => {
                logController.createLog('error', 'high', 'Fetching order details.', 'merchant', req.user._id, { err }, req.clientIp);
                return next({ msgCode: err.msgCode || 33008 });
            });

        } else {
            throw { msgCode: 33001 };
        }
    }).catch(err => {
        console.log(err);
        logController.createLog('error', 'high', 'Fetching order details.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 33008 });
    });

};

let getNotifications = (req, res, next) => {

    let offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20;

    asyncLib.parallel([
        (newNotificationsCb) => {
            return orderNotifications.count({ orderStatus: { $in: [13, 14] }, isRead: false }).then(notificationsFound => {
                return newNotificationsCb(null, notificationsFound);
            }).catch(err => {
                return newNotificationsCb(err);
            });
        },
        (totalNotificationsCb) => {
            return orderNotifications.count({ orderStatus: { $in: [13, 14] } }).then(notificationsFound => {
                return totalNotificationsCb(null, notificationsFound);
            }).catch(err => {
                return totalNotificationsCb(err);
            });
        },
        (notificationsCb) => {
            return orderNotifications.aggregate([{
                    $match: {
                        orderStatus: { $in: [13, 14] }
                    }
                },
                {
                    $sort: {
                        createdAt: -1,
                        // isRead: 1
                    }
                },
                {
                    $skip: offset
                },
                {
                    $limit: limit
                },
                {
                    $lookup: {
                        from: 'orders',
                        localField: 'orderId',
                        foreignField: '_id',
                        as: 'orderDetails'
                    }
                },
                {
                    $unwind: '$orderDetails'
                },
                {
                    $lookup: {
                        from: 'accounts',
                        localField: 'orderDetails.userId',
                        foreignField: '_id',
                        as: 'userDetails'
                    }
                },
                {
                    $unwind: '$userDetails'
                },
                {
                    $project: {
                        merchant: { $concat: ['$userDetails.userData.firstName', ' ', '$userDetails.userData.lastName'] },
                        time: '$createdAt',
                        orderStatus: 1,
                        orderStatusText: 1,
                        orderId: 1
                    }
                }
            ]).then(notificationsFound => {
                return notificationsCb(null, notificationsFound);
            }).catch(err => {
                return notificationsCb(err);
            });
        }, (readCb) => {
            return orderNotifications.update({ orderStatus: { $in: [13, 14] }, isRead: false }, { $set: { isRead: true } }, { multi: true }).then(notificationsFound => {
                return readCb(null, notificationsFound);
            }).catch(err => {
                return readCb(err);
            });
        }
    ], (err, result) => {
        if (err) {
            return next({ msgCode: err.msgCode || 33011 });
        }

        result[2].forEach((notification, index) => {
            notification.time = moment(notification.time).fromNow();
        });

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Orders notifications list fetched successfully.',
            data: {
                newNotificationsCount: result[0],
                totalNotifications: result[1],
                notifications: result[2]
            }
        });
    });

};

let isSpConnectedAccountExist = async (req, res, next) => {
    req.connectedAccountId = await stripeConnectedAccounts.findOne({ accountId: req.body.spId });
    return next();
};

let assignOrderToRider = (req, res, next) => {
    const orderId = _.trim(req.body.orderId),
        spId = _.trim(req.body.spId);

    let updateFields = {
        status: 4,
        statusText: config.orderStatuses[4],
        spId: spId,
        spConnectedAccountId: req.connectedAccountId && req.connectedAccountId.connectedAccountId || ''
    };

    return orders.findOne({ _id: orderId }).then(orderFound => {
        if (orderFound) {
            if (orderFound.status == 13 || orderFound.status == 9) {

                return orders.findOneAndUpdate({ _id: orderId }, updateFields, { new: true }).populate('spId');

            } else {
                throw { msgCode: 3319 };
            }

        } else {
            throw { msgCode: 3317 };
        }
    }).then(orderAccepted => {
        if (orderAccepted) {
            let notificationMessageToUser = 'Your order has been assigned to your driver ' + orderAccepted.spId.spData.firstName + ' ' + orderAccepted.spId.spData.lastName,
                notificationMessageToSp = 'Admin assigned you a new order.',
                notificationDataUser = {
                    orderId: orderAccepted._id,
                    type: orderAccepted.type,
                    message: notificationMessageToUser,
                    status: orderAccepted.status,
                    statusText: orderAccepted.statusText,
                    spId: orderAccepted.spId._id,
                    spName: orderAccepted.spId.spData.firstName + ' ' + orderAccepted.spId.spData.lastName + ' (Driver)',
                    orderDate: orderAccepted.orderDateTimes.orderDate
                },
                notificationDataSp = {
                    orderId: orderAccepted._id,
                    type: orderAccepted.type,
                    message: notificationMessageToSp,
                    status: orderAccepted.status,
                    statusText: orderAccepted.statusText,
                    spId: orderAccepted.spId._id,
                    spName: orderAccepted.spId.spData.firstName + ' ' + orderAccepted.spId.spData.lastName + ' (Driver)',
                    orderDate: orderAccepted.orderDateTimes.orderDate
                };
            globalLib.sendSocketDataAndNotification(jsonKeys.orderAssignedByAdmin, null, orderAccepted.spId._id, 'sp', notificationMessageToSp, notificationDataSp, notificationDataSp);
            globalLib.sendSocketDataAndNotification(jsonKeys.spOrderAccept, null, orderAccepted.userId, 'user', notificationMessageToUser, notificationDataUser, notificationDataUser);
            accounts.findOneAndUpdate({ _id: orderAccepted.spId._id }, { $inc: { 'spData.currentOrders': 1 } }).exec();
            responseModule.successResponse(res, {
                success: 1,
                message: 'Order assigned to driver successfully.',
                data: {}
            });
        } else {
            throw { msgCode: 33005 };
        }
    }).catch(err => {
        console.log(err);
        logController.createLog('error', 'high', 'Accept order sp.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 33005 });
    });

};

let cancelOrder = (req, res, next) => {
    const orderId = _.trim(req.params.orderId);

    let updateFields = {
            status: config.orderStatusesNumbers[16],
            statusText: config.orderStatuses[16],
            'products.$[].status': 16,
            'products.$[].statusText': config.orderStatuses[16],
            'orderCancellation.dateTime': moment().unix(),
            'orderCancellation.by': 'Admin'
        },
        notificationMessage = '',
        notificationData = {};


    return orders.findOneAndUpdate({ _id: orderId }, updateFields, { new: true }).then(orderUpdated => {
        if (orderUpdated) {
            notificationMessage = `Your Order ${orderUpdated.orderId} has been cancelled.`;
            notificationData = {
                orderId: req.orderDetails._id,
                type: req.orderDetails.type,
                message: notificationMessage,
                spName: 'Admin',
                orderDate: orderUpdated.orderDateTimes.orderDate,
                status: orderUpdated.status,
                statusText: orderUpdated.statusText
            };

            globalLib.sendSocketDataAndNotification(jsonKeys.spOrderCancelled, null, orderUpdated.userId, 'user', notificationMessage, notificationData, notificationData);
            if (orderUpdated.type === 1) {
                new orderNotifications({
                    orderId: req.orderDetails._id,
                    merchantId: req.orderDetails.merchantId._id,
                    deviceType: '',
                    deviceToken: '',
                    orderStatus: config.orderStatusesNumbers[16],
                    orderStatusText: config.orderStatuses[16]
                }).save();
                globalLib.sendSocketDataAndNotification(jsonKeys.orderCancelled, null, orderUpdated.merchantId, 'merchant', notificationMessage, notificationData, notificationData);
            }

            if (orderUpdated.amounts && orderUpdated.amounts.userChargedId) {
                stripeLibrary.cancelTransaction(orderUpdated.amounts.userChargedId);
            }
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Order cancelled successfully.',
                data: {}
            });
        } else {
            throw { msgCode: 32024 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Order Cancel SP.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 32024 });
    });
};

module.exports = {
    fetchOrderList,
    fetchOrderDetails,
    getNotifications,
    assignOrderToRider,
    isSpConnectedAccountExist,
    cancelOrder
};
