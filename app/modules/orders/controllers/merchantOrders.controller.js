/**
 * Created by Majid on 5/29/2018.
 */

const Accounts = require('twilio/lib/rest/Accounts');

const // passport = require('passport'),
// winston = require('winston'),
    _ = require('lodash'),
    moment = require('moment'),
    asyncLib = require('async'),
    responseModule = require('../../../../config/response'),
    globalLib = require('../../globals/global.library.js'),
    logController = require('../../logger/controller/logging.controller'),
    orderHelper = require('./helpers/orders.helper'),
    jsonKeys = require('../../socketIo/socket_keys.json'),
    mongoose = require('mongoose'),
    stripe = require('stripe')(config.stripe.secretKey),
    stripeLibrary = require('../../stripe/stripe.library'),
    // settings = mongoose.model('settings'),
    // packageSizes = mongoose.model('packageSizes'),
    orders = mongoose.model('orders'),
    ratings = mongoose.model('ratings'),
    accounts = mongoose.model('accounts'),
    orderNotifications = mongoose.model('orderNotifications');


let acceptOrder = (req, res, next) => {

    let updateFields = {},
        notificationKey = '',
        notificationMessage = '',
        notificationData = {},
        findProductDetail = req.orderDetails.products.find(data => {
            return data.merchantId.toString() === req.user._id.toString();
        });

    if (findProductDetail && (findProductDetail.isPreparationTimeRequire || false)) {
        // updateFields.status = 2;
        // updateFields.statusText = config.orderStatuses[2];
        updateFields = {
            status: 2,
            statusText: config.orderStatuses[2],
            'products.$[i].status': 2,
            'products.$[i].statusText': config.orderStatuses[2],
            isOrderAccepted: true
        };
        notificationKey = jsonKeys.merchantOrderAccepted;
        notificationMessage = 'Your order has been accepted by ' + req.user.merchantData.name + ' and is been prepared.';
        notificationData = {
            orderId: req.orderDetails._id,
            type: req.orderDetails.type,
            message: notificationMessage,
            spName: '',
            status: updateFields.status,
            statusText: updateFields.statusText
        };
    } else {
        // updateFields.status = 3;
        // updateFields.statusText = config.orderStatuses[3];
        updateFields = {
            status: 3,
            statusText: config.orderStatuses[3],
            isOrderAccepted: true,
            'products.$[i].status': 3,
            'products.$[i].statusText': config.orderStatuses[3],
            // 'amounts.merchantPricing.$.status': 1
        };
        notificationKey = jsonKeys.merchantOrderAcceptedAndReadyForPickup;

        if (req.orderDetails.deliveryType === 1) {
            notificationMessage = 'Your order is prepared by ' + req.orderDetails.merchantId.merchantData.name + ' and ready for pickup.';
        } else {
            notificationMessage = 'Your order is prepared by ' + req.orderDetails.merchantId.merchantData.name + ' and ready for delivery.';
        }
        notificationData = {
            orderId: req.orderDetails._id,
            type: req.orderDetails.type,
            message: notificationMessage,
            spName: '',
            status: updateFields.status,
            statusText: updateFields.statusText
        };
    }

    orders.findOneAndUpdate({ _id: req.params.orderId }, { $set: updateFields }, { arrayFilters: [{ 'i.merchantId': req.user._id }] }).exec();

    return orders.findOne({ _id: req.params.orderId })
        .populate('userId')
        .populate({ path: 'merchantId', populate: { path: 'merchantData.merchantTypeId', model: 'merchantTypes' } })
        .then(orderAccepted => {
            if (orderAccepted) {
                orderNotifications.findOneAndUpdate({ merchantId: req.user._id, orderId: req.params.orderId }, {
                    $set: {
                        isAccepted: true,
                        isRead: true
                    }
                }).exec();
                notificationData.status = orderAccepted.status;
                notificationData.statusText = orderAccepted.statusText;
                notificationData.orderDate = orderAccepted.orderDateTimes.orderDate;
                if (parseInt(orderAccepted.deliveryType) === 1) {
                    if (parseInt(notificationData.status) === 3) {
                        notificationData.statusText = 'Ready For Pickup';
                    }
                }
                globalLib.sendSocketDataAndNotification(notificationKey, null, orderAccepted.userId._id, 'user', notificationMessage, notificationData, notificationData);
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order accepted successfully.',
                    data: {
                        order: {
                            status: updateFields.status,
                            statusText: updateFields.statusText
                        }
                    }
                });
                return orders.findOneAndUpdate({
                    _id: req.params.orderId,
                    'amounts.merchantPricing.merchantId': req.user._id
                }, {
                    $set: {
                        'amounts.merchantPricing.$.status': 1
                    }
                }, { new: true }).exec();
            } else {
                throw { msgCode: 33005 };
            }
        }).then(orderData => {
            if (orderData && !orderData.isPreparationTimeRequire && orderData.deliveryType === 2) {
                if (orderData && orderData.amounts && orderData.amounts.merchantPricing.length) {
                    if (orderData.amounts.merchantPricing.length === 1) {
                        orders.findOneAndUpdate({ _id: req.params.orderId }, { $set: { isAllMerchantAcceptedOrder: true } }).exec();
                        return orderHelper.searchSpForOrders(orderData);
                    } else {
                        let findMerchatStatus = orderData.products.find(data => {
                            return data.status === 1 || data.status === 2;
                        });
                        if (!findMerchatStatus) {
                            orders.findOneAndUpdate({ _id: req.params.orderId }, { $set: { isAllMerchantAcceptedOrder: true } }).exec();
                            return orderHelper.searchSpForOrders(orderData);
                        }
                    }
                }
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Accept order merchant.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 33005 });
        });
};

