/**
 * Created by Majid on 5/29/2018.
 */

const // passport = require('passport'),
    winston = require('winston'),
    _ = require('lodash'),
    moment = require('moment'),
    // momentDurationFormat = require('moment-duration-format'),
    asyncLib = require('async'),
    responseModule = require('../../../../config/response'),
    stripeLibrary = require('../../stripe/stripe.library'),
    globalLib = require('../../globals/global.library.js'),
    logController = require('../../logger/controller/logging.controller'),
    orderHelper = require('./helpers/orders.helper'),
    jsonKeys = require('../../socketIo/socket_keys.json'),
    multer = require('../../../../config/multer'),
    mongoose = require('mongoose'),
    distance = require('google-distance'),
    settings = mongoose.model('settings'),
    // packageSizes = mongoose.model('packageSizes'),
    orders = mongoose.model('orders'),
    orderNotifications = mongoose.model('orderNotifications'),
    reasons = mongoose.model('reasons'),
    products = mongoose.model('products'),
    accounts = mongoose.model('accounts');

distance.apiKey = config.googleMapsAPI;


let acceptOrder = (req, res, next) => {

    // if (req.user.spData.currentOrders >= 5) {
    //     throw { msgCode: 32029 };
    // }

    let updateFields = {
            status: 4,
            statusText: config.orderStatuses[4],
            spId: req.user._id,
            spConnectedAccountId: req.connectedAccountId && req.connectedAccountId.connectedAccountId || ''
        },
        notificationMessage = '',
        notificationData = {};


    return orders.findOneAndUpdate({ _id: req.params.orderId }, updateFields, { new: true })
        .populate('spId')
        .then(orderAccepted => {
            if (orderAccepted) {
                accounts.update({ _id: req.user._id }, { $inc: { 'spData.currentOrders': 1 } }).exec();
                notificationMessage = 'Your order has been accepted by the driver ' + orderAccepted.spId.spData.firstName + ' ' + orderAccepted.spId.spData.lastName;
                notificationData = {
                    orderId: req.orderDetails._id,
                    type: req.orderDetails.type,
                    message: notificationMessage,
                    status: orderAccepted.status,
                    statusText: orderAccepted.statusText,
                    spId: req.user._id,
                    spName: req.user.spData.firstName + ' ' + req.user.spData.lastName + ' (Driver)',
                    orderDate: orderAccepted.orderDateTimes.orderDate
                };
                globalLib.sendSocketDataAndNotification(jsonKeys.spOrderAccept, null, orderAccepted.userId, 'user', notificationMessage, notificationData, notificationData);
                // responseModule.successResponse(res, {
                //     success: 1,
                //     message: 'Order accepted successfully.',
                //     data: {}
                // });
                return next();
            } else {
                throw { msgCode: 33005 };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Accept order sp.', 'sp', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 33005 });
        });

};

let sendNotifications = async(req, res, next) => {
    try {
        await orderNotifications.update({
            spId: _.trim(req.user._id),
            orderId: _.trim(req.params.orderId)
        }, { $set: { isAccepted: true, isRead: true } }, { multi: true });
        responseModule.successResponse(res, {
            success: 1,
            message: 'Order accepted successfully.',
            data: {}
        });

    } catch (err) {

    }
};

let fetchOrderList = (req, res, next) => {

    let inProgressOrders = [],
        pendingOrders = [],
        filters = {
            status: {
                $in: [
                    config.orderStatusesNumbers[4],
                    config.orderStatusesNumbers[5],
                    config.orderStatusesNumbers[6]
                ]
            },
            spId: req.user._id
        },
        fields = {
            status: 1,
            userId: 1,
            orderDateTimes: 1,
            deliveryAddress: 1,
            isOrderDoneByMerchant: 1
        };

    return orders.find(filters, fields).populate('userId').lean().then(ordersFound => {
        ordersFound.forEach(order => {
            if (order.isOrderDoneByMerchant) {
                order.userName = order.userId.merchantData.name;
            } else {
                order.userName = order.userId.userData.firstName + ' ' + order.userId.userData.lastName;
            }
            order.userProfileImage = order.userId.userData.profileImage;
            order.orderDateTime = order.orderDateTimes.orderDate;
            order.deliveryAddress = order.deliveryAddress.address;
            delete order.userId;
            delete order.orderDateTimes;
            if (order.status === 4) {
                pendingOrders.push(order);
            } else {
                inProgressOrders.push(order);
            }
        });
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Orders fetched successfully.',
            data: {
                inProgressOrders: inProgressOrders,
                pendingOrders: pendingOrders
            }
        });
    }).catch(err => {
        console.log(err);
        logController.createLog('error', 'high', 'Fetching order list.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 32005 });
    });

};