let fetchOrderList = (req, res, next) => {
    let offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 10,
        status = req.body.status;

    if ((config.orderStatusesNumbers.indexOf(status) === -1) && (['all', 'inProgress', 'cancelled', 'pending'].indexOf(status) === -1)) { // pending for mobile app
        throw { msgCode: 33006 };
    }

    status = (status === 'all') ? { $nin: [0] } : (status === 'inProgress') ? { $in: [4, 5, 6] } :
        (status === 'cancelled') ? { $in: [8, 9, 10, 11] } : (status === 'pending') ? { $in: [1, 2] } : status;

    if (status === 7) {
        status = { $in: [7, 15] };
    }

    let filters = {
            'products.status': status,
            'products.merchantId': req.user._id,
            type: 1
        },
        fields = {
            orderId: 1,
            status: 1,
            statusText: 1,
            userId: 1,
            orderDateTimes: 1,
            deliveryType: 1,
            amounts: 1,
            spId: 1,
            products: 1
        },
        ordersCount = {
            all: 0,
            pending: 0,
            inPreparation: 0,
            readyForPickUp: 0,
            inProgress: 0,
            delivered: 0,
            cancelled: 0
        },
        totalRecords = 0,
        ordersFoundArray = [];

    asyncLib.parallel([
        allCb => {
            return orders.count({
                'products.status': { $nin: [0] },
                'products.merchantId': req.user._id
            }).then(allCount => {
                ordersCount.all = allCount;
                return allCb();
            }).catch(err => {
                return allCb(err);
            });
        },
        pendingCb => {
            return orders.count({ 'products.status': 1, 'products.merchantId': req.user._id }).then(allCount => {
                ordersCount.pending = allCount;
                return pendingCb();
            }).catch(err => {
                return pendingCb(err);
            });
        },
        inPreparationCb => {
            return orders.count({ 'products.status': 2, 'products.merchantId': req.user._id }).then(allCount => {
                ordersCount.inPreparation = allCount;
                return inPreparationCb();
            }).catch(err => {
                return inPreparationCb(err);
            });
        },
        readyForPickUpCb => {
            return orders.count({ 'products.status': 3, 'products.merchantId': req.user._id }).then(allCount => {
                ordersCount.readyForPickUp = allCount;
                return readyForPickUpCb();
            }).catch(err => {
                return readyForPickUpCb(err);
            });
        },
        inProgressCb => {
            return orders.count({
                'products.status': { $in: [4, 5, 6] },
                'products.merchantId': req.user._id
            }).then(allCount => {
                ordersCount.inProgress = allCount;
                return inProgressCb();
            }).catch(err => {
                return inProgressCb(err);
            });
        },
        deliveredCb => {
            return orders.count({
                'products.status': { $in: [7, 15] },
                'products.merchantId': req.user._id
            }).then(allCount => {
                ordersCount.delivered = allCount;
                return deliveredCb();
            }).catch(err => {
                return deliveredCb(err);
            });
        },
        cancelledCb => {
            return orders.count({
                'products.status': { $in: [8, 9, 10, 11] },
                'products.merchantId': req.user._id
            }).then(allCount => {
                ordersCount.cancelled = allCount;
                return cancelledCb();
            }).catch(err => {
                return cancelledCb(err);
            });
        },
        totalRecordsCb => {
            return orders.count(filters).then(count => {
                totalRecords = count;
                return totalRecordsCb();
            }).catch(err => {
                return totalRecordsCb(err);
            });
        },
        ordersCb => {
            return orders.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).populate('userId spId').lean()
                .then(ordersFound => {
                    ordersFound.forEach(order => {
                        let findAllMerchants = order.amounts.merchantPricing.find(data => {
                                return data.merchantId.toString() === req.user._id.toString();
                            }),
                            totalAmount = 0;
                        if (findAllMerchants) {
                            totalAmount = findAllMerchants && findAllMerchants.totalProductsAmount || 0;
                        }
                        let orderProducts = order.products.filter(data => {
                            return data.merchantId.toString() === (req.user._id).toString();
                        });
                        order.user = (order && order.userId && order.userId.userData && order.userId.userData.firstName) + ' ' + (order && order.userId && order.userId.userData && order.userId.userData.lastName);
                        order.rider = (order.spId === null) ? '' : order.spId.spData.firstName + ' ' + order.spId.spData.lastName;
                        order.orderDateTime = order.orderDateTimes.orderDate;
                        order.totalAmount = totalAmount;
                        order.vatCharges = order.amounts.vatCharges;
                        order.status = orderProducts && orderProducts.length && orderProducts[0].status === 0 ? 1 : orderProducts[0].status;
                        order.statusText = orderProducts && orderProducts.length && orderProducts[0].statusText ? orderProducts[0].statusText : '';

                        if (parseInt(order.deliveryType) === 1) {
                            if (parseInt(orderProducts[0].status) === 3) {
                                order.statusText = 'Ready For Pickup';
                            }
                        }
                        delete order.userId;
                        delete order.spId;
                        delete order.orderDateTimes;
                        delete order.amounts;
                        delete order.products;
                    });
                    ordersFoundArray = ordersFound;
                    return ordersCb();
                }).catch(err => {
                    ordersCb(err);
                });
        }
    ], err => {
        if (err) {
            console.log(err);
            logController.createLog('error', 'high', 'Fetching order list.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: 33007 });
        }
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Orders listing fetched successfully.',
            data: {
                orders: ordersFoundArray,
                totalRecords,
                ordersCount

            }
        });
    });

};