let fetchOrderDetails = (req, res, next) => {
    const orderId = _.trim(req.params.orderId);

    let fields = {
        status: 1,
        statusText: 1,
        userId: 1,
        orderDateTimes: 1,
        spId: 1,
        deliveryAddress: 1,
        pickUpAddress: 1,
        products: 1,
        type: 1,
        amounts: 1,
        packageSizeId: 1,
        isChangeRequired: 1,
        changeType: 1,
        items: 1,
        orderNote: 1,
        isDeliveryFree: 1,
        isOrderDoneByMerchant: 1,
        paymentMethod: 1
    };

    return orders.findOne({ _id: orderId }, fields).populate('userId spId packageSizeId')
        .populate({
            path: 'products.merchantId',
            populate: { path: 'merchantData.merchantTypeId', model: 'merchantTypes' }
        })
        .lean()
        .then(orderFound => {
            if (orderFound.products && orderFound.products.length) {
                orderFound.products.forEach(element => {
                    let merchantObj = {
                        merchantId: element.merchantId ? element.merchantId._id.toString() : '',
                        merchantName: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.name : '' : '',
                        merchantTypeName: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.merchantTypeId ? element.merchantId.merchantData.merchantTypeId.name : '' : '' : '',
                        merchantAddress: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.address : '' : '',
                        merchantPhoneNumber: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.phoneNumber : '' : '',
                        longitude: element.merchantId && element.merchantId.merchantData && element.merchantId.merchantData.currentLocation ? element.merchantId.merchantData.currentLocation.coordinates[0] : 0,
                        latitude: element.merchantId && element.merchantId.merchantData && element.merchantId.merchantData.currentLocation ? element.merchantId.merchantData.currentLocation.coordinates[1] : 0
                    };
                    delete element.merchantId;
                    element.merchantId = merchantObj.merchantId || '';
                    element.merchantName = merchantObj.merchantName || '';
                    element.merchantTypeName = merchantObj.merchantTypeName || '';
                    element.merchantAddress = merchantObj.merchantAddress || '';
                    element.merchantPhoneNumber = merchantObj.merchantPhoneNumber || '';
                    element.longitude = merchantObj.longitude || 0;
                    element.latitude = merchantObj.latitude || 0;
                });
            }

            let finalArrayObj = [],
                productsCount = 0;

            orderFound.products.forEach(element => {
                let newArray = orderFound.products.filter(merchantId => {
                    return merchantId.merchantId === element.merchantId;
                });
                if (newArray && newArray.length) {
                    finalArrayObj.push({
                        merchantId: newArray[0].merchantId,
                        merchantName: newArray[0].merchantName,
                        merchantTypeName: newArray[0].merchantTypeName,
                        merchantAddress: newArray[0].merchantAddress,
                        merchantPhoneNumber: newArray[0].merchantPhoneNumber,
                        longitude: newArray[0].longitude || 0,
                        latitude: newArray[0].latitude || 0,
                        status: newArray[0].status || 0,
                        statusText: newArray[0].statusText || '',
                        productsArray: newArray
                    });
                }
            });

            finalArrayObj = _.uniqBy(finalArrayObj, 'merchantId');
            if (orderFound) {
                req.ageRestrictedProductFound = false;
                orderFound.products.forEach(productFound => {
                    if (productFound.isAgeRestricted) {
                        req.ageRestrictedProductFound = true;
                    }
                });
                finalArrayObj.forEach(productFound => {
                    productsCount = productsCount + productFound.productsArray.length;
                });
                orderFound.user = {
                    name: orderFound.isOrderDoneByMerchant ? orderFound.userId.merchantData.name : orderFound.userId.userData.firstName + ' ' + orderFound.userId.userData.lastName,
                    phoneNumber: orderFound.userId.userData.phoneNumber,
                    profileImage: orderFound.userId.userData.profileImage,
                    ageVerificationFront: req.ageRestrictedProductFound ? orderFound.userId.userData.documents.ageVerificationFront : '',
                    ageVerificationBack: req.ageRestrictedProductFound ? orderFound.userId.userData.documents.ageVerificationBack : ''
                };
                // orderFound.merchant = {
                //     name: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.name,
                //     merchantType: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.merchantTypeId.name,
                //     address: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.address,
                //     long: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.currentLocation.coordinates[0],
                //     lat: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.currentLocation.coordinates[1]
                // };
                orderFound.pickUpAddress = {
                    address: orderFound.pickUpAddress.address,
                    long: orderFound.pickUpAddress.location.coordinates[0],
                    lat: orderFound.pickUpAddress.location.coordinates[1],
                    city: orderFound.pickUpAddress.city || '',
                    postalCode: orderFound.pickUpAddress.postalCode || ''
                };
                orderFound.deliveryAddress = {
                    address: orderFound.deliveryAddress.address,
                    long: orderFound.deliveryAddress.location.coordinates[0],
                    lat: orderFound.deliveryAddress.location.coordinates[1],
                    city: orderFound.deliveryAddress.city || '',
                    postalCode: orderFound.deliveryAddress.postalCode || ''
                };
                orderFound.orderDateTime = orderFound.orderDateTimes.orderDate;
                orderFound.orderAmount = orderFound.amounts.orderAmount;
                orderFound.deliveryAmount = orderFound.amounts.deliveryAmount;
                orderFound.totalAmount = orderFound.amounts.totalAmount;
                orderFound.isDeliveryFree = orderFound.isDeliveryFree || false;
                orderFound.vatAmount = orderFound.amounts.vatCharges;
                orderFound.tipAmount = orderFound.amounts.driverTipAmount || 0;
                orderFound.paymentMethodType = orderFound.paymentMethod || 0;
                orderFound.isChangeRequired = orderFound.isChangeRequired || false;
                orderFound.changeType = orderFound.changeType || 0;
                orderFound.products = finalArrayObj;
                orderFound.totalProductsCount = productsCount;
                orderFound.packageSize = (orderFound.packageSizeId === null) ? '' : orderFound.packageSizeId.name;
                delete orderFound.userId;
                delete orderFound.spId;
                delete orderFound.orderDateTimes;
                delete orderFound.amounts;
                delete orderFound.merchantId;
                delete orderFound.packageSizeId;

                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Orders details fetched successfully.',
                    data: {
                        order: orderFound
                    }
                });
            } else {
                throw { msgCode: 33001 };
            }
        }).catch(err => {
            console.log(err);
            logController.createLog('error', 'high', 'Fetching order details.', 'sp', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 33008 });
        });
};

let setOrderProductAvailability = async(req, res, next) => {
    try {
        console.log(req.body);
        const orderId = _.trim(req.params.orderId),
            productId = _.trim(req.body.productId),
            availability = req.body.availability,
            limitedStock = req.body.limitedStock || 0,
            productIndex = req.body.selectedProductIndex || 0;

        let orderDetails = req.orderDetails,
            updateOrder = {},
            orderAmount = 0,
            quantity = 0,
            productFound = null;

        let settingsData = await settings.findOne({}, { freeDeliveryBaseAmount: 1 }).lean();


        if (availability === 3 && limitedStock === 0) {
            throw { msgCode: 32009 };
        }

        if ([1, 2, 3].indexOf(availability) === -1) {
            throw { msgCode: 32011 };
        }

        productFound = orderDetails.products.findIndex(product => {
            return product.productId.equals(productId);
        });

        if (productFound === -1) {
            throw { msgCode: 32010 };
        }

        orderDetails.products.forEach((product, index) => {

            if (product.productId.equals(productId)) {
                if (availability === 2) {
                    return;
                }
                if (availability === 3) {
                    if (limitedStock >= product.quantity) {
                        throw { msgCode: 32013 };
                    }
                    quantity = limitedStock;
                } else {
                    quantity = product.quantity;
                }
            } else {
                if (product.availability === 2) {
                    return;
                }
                if (product.availability === 3) {
                    quantity = product.limitedStock;
                } else {
                    quantity = product.quantity;
                }
            }

            if (product.promotionalPrice) {
                orderAmount += product.promotionalPrice * quantity;
            } else if (product.discountedPrice) {

                orderAmount += product.discountedPrice * quantity;
            } else {

                orderAmount += product.price * quantity;
            }


            if (product.sideOptions && product.sideOptions.length > 0) {
                for (let j = 0; j < product.sideOptions.length; j++) {
                    let userProductSideOptions = product.sideOptions[j];

                    if (userProductSideOptions.options && userProductSideOptions.options.length) {
                        asyncLib.forEachSeries(userProductSideOptions.options, (orderOption, cb) => {

                            orderAmount += parseFloat(orderOption.price);

                            return cb();

                        }, err => {
                            if (err) {
                                return next(err);
                            }
                        });
                    }
                }
            }
        });

        if (orderDetails && orderDetails.amounts && orderDetails.amounts.promoCodeDiscount) {
            orderAmount -= orderDetails.amounts.promoCodeDiscount;
        }

        let isDeliveryFree = false;

        if (orderAmount >= settingsData.freeDeliveryBaseAmount) {
            isDeliveryFree = true;
        }

        Object.assign(updateOrder, {
            ['products.' + productIndex + '.availability']: availability,
            ['products.' + productIndex + '.limitedStock']: (availability === 3) ? limitedStock : 0,
            'amounts.appChargesAmount': ((orderAmount / 100) * orderDetails.amounts.appChargesPercentage).toFixed(2),
            'amounts.orderAmount': orderAmount,
            isDeliveryFree,
            'amounts.merchantPricing.$[].orderAmount': orderAmount,
            'amounts.merchantPricing.$[].totalProductsAmount': isDeliveryFree ? orderAmount + orderDetails.amounts.vatCharges : orderDetails.amounts.deliveryAmount + orderAmount + orderDetails.amounts.vatCharges,
            'amounts.totalAmount': isDeliveryFree ? orderAmount + orderDetails.amounts.vatCharges : orderDetails.amounts.deliveryAmount + orderAmount + orderDetails.amounts.vatCharges
        });

        if (availability === 3) {
            Object.assign(updateOrder, {
                ['products.' + productIndex + '.quantity']: limitedStock,
            });
        }

        // Object.assign(updateOrder, {
        //     ['products.$[' + productIndex + '].availability']: availability,
        //     ['products.$[' + productIndex + '].limitedStock']: (availability === 3) ? limitedStock : 0,
        //     'amounts.appChargesAmount': ((orderAmount / 100) * orderDetails.amounts.appChargesPercentage).toFixed(2),
        //     'amounts.orderAmount': orderAmount,
        //     'amounts.merchantPricing.$[].orderAmount': orderAmount,
        //     'amounts.merchantPricing.$[].totalProductsAmount': orderDetails.amounts.deliveryAmount + orderAmount + orderDetails.amounts.vatCharges,
        //     'amounts.totalAmount': orderDetails.amounts.deliveryAmount + orderAmount + orderDetails.amounts.vatCharges
        // });

        // await orders.updateOne({ _id: orderId, 'products.productId': productId }, { $set: updateOrder }, { arrayFilters: [{ "elem.productId": productId, "elem.availability": { $ne: availability } }] });

        await orders.updateOne({ _id: orderId, 'products.productId': productId }, { $set: updateOrder }, { new: true });

        let orderFound = await orders.findOne({ _id: orderId })
            .populate('userId spId packageSizeId')
            .populate({
                path: 'products.merchantId',
                populate: { path: 'merchantData.merchantTypeId', model: 'merchantTypes' }
            })
            .lean();


        if (orderFound) {
            if (orderFound && orderFound.products && orderFound.products.length) {
                orderFound.products.forEach(element => {
                    let merchantObj = {
                        merchantId: element.merchantId ? element.merchantId._id.toString() : '',
                        merchantName: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.name : '' : '',
                        merchantTypeName: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.merchantTypeId ? element.merchantId.merchantData.merchantTypeId.name : '' : '' : '',
                        merchantAddress: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.address : '' : '',
                        merchantPhoneNumber: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.phoneNumber : '' : '',
                        longitude: element.merchantId && element.merchantId.merchantData && element.merchantId.merchantData.currentLocation ? element.merchantId.merchantData.currentLocation.coordinates[0] : 0,
                        latitude: element.merchantId && element.merchantId.merchantData && element.merchantId.merchantData.currentLocation ? element.merchantId.merchantData.currentLocation.coordinates[1] : 0
                    };
                    delete element.merchantId;
                    element.merchantId = merchantObj.merchantId || '';
                    element.merchantName = merchantObj.merchantName || '';
                    element.merchantTypeName = merchantObj.merchantTypeName || '';
                    element.merchantAddress = merchantObj.merchantAddress || '';
                    element.merchantPhoneNumber = merchantObj.merchantPhoneNumber || '';
                    element.longitude = merchantObj.longitude || 0;
                    element.latitude = merchantObj.latitude || 0;
                });
            }

            let finalArrayObj = [],
                productsCount = 0;

            orderFound.products.forEach(element => {
                let newArray = orderFound.products.filter(merchantId => {
                    return merchantId.merchantId === element.merchantId;
                });
                if (newArray && newArray.length) {
                    finalArrayObj.push({
                        merchantId: newArray[0].merchantId,
                        merchantName: newArray[0].merchantName,
                        merchantTypeName: newArray[0].merchantTypeName,
                        merchantAddress: newArray[0].merchantAddress,
                        merchantPhoneNumber: newArray[0].merchantPhoneNumber,
                        longitude: newArray[0].longitude || 0,
                        latitude: newArray[0].latitude || 0,
                        status: newArray[0].status || 0,
                        statusText: newArray[0].statusText || '',
                        productsArray: newArray
                    });
                }
            });

            finalArrayObj = _.uniqBy(finalArrayObj, 'merchantId');
            req.ageRestrictedProductFound = false;
            orderFound.products.forEach(productFound => {
                if (productFound.isAgeRestricted) {
                    req.ageRestrictedProductFound = true;
                }
            });
            finalArrayObj.forEach(productFound => {
                productsCount = productsCount + productFound.productsArray.length;
            });
            orderFound.user = {
                name: orderFound.userId.userData.firstName + ' ' + orderFound.userId.userData.lastName,
                phoneNumber: orderFound.userId.userData.phoneNumber,
                profileImage: orderFound.userId.userData.profileImage,
                ageVerificationFront: req.ageRestrictedProductFound ? orderFound.userId.userData.documents.ageVerificationFront : '',
                ageVerificationBack: req.ageRestrictedProductFound ? orderFound.userId.userData.documents.ageVerificationBack : ''
            };
            // orderFound.merchant = {
            //     name: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.name,
            //     merchantType: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.merchantTypeId.name,
            //     address: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.address,
            //     long: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.currentLocation.coordinates[0],
            //     lat: (orderFound.merchantId === null) ? '' : orderFound.merchantId.merchantData.currentLocation.coordinates[1]
            // };
            orderFound.pickUpAddress = {
                address: orderFound.pickUpAddress.address,
                long: orderFound.pickUpAddress.location.coordinates[0],
                lat: orderFound.pickUpAddress.location.coordinates[1],
                city: orderFound.pickUpAddress.city || '',
                postalCode: orderFound.pickUpAddress.postalCode || ''
            };
            orderFound.deliveryAddress = {
                address: orderFound.deliveryAddress.address,
                long: orderFound.deliveryAddress.location.coordinates[0],
                lat: orderFound.deliveryAddress.location.coordinates[1],
                city: orderFound.deliveryAddress.city || '',
                postalCode: orderFound.deliveryAddress.postalCode || ''
            };
            orderFound.orderDateTime = orderFound.orderDateTimes.orderDate;
            orderFound.orderAmount = orderFound.amounts.orderAmount;
            orderFound.deliveryAmount = orderFound.amounts.deliveryAmount;
            orderFound.totalAmount = orderFound.amounts.totalAmount;
            orderFound.products = finalArrayObj;
            orderFound.isChangeRequired = orderFound.isChangeRequired || false;
            orderFound.changeType = orderFound.changeType || 0;
            orderFound.totalProductsCount = productsCount;
            orderFound.packageSize = (orderFound.packageSizeId === null) ? '' : orderFound.packageSizeId.name;
            delete orderFound.userId;
            delete orderFound.spId;
            delete orderFound.orderDateTimes;
            delete orderFound.amounts;
            delete orderFound.merchantId;
            delete orderFound.packageSizeId;
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Orders product availability updated successfully.',
                data: {
                    order: orderFound
                }
            });
        } else {
            return next({ msgCode: 32012 })
        }

    } catch (err) {
        console.log(err)
        return next({ msgCode: err.msgCode || 32012 });
    }

};