let fetchOrderDetails = async(req, res, next) => {
    const orderId = _.trim(req.params.orderId);

    let fields = {
        orderId: 1,
        status: 1,
        type: 1,
        statusText: 1,
        userId: 1,
        orderDateTimes: 1,
        amounts: 1,
        spId: 1,
        deliveryAddress: 1,
        isDeliveryFree: 1,
        deliveryType: 1,
        products: 1,
        orderNote: 1,
        items: 1,
        pickUpAddress: 1,
        isPickUpFargile: 1,
        isChangeRequired: 1,
        changeType: 1,
        paymentMethod: 1,
        receiptURL: 1
    };
    let getOrderDetail = null,
        ratingFound = [];
    return orders.findOne({
        _id: orderId,
        type: 1
    }, fields).populate('userId spId packageSizeId').lean().then(async orderFound => {
        if (orderFound) {
            orderFound.user = {
                name: (orderFound && orderFound.userId && orderFound.userId.userData && orderFound.userId.userData.firstName) + ' ' + (orderFound && orderFound.userId && orderFound.userId.userData && orderFound.userId.userData.lastName),
                email: (orderFound && orderFound.userId && orderFound.userId.email) || '',
                phoneNumber: (orderFound && orderFound.userId && orderFound.userId.userData && orderFound.userId.userData.phoneNumber) || '',
                profileImage: (orderFound && orderFound.userId && orderFound.userId.userData && orderFound.userId.userData.profileImage) || ''
            };
            orderFound.rider = {
                name: (orderFound.spId === null) ? '' : orderFound.spId.spData.firstName + ' ' + orderFound.spId.spData.lastName,
                email: (orderFound.spId === null) ? '' : orderFound.spId.email,
                phoneNumber: (orderFound.spId === null) ? '' : orderFound.spId.spData.phoneNumber,
                profileImage: (orderFound.spId === null) ? '' : orderFound.spId.spData.profileImage
            };
            let orderProducts = orderFound.products.filter(data => {
                    return data.merchantId.toString() === (req.user._id).toString();
                }),
                vendorProducts = orderFound.amounts.merchantPricing.filter(data => {
                    return data.merchantId.toString() === (req.user._id).toString();
                });
            orderFound.orderDateTime = orderFound.orderDateTimes.orderDate;
            orderFound.deliveryAddress = orderFound.deliveryAddress.address;
            orderFound.orderAmount = orderFound.amounts.orderAmount;
            // orderFound.deliveryAmount = orderFound.amounts.deliveryAmount;
            // orderFound.deliveryAppChargesAmount = orderFound.amounts.deliveryAppChargesAmount;
            orderFound.deliveryAmount = orderFound.amounts.deliveryAmount;
            orderFound.totalAmount = orderFound.amounts.totalAmount;
            orderFound.vatCharges = orderFound.amounts.vatCharges;
            orderFound.promoCodeDiscount = orderFound.amounts.promoCodeDiscount;
            orderFound.promoCodeId = orderFound.amounts.promoCodeId;
            orderFound.promoType = orderFound.amounts.promoType;
            orderFound.changeType = orderFound.changeType || 0;
            orderFound.receiptURL = orderFound.receiptURL || '';
            orderFound.isChangeRequired = orderFound.isChangeRequired || false;


            if (vendorProducts && vendorProducts.length) {
                if (orderFound.isDeliveryFree === true) {
                    orderFound.orderAmount = vendorProducts[0].orderAmount;
                    orderFound.deliveryAmount = vendorProducts[0].deliveryCharges;
                    orderFound.totalAmount = vendorProducts[0].totalProductsAmount;
                    orderFound.appCharges = vendorProducts[0].orderAmount - vendorProducts[0].appChargesAmount;
                    // orderFound.vatCharges = orderFound.amounts.vatCharges;
                    orderFound.promoCodeDiscount = vendorProducts[0].promoDiscount;
                } else {
                    orderFound.orderAmount = vendorProducts[0].orderAmount;
                    orderFound.deliveryAmount = vendorProducts[0].deliveryCharges;
                    orderFound.totalAmount = vendorProducts[0].totalProductsAmount;
                    orderFound.appCharges = vendorProducts[0].orderAmount - vendorProducts[0].appChargesAmount;
                    // orderFound.vatCharges = orderFound.amounts.vatCharges;
                    orderFound.promoCodeDiscount = vendorProducts[0].promoDiscount;
                }
            }
            orderFound.status = orderProducts && orderProducts.length && orderProducts[0].status === 0 ? 1 : orderProducts[0].status;
            orderFound.statusText = orderProducts && orderProducts.length && orderProducts[0].statusText ? orderProducts[0].statusText : '';
            orderFound.products = orderProducts;
            orderFound.deliveryType = orderFound.deliveryType;
            orderFound.paymentMethod = orderFound.paymentMethod || 1;
            if (parseInt(orderFound.deliveryType) === 1) {
                if (parseInt(orderProducts[0].status) === 3) {
                    orderFound.statusText = 'Ready For Pickup';
                }
            }

            delete orderFound.userId;
            delete orderFound.spId;
            delete orderFound.orderDateTimes;
            delete orderFound.amounts;
            getOrderDetail = orderFound;
            ratingFound = await ratings.find({ orderId: orderFound._id }).lean();
            return orderNotifications.findOne({
                orderId: orderId,
                isRead: false
            });
        } else {
            throw { msgCode: 33001 };
        }
    }).then(notificationFound => {
        console.log(getOrderDetail)
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Orders details fetched successfully.',
            data: {
                order: getOrderDetail,
                notification: notificationFound,
                ratings: ratingFound
            }
        });
    }).catch(err => {
        console.log(err);
        logController.createLog('error', 'high', 'Fetching order details.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 33008 });
    });

};