let startOrderDelivery = async(req, res, next) => {

    if (!(req.orderDetails.status === config.orderStatusesNumbers[4])) {
        throw { msgCode: 32015 };
    }

    let settingsData = await settings.findOne({}, { freeDeliveryBaseAmount: 1 }).lean(),
        orderAmount = 0,
        isDeliveryFree = false;

    let filterProducts = req.orderDetails.products.filter(data => { return parseInt(data.availability) !== 2; });

    if (filterProducts && filterProducts.length) {
        filterProducts.forEach(element => {
            let quantity = 0;

            if (element.limitedStock) {
                quantity = element.limitedStock;
            } else {
                quantity = element.quantity;
            }

            if (element.promotionalPrice) {
                orderAmount += element.promotionalPrice * quantity;
            } else if (element.discountedPrice) {
                orderAmount += element.discountedPrice * quantity;
            } else {
                orderAmount += element.price * quantity;
            }
        });
    }

    if (orderAmount >= settingsData.freeDeliveryBaseAmount) {
        isDeliveryFree = true;
    }

    let updateFields = {},
        notificationMessage = '',
        notificationData = {};

    return distance.get({
        index: null,
        origin: req.orderDetails.pickUpAddress.location.coordinates[1] + ',' + req.orderDetails.pickUpAddress.location.coordinates[0],
        destination: req.orderDetails.deliveryAddress.location.coordinates[1] + ',' + req.orderDetails.deliveryAddress.location.coordinates[0],
        mode: 'driving'
    }, (err, data) => {
        if (err) {
            logController.createLog('error', 'high', 'Start order delivery sp.', 'sp', req.user._id, { err }, req.clientIp);
            return next({ msgCode: 32031 });
        } else {
            if (data) {
                let arrivalTime = (data.durationValue && data.durationValue > 0) ? data.durationValue : 60,
                    merchantIds = req.orderDetails.amounts.merchantPricing.filter(data => {
                        return data.status === 1;
                    }),
                    acceptedMerchantIds = merchantIds.map(data => {
                        return data.merchantId;
                    }),
                    updateFields = {
                        status: config.orderStatusesNumbers[5],
                        statusText: config.orderStatuses[5],
                        'products.$.status': config.orderStatusesNumbers[5],
                        'products.$.statusText': config.orderStatuses[5],
                        'orderDateTimes.startTime': moment().unix(),
                        'orderDateTimes.arrivalTime': moment().unix() + arrivalTime,
                        'amounts.appChargesAmount': ((orderAmount / 100) * req.orderDetails.amounts.appChargesPercentage).toFixed(2),
                        'amounts.orderAmount': orderAmount,
                        isDeliveryFree,
                        'amounts.merchantPricing.$[].orderAmount': orderAmount,
                        'amounts.merchantPricing.$[].totalProductsAmount': isDeliveryFree ? orderAmount + req.orderDetails.amounts.vatCharges : req.orderDetails.amounts.deliveryAmount + orderAmount + req.orderDetails.amounts.vatCharges,
                        'amounts.totalAmount': isDeliveryFree ? orderAmount + req.orderDetails.amounts.vatCharges : req.orderDetails.amounts.deliveryAmount + orderAmount + req.orderDetails.amounts.vatCharges
                    };

                return orders.findOneAndUpdate({
                        _id: req.params.orderId,
                        'products.merchantId': { $in: acceptedMerchantIds }
                    }, { $set: updateFields }, { new: true })
                    .then(orderUpdated => {
                        if (orderUpdated) {
                            notificationMessage = 'Your order delivery is now in progress';
                            notificationData = {
                                orderId: req.orderDetails._id,
                                type: req.orderDetails.type,
                                message: notificationMessage,
                                status: config.orderStatusesNumbers[5],
                                statusText: config.orderStatuses[5],
                                spName: req.user.spData.firstName + ' ' + req.user.spData.lastName + ' (Driver)',
                                orderDate: req.orderDetails.orderDateTimes && req.orderDetails.orderDateTimes.orderDate || 0
                            };
                            globalLib.sendSocketDataAndNotification(jsonKeys.spOrderDeliveryInProgress, null, req.orderDetails.userId, 'user', notificationMessage, notificationData, notificationData);

                            return responseModule.successResponse(res, {
                                success: 1,
                                message: 'Order delivery started successfully.',
                                data: {
                                    order: {
                                        status: config.orderStatusesNumbers[5],
                                        statusText: config.orderStatuses[5],
                                        totalAmount: orderUpdated && orderUpdated.amounts && orderUpdated.amounts.totalAmount || 0,
                                        isDeliveryFree: orderUpdated && orderUpdated.isDeliveryFree || false,
                                    }
                                }
                            });
                        } else {
                            throw { msgCode: 32014 };
                        }
                    }).catch(err => {
                        logController.createLog('error', 'high', 'Start order delivery sp.', 'sp', req.user._id, { err }, req.clientIp);
                        return next({ msgCode: err.msgCode || 32014 });
                    });
            } else {
                logController.createLog('error', 'high', 'Start order delivery sp.', 'sp', req.user._id, { err }, req.clientIp);
                return next({ msgCode: 32028 });
            }
        }
    });
    /* .catch(err => {
            logController.createLog('error', 'high', 'Start order delivery sp.', 'sp', req.user._id, { err }, req.clientIp);
            return next({msgCode: err.msgCode || 32014});
        });*/
};

let startCustomOrderDelivery = (req, res, next) => {

    if (!(req.orderDetails.status === config.orderStatusesNumbers[4])) {
        throw { msgCode: 32015 };
    }

    let updateFields = {},
        notificationMessage = '',
        notificationData = {};

    return distance.get({
        index: null,
        origin: req.orderDetails.pickUpAddress.location.coordinates[1] + ',' + req.orderDetails.pickUpAddress.location.coordinates[0],
        destination: req.orderDetails.deliveryAddress.location.coordinates[1] + ',' + req.orderDetails.deliveryAddress.location.coordinates[0],
        mode: 'driving'
    }, (err, data) => {
        if (err) {
            logController.createLog('error', 'high', 'Start order delivery sp.', 'sp', req.user._id, { err }, req.clientIp);
            return next({ msgCode: 32031 });
        } else {
            if (data) {
                let arrivalTime = (data.durationValue && data.durationValue > 0) ? data.durationValue : 60,
                    merchantIds = req.orderDetails.amounts.merchantPricing.filter(data => {
                        return data.status === 1;
                    }),
                    acceptedMerchantIds = merchantIds.map(data => {
                        return data.merchantId;
                    }),
                    updateFields = {
                        status: config.orderStatusesNumbers[5],
                        statusText: config.orderStatuses[5],
                        // 'products.$.status': config.orderStatusesNumbers[5],
                        // 'products.$.statusText': config.orderStatuses[5],
                        'orderDateTimes.startTime': moment().unix(),
                        'orderDateTimes.arrivalTime': moment().unix() + arrivalTime
                    };

                return orders.update({ _id: req.params.orderId }, { $set: updateFields })
                    .then(orderUpdated => {
                        if (orderUpdated) {
                            notificationMessage = 'Your order delivery is now in progress';
                            notificationData = {
                                orderId: req.orderDetails._id,
                                type: req.orderDetails.type,
                                message: notificationMessage,
                                status: config.orderStatusesNumbers[5],
                                statusText: config.orderStatuses[5],
                                spName: req.user.spData.firstName + ' ' + req.user.spData.lastName + ' (Driver)',
                                orderDate: req.orderDetails.orderDateTimes && req.orderDetails.orderDateTimes.orderDate || 0
                            };
                            globalLib.sendSocketDataAndNotification(jsonKeys.spOrderDeliveryInProgress, null, req.orderDetails.userId, 'user', notificationMessage, notificationData, notificationData);
                            return responseModule.successResponse(res, {
                                success: 1,
                                message: 'Order delivery started successfully.',
                                data: {
                                    order: {
                                        status: config.orderStatusesNumbers[5],
                                        statusText: config.orderStatuses[5]
                                    }
                                }
                            });
                        } else {
                            throw { msgCode: 32014 };
                        }
                    }).catch(err => {
                        logController.createLog('error', 'high', 'Start order delivery sp.', 'sp', req.user._id, { err }, req.clientIp);
                        return next({ msgCode: err.msgCode || 32014 });
                    });
            } else {
                logController.createLog('error', 'high', 'Start order delivery sp.', 'sp', req.user._id, { err }, req.clientIp);
                return next({ msgCode: 32028 });
            }
        }
    });
    /* .catch(err => {
            logController.createLog('error', 'high', 'Start order delivery sp.', 'sp', req.user._id, { err }, req.clientIp);
            return next({msgCode: err.msgCode || 32014});
        });*/
};