let orderReadyForPickup = (req, res, next) => {

    // if (req.orderDetails.status !== 2) {
    //     return next({ msgCode: 33009 });
    // }

    let updateFields = {},
        notificationKey = '',
        notificationMessage = '',
        notificationData = {};

    updateFields = {
        status: 3,
        statusText: config.orderStatuses[3],
        'products.$[i].status': 3,
        'products.$[i].statusText': config.orderStatuses[3],
    };
    let deliveryType = parseInt(req.orderDetails.deliveryType);
    notificationKey = jsonKeys.merchantOrderAcceptedAndReadyForPickup;
    if (parseInt(deliveryType) === 1) {
        notificationMessage = 'Your order has been prepared by ' + req.user.merchantData.name + ' and is ready for Pick Up.';
    } else if (parseInt(deliveryType) === 2) {
        notificationMessage = 'Your order has been prepared by ' + req.user.merchantData.name + ' and is ready for delivery.';
    }
    notificationData = {
        orderId: req.orderDetails._id,
        type: req.orderDetails.type,
        message: notificationMessage,
        status: updateFields.status,
        statusText: updateFields.statusText,
        spName: ''
    };

    orders.update({ _id: req.params.orderId }, { $set: updateFields }, { arrayFilters: [{ 'i.merchantId': req.user._id }] }).exec();

    return orders.findOne({ _id: req.params.orderId })
        .populate('userId')
        .populate({
            path: 'products.merchantId',
            populate: { path: 'merchantData.merchantTypeId', model: 'merchantTypes' }
        })
        .then(orderAccepted => {
            if (orderAccepted) {
                if (parseInt(orderAccepted.deliveryType) === 1) {
                    if (parseInt(notificationData.status) === 3) {
                        notificationData.statusText = 'Ready For Pickup';
                    }
                }
                orderNotifications.findOneAndUpdate({ merchantId: req.user._id, orderId: req.params.orderId }, {
                    $set: {
                        isAccepted: true,
                        isRead: true
                    }
                }).exec();
                globalLib.sendSocketDataAndNotification(notificationKey, null, orderAccepted.userId._id, 'user', notificationMessage, notificationData, notificationData);
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order status updated to ready for pickup successfully.',
                    data: {}
                });
                if (orderAccepted && orderAccepted.deliveryType === 2 && orderAccepted.amounts && orderAccepted.amounts.merchantPricing.length) {
                    if (orderAccepted.amounts.merchantPricing.length === 1) {
                        orders.findOneAndUpdate({ _id: req.params.orderId }, { $set: { isAllMerchantAcceptedOrder: true } }).exec();
                        return orderHelper.searchSpForOrders(orderAccepted);
                    } else {
                        let findMerchatStatus = orderAccepted.products.find(data => {
                            return data.status === 1 || data.status === 2;
                        });
                        if (!findMerchatStatus) {
                            orders.findOneAndUpdate({ _id: req.params.orderId }, { $set: { isAllMerchantAcceptedOrder: true } }).exec();
                            return orderHelper.searchSpForOrders(orderAccepted);
                        }
                    }
                }
            } else {
                throw { msgCode: 33010 };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Order ready for pickup merchant.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 33010 });
        });

};