let orderReachedAtDestination = (req, res, next) => {

    // if (!(req.orderDetails.status === config.orderStatusesNumbers[5])) {
    //     throw { msgCode: 32016 };
    // }

    let updateFields = {
            status: config.orderStatusesNumbers[6],
            statusText: config.orderStatuses[6],
            // 'products.$.status': config.orderStatusesNumbers[6],
            // 'products.$.statusText': config.orderStatuses[6]
        },
        notificationMessage = '',
        notificationData = {};


    return orders.findOneAndUpdate({ _id: req.params.orderId }, updateFields, { new: true })
        .then(orderUpdated => {
            if (orderUpdated) {
                notificationMessage = 'Your order has arrived. Please meet the driver.';
                notificationData = {
                    orderId: req.orderDetails._id,
                    type: req.orderDetails.type,
                    message: notificationMessage,
                    status: orderUpdated.status,
                    statusText: orderUpdated.statusText,
                    spName: req.user.spData.firstName + ' ' + req.user.spData.lastName + ' (Driver)',
                    orderDate: orderUpdated.orderDateTimes.orderDate

                };
                globalLib.sendSocketDataAndNotification(jsonKeys.spOrderReached, null, orderUpdated.userId, 'user', notificationMessage, notificationData, notificationData);
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order status set to reached successfully.',
                    data: {
                        order: {
                            status: orderUpdated.status,
                            statusText: orderUpdated.statusText
                        }
                    }
                });
            } else {
                throw { msgCode: 32017 };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Order reached at destination.', 'sp', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 32017 });
        });
};


let uploadReceipt = (req, res, next) => {
    try {
        multer.resizeAndUpload(
            req.files[0].location,
            req.files[0].key.split('1000X1000/')[1],
            config.aws.s3.receiptMediumResizeDirectory,
            config.aws.s3.receiptSmallResizeDirectory,
            config.aws.s3.receiptLargeResizeDirectory
        );

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Image is uploaded successfully.',
            data: { url: req.files[0].location }
        });
    } catch (err) {
        console.log(err);
        logController.createLog('error', 'high', err, '', '', {}, req.clientIp);
        return next({ msgCode: 20037 });
    }
};


let orderDelivered = (req, res, next) => {
    console.log('Body===', req.body);
    const receiptURL = _.trim(req.body.receiptURL) || '',
        endTime = moment().unix(),
        deliveredIn = Math.ceil((endTime - req.orderDetails.orderDateTimes.startTime) / 60);

    // if (!(req.orderDetails.status === config.orderStatusesNumbers[6]) || !(req.orderDetails.status === config.orderStatusesNumbers[15])) {
    //     throw { msgCode: 32019 };
    // }

    let acceptedMerchantIds = req.orderDetails.amounts.merchantPricing.map(data => {
            if (data.status === 1) {
                return data.merchantId;
            }
        }),
        updateFields = {
            status: config.orderStatusesNumbers[7],
            statusText: config.orderStatuses[7],
            'products.$[].status': config.orderStatusesNumbers[7],
            'products.$[].statusText': config.orderStatuses[7],
            receiptURL: receiptURL,
            'orderDateTimes.endTime': endTime,
            'orderDateTimes.deliveredIn': deliveredIn
        },
        notificationMessage = '',
        notificationData = {};

    return orders.findOneAndUpdate({ _id: req.params.orderId }, updateFields, { new: true })
        .then(orderUpdated => {
            if (orderUpdated) {
                notificationMessage = 'Your order has been delivered. Thank you.';

                notificationData = {
                    orderId: req.orderDetails._id,
                    type: req.orderDetails.type,
                    message: notificationMessage,
                    status: orderUpdated.status,
                    statusText: orderUpdated.statusText,
                    spName: req.user.spData.firstName + ' ' + req.user.spData.lastName,
                    orderDate: orderUpdated.orderDateTimes.orderDate,
                    merchantName: (req.orderDetails.merchantId) ? req.orderDetails.merchantId.merchantData.name : ''
                };

                if (req.body.isAllProductUnavailable) {
                    notificationData.message = 'Sorry! no Products available for this order'
                }

                globalLib.sendSocketDataAndNotification(jsonKeys.spOrderDelivered, null, orderUpdated.userId, 'user', notificationMessage, notificationData, notificationData);
                if (orderUpdated.type === 1) {
                    new orderNotifications({
                        orderId: req.orderDetails._id,
                        merchantId: req.orderDetails.merchantId._id,
                        deviceType: '',
                        deviceToken: '',
                        orderStatus: config.orderStatusesNumbers[7],
                        orderStatusText: config.orderStatuses[7]
                    }).save();
                    globalLib.sendSocketDataAndNotification(jsonKeys.merchantOrderCompleted, null, orderUpdated.merchantId, 'merchant', notificationMessage, notificationData, notificationData);
                }
                accounts.findOneAndUpdate({ _id: req.user._id }, { $set: { 'spData.currentOrders': 0 } }).exec();
                let bulk = [];
                req.orderDetails.products.forEach(product => {
                    bulk.push({
                        updateOne: {
                            'filter': { '_id': product.productId },
                            'update': { $inc: { stockSold: product.quantity } }
                        }
                    });
                });
                products.bulkWrite(bulk, { ordered: false });
                let duration = moment.duration(deliveredIn, 'minutes');
                let findAllMerchants = orderUpdated.amounts.merchantPricing.filter(data => {
                        return parseInt(data.status) === 1;
                    }),
                    actualAmount = 0;
                findAllMerchants.forEach(element => {
                    actualAmount = actualAmount + parseFloat((element.driverAmount).toFixed(2));
                });
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order status set to delivered successfully.',
                    data: {
                        earnings: parseFloat((actualAmount).toFixed(2)),
                        deliveredIn: moment({ hours: 0, minutes: duration.as('minutes') }).format('HH [hours] mm [mins]')
                    }
                });
            } else {
                logController.createLog('error', 'high', ' failed on line 781 spOrders.controller', '', '', {}, 'Stripe ISSUE');
                throw { msgCode: 32020 };
            }
        }).catch(err => {
            winston.error(err);
            logController.createLog('error', 'high', 'Order Delivered.', 'sp', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 32020 });
        });
};