let orderPickedup = async(req, res, next) => {

    // if (req.orderDetails.status !== 6) {
    //     return next({ msgCode: 32036 });
    // }

    let updateFields = {},
        notificationKey = '',
        notificationMessage = '',
        notificationData = {};

    updateFields = {
        'products.$[i].status': 15,
        'products.$[i].statusText': config.orderStatuses[15],
    };
    // if (!req.orderDetails.spId || req.orderDetails.spId === null) {
    //     return next({ msgCode: 33015 });
    // }
    notificationKey = jsonKeys.merchantOrderAcceptedAndReadyForPickup;
    notificationMessage = 'Order has been picked up. Thank you for your service. Please come again.';
    notificationData = {
        orderId: req.orderDetails._id,
        type: req.orderDetails.type,
        message: notificationMessage,
        status: updateFields.status,
        statusText: updateFields.statusText,
        spName: ''
    };
    await orders.update({ _id: req.params.orderId }, { $set: updateFields }, { arrayFilters: [{ 'i.merchantId': req.user._id }] }).exec();

    return await orders.findOne({ _id: req.params.orderId })
        .populate('userId')
        .populate({
            path: 'products.merchantId',
            populate: { path: 'merchantData.merchantTypeId', model: 'merchantTypes' }
        })
        .then(orderAccepted => {
            if (orderAccepted) {
                if (parseInt(orderAccepted.deliveryType) === 1) {
                    if (parseInt(notificationData.status) === 3) {
                        notificationData.statusText = 'Ready For Pickup';
                    }
                }
                if (orderAccepted && orderAccepted.amounts && orderAccepted.products && orderAccepted.products.length) {
                    let findAllMerchantOrderPickedUp = orderAccepted.products.find(data => {
                        return parseInt(data.status) !== 15;
                    });
                    if (!findAllMerchantOrderPickedUp) {
                        orders.findOneAndUpdate({ _id: req.params.orderId }, {
                            $set: {
                                status: 15,
                                statusText: config.orderStatuses[15]
                            }
                        }).exec();
                    }
                }
                orderNotifications.findOneAndUpdate({ merchantId: req.user._id, orderId: req.params.orderId }, {
                    $set: {
                        isAccepted: true,
                        isRead: true
                    }
                }).exec();
                globalLib.sendSocketDataAndNotification(notificationKey, null, orderAccepted.userId._id, 'user', notificationMessage, notificationData, notificationData);

                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order status updated to pickedup successfully.',
                    data: {}
                });
            } else {
                throw { msgCode: 33010 };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Order ready for pickup merchant.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 33010 });
        });

};

let getNotifications = (req, res, next) => {
    let offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        merchantId = req.user._id;

    asyncLib.parallel([
        (newNotificationsCb) => {
            return orderNotifications.count({ merchantId: merchantId, isRead: false }).then(notificationsFound => {
                return newNotificationsCb(null, notificationsFound);
            }).catch(err => {
                return newNotificationsCb(err);
            });
        },
        (totalNotificationsCb) => {
            return orderNotifications.count({ merchantId: merchantId }).then(notificationsFound => {
                return totalNotificationsCb(null, notificationsFound);
            }).catch(err => {
                return totalNotificationsCb(err);
            });
        },
        (notificationsCb) => {
            let finalNotificationsArray = [];

            orderNotifications.find({
                merchantId: merchantId,
                isRead: false
            }).populate({
                path: 'orderId',
                model: 'orders',
                select: 'orderStatus orderStatusText orderId _id'
            }).populate({
                path: 'userId',
                model: 'accounts',
                select: 'userData'
            }).skip(offset).limit(limit).then(notificationsFound => {
                notificationsFound.forEach(noti => {
                    if (noti.isAdminSendedNotification) {
                        finalNotificationsArray.push({
                            user: '',
                            time: noti.createdAt,
                            isAdminSendedNotification: true,
                            message: noti.text,
                            _id: noti._id
                        });
                    } else if (!noti.userId) {
                        finalNotificationsArray.push({
                            user: '',
                            time: noti.createdAt,
                            orderStatus: noti.orderStatus,
                            orderStatusText: noti.orderStatusText,
                            orderId: noti.orderId._id,
                            isAdminSendedNotification: false,
                            message: '',
                            _id: noti._id
                        });
                    } else {
                        finalNotificationsArray.push({
                            user: noti.userId ? (noti.userId.userData.firstName + ' ' + noti.userId.userData.lastName) : '',
                            time: noti.createdAt,
                            orderStatus: noti.orderStatus,
                            orderStatusText: noti.orderStatusText,
                            orderId: noti.orderId._id,
                            isAdminSendedNotification: false,
                            message: '',
                            _id: noti._id
                        });
                    }
                });
                finalNotificationsArray = finalNotificationsArray.reverse();
                return notificationsCb(null, finalNotificationsArray);
            });

            // return orderNotifications.aggregate([{
            //     $match: {
            //         merchantId: merchantId,
            //         isRead: false
            //     }
            // },
            //     {
            //         $sort: {
            //             createdAt: -1,
            //         }
            //     },
            //     {
            //         $skip: offset
            //     },
            //     {
            //         $limit: limit
            //     },
            //     {
            //         $lookup: {
            //             from: 'orders',
            //             localField: 'orderId',
            //             foreignField: '_id',
            //             as: 'orderDetails'
            //         }
            //     },
            //     {
            //         $unwind: '$orderDetails'
            //     },
            //     {
            //         $lookup: {
            //             from: 'accounts',
            //             localField: 'orderDetails.userId',
            //             foreignField: '_id',
            //             as: 'userDetails'
            //         }
            //     },
            //     {
            //         $unwind: '$userDetails'
            //     },
            //     {
            //         $project: {
            //             user: {
            //                 $concat: ['$userDetails.userData.firstName', ' ', '$userDetails.userData.lastName']
            //             },
            //             time: '$createdAt',
            //             orderStatus: 1,
            //             orderStatusText: 1,
            //             orderId: 1
            //         }
            // ]).then(notificationsFound => {
            //     return notificationsCb(null, notificationsFound);
            // }).catch(err => {
            //     return notificationsCb(err);
            // });
        }
    ], (err, result) => {
        if (err) {
            return next({ msgCode: err.msgCode || 33011 });
        }

        result[2].forEach((notification, index) => {
            notification.time = moment(notification.time).fromNow();
        });

        console.log(result[0], result[1], result[2]);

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

let rejectOrder = (req, res, next) => {

    let updateFields = {},
        notificationKey = '',
        notificationMessage = '',
        notificationData = {},
        reason = _.trim(req.query.reason) || '';

    updateFields = {
        'products.$[i].status': 11,
        'products.$[i].statusText': config.orderStatuses[11],
        'products.$[i].rejectedReason': reason
    };

    let checkAllOrderStatus = req.orderDetails.products.filter(data => {
        return parseInt(data.status) !== 11;
    });

    console.log('checkAllOrderStatus', checkAllOrderStatus.length);
    if (checkAllOrderStatus && checkAllOrderStatus.length === 1) {
        updateFields.status = 11;
        updateFields.statusText = config.orderStatuses[11];
    }
    notificationKey = jsonKeys.merchantOrderRejected;
    notificationMessage = 'Sorry your order has been rejected by ' + req.user.merchantData.name + '. Please try another vendor. Thank You.';
    notificationData = {
        orderId: req.orderDetails._id,
        type: req.orderDetails.type,
        message: notificationMessage,
        spName: ''
    };

    orders.update({ _id: req.params.orderId }, { $set: updateFields }, { arrayFilters: [{ 'i.merchantId': req.user._id }] }).exec();

    return orders.findOne({ _id: req.params.orderId })
        .populate('userId')
        .populate({
            path: 'products.merchantId',
            populate: { path: 'merchantData.merchantTypeId', model: 'merchantTypes' }
        })
        .then(orderRejected => {
            if (orderRejected) {
                orderNotifications.findOneAndUpdate({ merchantId: req.user._id, orderId: req.params.orderId }, {
                    $set: {
                        isRejected: true,
                        isRead: true
                    }
                }).exec();
                notificationData.status = orderRejected.status;
                notificationData.statusText = orderRejected.statusText;
                notificationData.orderDate = orderRejected.orderDateTimes.orderDate;

                let checkOrderStatus = orderRejected.products.find(data => {
                    return parseInt(data.status) !== 11;
                });

                if (!checkOrderStatus) {
                    updateFields.status = 11;
                    updateFields.statusText = config.orderStatuses[11];
                    orders.findOneAndUpdate({ _id: req.params.orderId }, {
                        $set: {
                            statusText: config.orderStatuses[11],
                            status: 11
                        }
                    }).exec();

                    if (orderRejected.amounts && orderRejected.amounts.userChargedId)
                        stripeLibrary.cancelTransaction(orderRejected.amounts.userChargedId);
                }
                globalLib.sendSocketDataAndNotification(notificationKey, null, orderRejected.userId._id, 'user', notificationMessage, notificationData, notificationData);
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order rejected successfully.',
                    data: {}
                });
                if (orderRejected && orderRejected.amounts && orderRejected.amounts.merchantPricing.length) {
                    if (orderRejected.amounts.merchantPricing.length > 1) {
                        let findMerchatStatus = orderRejected.products.find(data => {
                            return data.status === 1 || data.status === 2;
                        });
                        if (!findMerchatStatus) {
                            orders.findOneAndUpdate({ _id: req.params.orderId }, { $set: { isAllMerchantAcceptedOrder: true } }).exec();
                            return orderHelper.searchSpForOrders(orderRejected);
                        }
                    }
                    // else {
                    //     let findMerchatStatus = orderRejected.products.find(data => { return data.status === 1 || data.status === 2 });
                    //     if (!findMerchatStatus) {
                    //         return orderHelper.searchSpForOrders(orderRejected);
                    //     }
                    // }
                }
            } else {
                throw { msgCode: 33012 };
            }
        }).catch(err => {
            console.log(err);
            logController.createLog('error', 'high', 'Reject order merchant.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 33012 });
        });

};

let cancelOrder = (req, res, next) => {

    if (!((req.orderDetails.status === config.orderStatusesNumbers[2]) || (req.orderDetails.status === config.orderStatusesNumbers[3]))) {
        throw { msgCode: 33013 };
    }

    let updateFields = {},
        notificationKey = '',
        notificationMessage = '',
        notificationData = {};

    updateFields = {
        'products.$[i].status': 10,
        'products.$[i].statusText': config.orderStatuses[10]
    };

    let checkAllOrderStatus = req.orderDetails.products.filter(data => {
        return parseInt(data.status) !== 10;
    });

    if (checkAllOrderStatus && checkAllOrderStatus.length) {
        updateFields.status = 10;
        updateFields.statusText = config.orderStatuses[10];
    }


    notificationKey = jsonKeys.merchantOrderCancelled;
    notificationMessage = 'Your order has been cancelled by ' + req.user.merchantData.name;
    notificationData = {
        orderId: req.orderDetails._id,
        type: req.orderDetails.type,
        message: notificationMessage,
        spName: ''
    };

    orders.findOneAndUpdate({ _id: req.params.orderId }, { $set: updateFields }, { arrayFilters: [{ 'i.merchantId': req.user._id }] }).exec();

    return orders.findOne({ _id: req.params.orderId })
        .populate('userId')
        .populate({ path: 'merchantId', populate: { path: 'merchantData.merchantTypeId', model: 'merchantTypes' } })
        .then(orderCancelled => {
            if (orderCancelled) {
                // let checkAllOrderStatus = orderCancelled.products.filter(data => { return parseInt(data.status) !== 10; });
                // if (checkAllOrderStatus && checkAllOrderStatus.length === 1) {
                //     orders.update({ _id: req.params.orderId }, { status: 10, statusText: config.orderStatuses[10] }).exec();
                // }
                orderNotifications.findOneAndUpdate({ merchantId: req.user._id, orderId: req.params.orderId }, {
                    isRejected: true,
                    isRead: true
                }).exec();
                notificationData.status = orderCancelled.status;
                notificationData.statusText = orderCancelled.statusText;
                notificationData.orderDate = orderCancelled.orderDateTimes.orderDate;

                if (orderCancelled.amounts && orderCancelled.amounts.userChargedId)
                    stripeLibrary.cancelTransaction(orderCancelled.amounts.userChargedId);

                globalLib.sendSocketDataAndNotification(notificationKey, null, orderCancelled.userId._id, 'user', notificationMessage, notificationData, notificationData);
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order cancelled successfully.',
                    data: {}
                });
                // if (orderAccepted && orderAccepted.amounts && orderAccepted.amounts.merchantPricing.length) {
                //     if (orderAccepted.amounts.merchantPricing.length === 1) {
                //         return orderHelper.searchSpForOrders(orderAccepted);
                //     } else {
                //         let findMerchatStatus = orderAccepted.products.find(data => { return data.status === 1 });
                //         if (!findMerchatStatus) {
                //             return orderHelper.searchSpForOrders(orderAccepted);
                //         }
                //     }
                // }
            } else {
                throw { msgCode: 33014 };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Cancel order merchant.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 33014 });
        });
};