let customOrderDelivered = (req, res, next) => {
    const receiptURL = _.trim(req.body.receiptURL),
        endTime = moment().unix(),
        deliveredIn = Math.ceil((endTime - req.orderDetails.orderDateTimes.startTime) / 60);

    // if (!(req.orderDetails.status === config.orderStatusesNumbers[6]) || !(req.orderDetails.status === config.orderStatusesNumbers[15])) {
    //     throw { msgCode: 32019 };
    // }
    let acceptedMerchantIds = req.orderDetails.amounts.merchantPricing.map(data => {
            if (data.status === 1) {
                return data.merchantId;
            }
        }),
        updateFields = {
            status: config.orderStatusesNumbers[7],
            statusText: config.orderStatuses[7],
            // 'products.$[].status': config.orderStatusesNumbers[7],
            // 'products.$[].statusText': config.orderStatuses[7],
            receiptURL: receiptURL,
            'orderDateTimes.endTime': endTime,
            'orderDateTimes.deliveredIn': deliveredIn
        },
        notificationMessage = '',
        notificationData = {};

    return orders.findOneAndUpdate({ _id: req.params.orderId }, updateFields, { new: true })
        .then(orderUpdated => {
            if (orderUpdated) {
                notificationMessage = 'Your order has been delivered. Thank you.';
                notificationData = {
                    orderId: req.orderDetails._id,
                    type: req.orderDetails.type,
                    message: notificationMessage,
                    status: orderUpdated.status,
                    statusText: orderUpdated.statusText,
                    spName: req.user.spData.firstName + ' ' + req.user.spData.lastName,
                    orderDate: orderUpdated.orderDateTimes.orderDate,
                    merchantName: (req.orderDetails.merchantId) ? req.orderDetails.merchantId.merchantData.name : ''
                };
                globalLib.sendSocketDataAndNotification(jsonKeys.spOrderDelivered, null, orderUpdated.userId, 'user', notificationMessage, notificationData, notificationData);
                if (orderUpdated.type === 1) {
                    new orderNotifications({
                        orderId: req.orderDetails._id,
                        merchantId: req.orderDetails.merchantId._id,
                        deviceType: '',
                        deviceToken: '',
                        orderStatus: config.orderStatusesNumbers[7],
                        orderStatusText: config.orderStatuses[7]
                    }).save();
                    globalLib.sendSocketDataAndNotification(jsonKeys.merchantOrderCompleted, null, orderUpdated.merchantId, 'merchant', notificationMessage, notificationData, notificationData);
                }
                accounts.update({
                    _id: req.user._id,
                    'spData.currentOrders': { $gt: 0 }
                }, { $inc: { 'spData.currentOrders': -1 } }).exec();
                let bulk = [];
                req.orderDetails.products.forEach(product => {
                    bulk.push({
                        updateOne: {
                            'filter': { '_id': product.productId },
                            'update': { $inc: { stockSold: product.quantity } }
                        }
                    });
                });
                products.bulkWrite(bulk, { ordered: false });
                let duration = moment.duration(deliveredIn, 'minutes');
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order status set to delivered successfully.',
                    data: {
                        earnings: parseFloat((req.orderDetails.amounts.deliveryAmount).toFixed(2)),
                        deliveredIn: moment({ hours: 0, minutes: duration.as('minutes') }).format('HH [hours] mm [mins]')
                    }
                });
            } else {
                throw { msgCode: 32020 };
            }
        }).catch(err => {
            winston.error(err);
            logController.createLog('error', 'high', 'Order Delivered.', 'sp', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 32020 });
        });
};

let fetchCancellationReasons = (req, res, next) => {
    return reasons.find({
        isArchive: false,
        type: 'orderCancellation',
        userType: 'sp'
    }, { reason: 1 }).then(reasonsFound => {
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Reasons fetched successfully.',
            data: {
                reasons: reasonsFound
            }
        });
    }).catch(err => {
        return next({ msgCode: err.msgCode || 32021 });
    });
};