let stripeTransectionToPickupOrder = async(req, res, next) => {
    try {
        let orderId = _.trim(req.params.orderId),
            isAllOrderPickedUp = false,
            orderFound = await orders.findOne({ _id: orderId }).lean();
        if (!orderFound) {
            return next({ msgCode: 32033 });
        }
        if (orderFound && orderFound.amounts && parseFloat(orderFound.amounts.totalAmount) > 0 && orderFound.amounts.chargedAmountFromUser && orderFound.amounts.isAmountCaptured === false) {
            let captureAmount = await stripeLibrary.captureTransaction(orderFound.amounts.userChargedId, parseFloat(orderFound.amounts.totalAmount));
            if (captureAmount.error && captureAmount.error.code !== 'charge_already_captured') {
                return next({ msgCode: 32034 });
            }
            await orders.findOneAndUpdate({ _id: orderId }, { $set: { 'amounts.isAmountCaptured': true } });
        }

        if (orderFound && orderFound.products && orderFound.products.length) {
            let findAllMerchantOrderPickedUp = orderFound.products.find(data => {
                return parseInt(data.status) !== 15;
            });
            if (!findAllMerchantOrderPickedUp) {
                isAllOrderPickedUp = true;
            }
        }

        if (orderFound && orderFound.amounts && orderFound.amounts.merchantPricing.length && isAllOrderPickedUp === true) {
            let findActiveOrders = orderFound.amounts.merchantPricing.filter(data => {
                return parseInt(data.status) === 1;
            });
            for (let i = 0; i < findActiveOrders.length; i++) {
                let chargesAmount = parseFloat(findActiveOrders[i].appChargesAmount);
                let totalAmount = (parseFloat(findActiveOrders[i].orderAmount)) - (parseFloat(chargesAmount));
                // let totalAmount = parseFloat(findActiveOrders[i].totalProductsAmount);
                if (totalAmount > 0) {
                    let data = {
                            amount: parseFloat(totalAmount),
                            currency: 'GBP',
                            destination: _.trim(findActiveOrders[i].connectedAccountId),
                            sourceTransaction: parseFloat(totalAmount) < parseFloat(orderFound.amounts.chargedAmountFromUser) ? _.trim(orderFound.amounts.userTransactionId) : null,
                            orderId: orderId
                        },
                        transferAmount = await stripeLibrary.transferAmountToSP(data);
                    if (!transferAmount) {
                        return next({ msgCode: 32035 });
                    }
                }
            }
        }
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Order status updated to pickedup successfully.',
            data: {}
        });

    } catch (err) {
        logController.createLog('error', 'high', 'Cancel order merchant.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 33019 });
    }
};


module.exports = {
    acceptOrder,
    fetchOrderList,
    fetchOrderDetails,
    orderReadyForPickup,
    orderPickedup,
    getNotifications,
    rejectOrder,
    cancelOrder,
    stripeTransectionToPickupOrder
};