let cancelOrder = (req, res, next) => {
    const orderId = _.trim(req.params.orderId),
        reasonId = _.trim(req.body.reasonId);

    if (req.orderDetails.status === config.orderStatusesNumbers[7]) {
        throw { msgCode: 32023 };
    }

    let updateFields = {
            status: config.orderStatusesNumbers[9],
            statusText: config.orderStatuses[9],
            'products.$[].status': 9,
            'products.$[].statusText': config.orderStatuses[9],
            'orderCancellation.reasonId': reasonId,
            'orderCancellation.atJobStatus': req.orderDetails.status,
            'orderCancellation.dateTime': moment().unix(),
            'orderCancellation.by': 'sp'
        },
        notificationMessage = '',
        notificationData = {};


    return reasons.findOne({ _id: reasonId }).then(reasonFound => {
        if (reasonFound) {
            return orders.findOneAndUpdate({ _id: orderId }, updateFields, { new: true });
        }
        throw { msgCode: 32025 };
    }).then(orderUpdated => {
        if (orderUpdated) {
            notificationMessage = 'Driver has declined this job. We will re-assign to another driver.';
            notificationData = {
                orderId: req.orderDetails._id,
                type: req.orderDetails.type,
                message: notificationMessage,
                spName: req.user.spData.firstName + ' ' + req.user.spData.lastName + ' (Driver)',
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
                    orderStatus: config.orderStatusesNumbers[9],
                    orderStatusText: config.orderStatuses[9]
                }).save();
                globalLib.sendSocketDataAndNotification(jsonKeys.orderCancelled, null, orderUpdated.merchantId, 'merchant', notificationMessage, notificationData, notificationData);
            }
            accounts.update({ _id: req.user._id }, { $inc: { 'spData.currentOrders': -1 } }).exec();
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

let fetchOrderListing = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 10;
    /* status = req.body.status;

    if (config.orderStatusesNumbers.indexOf(status) === -1) {
        throw {msgCode: 33006};
    }*/

    let filters = {
        status: { $in: [7, 9] },
        spId: req.user._id
    };

    let fields = {
        orderId: 1,
        status: 1,
        userId: 1,
        orderDateTimes: 1,
        amounts: 1,
        spId: 1
    };

    let totalRecords = 0;
    return orders.count(filters).then(count => {
        totalRecords = count;
        return orders.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).populate('userId spId')
            .populate({
                path: 'merchantId',
                populate: { path: 'merchantData.merchantTypeId', model: 'merchantTypes' }
            }).lean();
    }).then(ordersFound => {
        ordersFound.forEach(order => {
            order.user = (order && order.userId && order.userId.userData && order.userId.userData.firstName) + ' ' + (order && order.userId && order.userId.userData && order.userId.userData.lastName);
            order.rider = (order.spId === null) ? '' : order.spId.spData.firstName + ' ' + order.spId.spData.lastName;
            order.orderDateTime = order.orderDateTimes.orderDate;
            order.totalAmount = order.amounts.totalAmount;
            order.merchantType = '';
            // order.merchantType = order.merchantId ? order.merchantId.merchantData.merchantTypeId.name : '';
            delete order.userId;
            delete order.spId;
            delete order.orderDateTimes;
            delete order.amounts;
            delete order.merchantId;
        });
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Orders listing fetched successfully.',
            data: {
                orders: ordersFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        console.log(err);
        logController.createLog('error', 'high', 'Fetching order list.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 33007 });
    });

};

let rejectOrder = (req, res, next) => {
    const orderId = _.trim(req.params.orderId);
    return orderNotifications.update({ orderId: orderId }, { isRejected: true }, { multi: true }).then(notificationUpdated => {
        if (notificationUpdated) {
            responseModule.successResponse(res, {
                success: 1,
                message: 'Order rejected successfully.',
                data: {}
            });
            return orderHelper.searchSpForOrders(req.orderDetails);
        } else {
            throw { msgCode: 32026 };
        }
    }).catch(err => {
        return next({ msgCode: err.msgCode || 32026 });
    });
};

let getLatestJobOffer = (req, res, next) => {
    return settings.findOne({}).then(settingsFound => {
        if (settingsFound) {
            return orderNotifications.findOne({
                spId: req.user._id,
                isAccepted: false,
                isRejected: false,
                isCancelled: false,
                createdAt: {
                    $gt: moment().subtract(settingsFound.orderTimeoutInSeconds, 'seconds')
                }
            }).sort({ createdAt: -1 });
        } else {
            throw { msgCode: 31023 };
        }
    }).then(orderNotificationFound => {
        if (orderNotificationFound) {
            return orders.findOne({ _id: orderNotificationFound.orderId })
                .populate('userId merchantId')
                .lean();
        } else {
            return null;
        }
    }).then(order => {
        if (order) {
            /* let address = order.userId.userData.addresses.map(address => {
                    if (address.isSelected) {
                        return address.description
                    } else {
                        return '';
                    }
                }),*/
            let notificationMessage = 'You have received a job request.',
                notificationData = {
                    orderId: order._id,
                    type: order.type,
                    message: notificationMessage,
                    user: {
                        name: order.userId.userData.firstName + ' ' + order.userId.userData.lastName,
                        profileImage: order.userId.userData.profileImage,
                        address: order.deliveryAddress.address
                    }
                };

            if (order.type === 1) {
                Object.assign(notificationData, {
                    merchant: {
                        name: order.merchantId.merchantData.name,
                        type: '',
                        // type: order.merchantId.merchantData.merchantTypeId.name,
                        address: order.merchantId.merchantData.address
                    },
                    pickUpAddress: order.pickUpAddress.address,
                    deliveryAddress: order.deliveryAddress.address
                });
            } else {
                Object.assign(notificationData, {
                    pickUpAddress: order.pickUpAddress.address,
                    deliveryAddress: order.deliveryAddress.address
                });
            }

            return responseModule.successResponse(res, {
                success: 1,
                response: 200,
                message: 'Job offer notification',
                data: {
                    orderRequestFound: true,
                    notificationData: notificationData
                }
            });
        } else {
            return responseModule.successResponse(res, {
                success: 1,
                response: 200,
                message: 'Job offer notification',
                data: {
                    orderRequestFound: false
                }
            });
        }
    }).catch(err => {
        console.log(err)
        logController.createLog('error', 'high', 'Latest order request.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 32027 });
    });
};

module.exports = {
    acceptOrder,
    sendNotifications,
    fetchOrderList,
    fetchOrderDetails,
    setOrderProductAvailability,
    startOrderDelivery,
    startCustomOrderDelivery,
    orderReachedAtDestination,
    uploadReceipt,
    orderDelivered,
    customOrderDelivered,
    fetchCancellationReasons,
    cancelOrder,
    fetchOrderListing,
    rejectOrder,
    getLatestJobOffer
};