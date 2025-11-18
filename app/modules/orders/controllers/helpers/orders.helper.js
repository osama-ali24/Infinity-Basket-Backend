/**
 * Created by Majid on 5/23/2018.
 */

const {
    data
} = require('../../../../../config/winston');

const mongoose = require('mongoose'),
    moment = require('moment'),
    _ = require('lodash'),
    winston = require('winston'),
    NodeGeocoder = require('node-geocoder'),
    asyncLib = require('async'),
    globalLib = require('../../../globals/global.library'),
    logController = require('../../../logger/controller/logging.controller'),
    responseModule = require('../../../../../config/response'),
    jsonKeys = require('../../../socketIo/socket_keys.json'),
    stripeLibrary = require('../../../stripe/stripe.library'),
    accounts = mongoose.model('accounts'),
    products = mongoose.model('products'),
    settings = mongoose.model('settings'),
    deliveryCharges = mongoose.model('deliveryCharges'),
    stripeCustomers = mongoose.model('stripeCustomers'),
    stripeConnectedAccounts = mongoose.model('stripeConnectedAccounts'),
    stripe = require('stripe')(config.stripe.secretKey),
    // merchantTypes = mongoose.model('merchantTypes'),
    orderNotificationsModel = mongoose.model('orderNotifications'),
    orders = mongoose.model('orders'),
    promotions = mongoose.model('promotions'),
    options = {
        provider: 'google',
        // Optional depending on the providers
        httpAdapter: 'https', // Default
        apiKey: config.googleMapsAPI, // for Mapquest, OpenCage, Google Premier
        formatter: null // 'gpx', 'string', ...
    },
    geocoder = NodeGeocoder(options);


let findDistance = (start, end, decimals = 2) => {

    if (typeof (Number.prototype.toRad) === 'undefined') {
        Number.prototype.toRad = function () {
            return this * Math.PI / 180;
        };
    }

    let earthRadius = 6371, // km
        lat1, lat2, lon1, lon2;

    lat1 = parseFloat(start.lat);
    lat2 = parseFloat(end.lat);
    lon1 = parseFloat(start.long);
    lon2 = parseFloat(end.long);

    let dLat = (lat2 - lat1).toRad();
    let dLon = (lon2 - lon1).toRad();
    lat1 = lat1.toRad();
    lat2 = lat2.toRad();

    let a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
    let c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    let d = earthRadius * c;

    return (Math.round(d * Math.pow(10, decimals)) / Math.pow(10, decimals));
    // return cb(null, (Math.round(d * Math.pow(10, decimals)) / Math.pow(10, decimals)));
};

let fetchUnassignedOrders = (settingsObj, callback) => {
    console.log('settingsObj.orderTimeoutInSeconds', settingsObj.orderTimeoutInSeconds);
    orders.find({
            $or: [{
                status: 3,
                type: 1,
                isAllMerchantAcceptedOrder: true,
                spId: null
            }, {
                status: 1,
                type: 2
            }],
            deliveryType: 2,
            createdAt: {
                $lt: moment().subtract(settingsObj.orderTimeoutInSeconds, 'seconds')
            }
        })
        .populate('userId packageSizeId')
        .populate({
            path: 'merchantId',
            populate: {
                path: 'merchantData.merchantTypeId',
                model: 'merchantTypes'
            }
        })
        .then(ordersFound => {
            console.log('ordersFound', ordersFound.length);
            if (ordersFound.length > 0) {
                callback(null, ordersFound);
            } else {
                callback('No ready orders found.');
            }
        }).catch(err => {
            callback(err);
        });
};

let fetchOrdersNotifications = (orders, callback) => {

    let orderIds = orders.map(({
        _id
    }) => _id);
    let filters = {
        orderId: {
            $in: orderIds
        },
        merchantId: {
            $eq: null
        },
        userId: {
            $eq: null
        }
    };

    orderNotificationsModel.find(filters).then(notifications => {
        callback(null, orders, notifications);
    }).catch(err => {
        callback(err);
    });

};

let fetchSettings = (orders, notifications, callback) => {
    settings.findOne({}).then(settingsObj => {
        if (settingsObj) {
            callback(null, orders, notifications, settingsObj);
        } else {
            callback({
                msgCode: 31023
            });
        }
    }).catch(err => {
        callback(err);
    });
};

let searchForSpAndSendRequest = (ordersArray, notifications, settingsObj, callback) => {

    asyncLib.forEachSeries(ordersArray, (order, cb) => {

        let orderNotifications = notifications.filter(notification => {
                return order._id.equals(notification.orderId);
            }),
            spIds = orderNotifications.map(({
                spId
            }) => spId),
            spFoundForOrder = null,

            filters = {
                isSP: true,
                'spData.isOnline': true,
                'spData.isBlocked': false,
                'spData.isAdminVerified': true,
                _id: {
                    $nin: spIds
                },
                // 'spData.lastNotificationSendTime': { $lte: moment().unix() - settingsObj.orderTimeoutInSeconds },
                // 'spData.currentOrders': { $gte: 0, $lt: 5 },
                'spData.type': 1,
                // 'spData.vehiclePlateNumber': { $ne: '' },
                // 'spData.documents.identityDocumentTypeId': { $ne: null },
                // 'spData.cityId': order.cityId
            };
        // if (order.type === 1) {
        Object.assign(filters, {
            'spData.currentLocation': {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: order.deliveryAddress.location.coordinates
                    },
                    $minDistance: 0,
                    $maxDistance: settingsObj.orderRadiusInKm * 1000
                }
            },
            'spData.vehicleType': {
                $ne: null
            }
        });
        // } else {
        //     Object.assign(filters, {
        //         'spData.currentLocation': {
        //             $near: {
        //                 $geometry: { type: 'Point', coordinates: order.pickUpAddress.location.coordinates },
        //                 $minDistance: 0,
        //                 $maxDistance: settingsObj.orderRadiusInKm * 1000
        //             }
        //         },
        //         'spData.vehicleType': { $in: order.packageSizeId.vehicleTypeIds }
        //     });
        // }

        accounts.find(filters).lean().then(spsFound => {
            console.log('number of sps found', spsFound.length, spsFound);
            if (spsFound.length > 0) {

                let spDistance = 0;
                spsFound.forEach(sp => {
                    spDistance = findDistance({
                            long: order.pickUpAddress.location.coordinates[0],
                            lat: order.pickUpAddress.location.coordinates[1]
                        }, {
                            long: sp.spData.currentLocation.coordinates[0],
                            lat: sp.spData.currentLocation.coordinates[1]
                        },
                        20
                    ) * 1000;
                    if (!spFoundForOrder || spDistance < spFoundForOrder.calculatedDistance) {
                        spFoundForOrder = sp;
                        spFoundForOrder.calculatedDistance = spDistance;
                    }
                });

                let filterForNearOrder = {
                        status: {
                            $in: [4, 5]
                        },
                        spId: {
                            $in: spsFound.map(({
                                _id
                            }) => _id)
                        },
                        // isOrderNotificationSent: false,
                        routePoints: {
                            $near: {
                                $geometry: {
                                    type: 'Point',
                                    coordinates: [order.pickUpAddress.location.coordinates[0], order.pickUpAddress.location.coordinates[1]]
                                },
                                $maxDistance: 20 * 1000
                            }
                        }
                    },
                    nearOrderSpFound = null,
                    orderNotificationObject = {};

                orders.find(filterForNearOrder).populate('spId').then(nearRouteOrderFound => {
                    console.log('nearRouteOrderFound', nearRouteOrderFound);
                    if (nearRouteOrderFound.length > 0) {
                        nearOrderSpFound = nearRouteOrderFound[0];
                        orderNotificationObject = {
                            orderId: order._id,
                            spId: nearOrderSpFound.spId._id,
                            deviceType: nearOrderSpFound.spId.spData.deviceType,
                            deviceToken: nearOrderSpFound.spId.spData.deviceToken,
                            orderStatus: order.status,
                            orderStatusText: order.statusText
                        };
                        console.log('Near SP Found: ', nearOrderSpFound.spId._id);
                    } else {
                        orderNotificationObject = {
                            orderId: order._id,
                            spId: spFoundForOrder._id,
                            deviceType: spFoundForOrder.spData.deviceType,
                            deviceToken: spFoundForOrder.spData.deviceToken,
                            orderStatus: order.status,
                            orderStatusText: order.statusText
                        };
                        console.log('No near SP Found');
                    }

                    new orderNotificationsModel(orderNotificationObject).save(err => {
                        if (err) {
                            cb(err);
                        } else {
                            let name = '';

                            if (order.userId.userData && order.userId.userData.firstName) {
                                name = order.userId.userData.firstName + ' ' + order.userId.userData.lastName;
                            } else if (order.userId.merchantData) {
                                name = order.userId.merchantData.name;
                            }

                            let address = order.deliveryAddress.address || ''
                                /* order.userId.userData.addresses.map(address => {
                                                                   if (address.isSelected) {
                                                                       return address.description
                                                                   } else {
                                                                       return '';
                                                                   }
                                                               })*/
                                ,
                                notificationMessage = 'You have received a job request.',
                                notificationData = {
                                    orderId: order._id,
                                    type: order.type,
                                    message: notificationMessage,
                                    user: {
                                        name: name,
                                        profileImage: order && order.userId && order.userId.userData && order.userId.userData.profileImage || '',
                                        address: address || ''
                                    }
                                };

                            if (order.type === 1) {
                                Object.assign(notificationData, {
                                    merchant: {
                                        name: order.merchantId.merchantData && order.merchantId.merchantData.name || '',
                                        type: order.merchantId.merchantData && order.merchantId.merchantData.merchantTypeId && order.merchantId.merchantData.merchantTypeId.name || '',
                                        address: order.merchantId.merchantData && order.merchantId.merchantData.address || ''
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

                            globalLib.sendSocketDataAndNotification(jsonKeys.spOrderRequest, null, orderNotificationObject.spId, 'sp', notificationMessage, notificationData, notificationData);
                            accounts.update({
                                _id: orderNotificationObject.spId
                            }, {
                                $set: {
                                    'spData.lastNotificationSendTime': moment().unix()
                                }
                            }).exec();
                            orders.update({
                                _id: notificationData.orderId
                            }, {
                                $set: {
                                    isOrderNotificationSent: true
                                }
                            }).exec();

                            cb();
                        }
                    });

                }).catch(err => {
                    cb(err);
                });

            } else {
                winston.info('No sp found for orderId Requested To admin: ' + order._id);
                let status = 13,
                    statusText = config.orderStatuses[13],
                    // badge = 0,
                    adminFound = null,
                    orderNotificationObject = {
                        orderId: order._id,
                        userId: null,
                        deviceType: '',
                        deviceToken: '',
                        orderStatus: status,
                        orderStatusText: statusText
                    },
                    updatedFields = {
                        status: status,
                        statusText: statusText
                    };
                return accounts.findOne({
                    isAdmin: true
                }).then(admin => {
                    adminFound = admin;
                    orderNotificationObject.userId = adminFound._id;
                    return new orderNotificationsModel(orderNotificationObject).save();
                }).then(notificationSaved => {
                    return orderNotificationsModel.count({
                        isRead: false,
                        userId: adminFound._id
                    });
                }).then(notificationBadge => {
                    let notificationMessage = 'You have received an un-assigned order.',
                        notificationData = {
                            badge: notificationBadge
                        };
                    orders.findOneAndUpdate({
                        _id: order._id
                    }, {
                        $set: updatedFields
                    }).exec();
                    globalLib.sendSocketDataAndNotification(jsonKeys.orderRequestedToAdmin, null, adminFound._id, 'admin', notificationMessage, notificationData, notificationData);
                    cb();
                }).catch(err => {
                    cb(err);
                });
            }
        }).catch(err => {
            cb(err);
        });
    }, err => {
        callback(err);
    });

};

let searchSpForOrders = (orders) => {
    let ordersList = null;

    if (Array.isArray(orders)) {
        ordersList = orders;
    } else {
        ordersList = [orders];
    }

    asyncLib.waterfall([
        asyncLib.apply(fetchOrdersNotifications, ordersList),
        fetchSettings,
        searchForSpAndSendRequest
    ], (err) => {
        if (err) {
            winston.info(err);
            return;
        } else {
            winston.info('Sending Job Notification.....');
            return;
        }
    });

};

let validateOrderDetails = (req, res, next) => {
    let orderDetails = req.body.orderDetails;
    if (orderDetails && orderDetails.length) {
        orderDetails.forEach(productOrder => {
            if (!globalLib.isValidObjectId(productOrder.productId) || productOrder.productId == undefined || productOrder.productId === '') {
                return next({
                    msgCode: 30026
                });
            }
            if (productOrder.quantity == undefined || productOrder.quantity <= 0 || productOrder.quantity === '') {
                return next({
                    msgCode: 31025
                });
            }
            if (productOrder.sideOptions && productOrder.sideOptions.length) {
                productOrder.sideOptions.forEach(sideOption => {
                    if (!globalLib.isValidObjectId(sideOption._id) || sideOption._id == undefined || sideOption._id === '') {
                        return next({
                            msgCode: 31027
                        });
                    }

                    if (!sideOption.optionIds || !sideOption.optionIds.length) {
                        return next({
                            msgCode: 31028
                        });
                    }

                    if (sideOption.optionIds && sideOption.optionIds.length) {
                        asyncLib.forEachSeries(sideOption.optionIds, (option, cb) => {
                            if (option === '' || !globalLib.isValidObjectId(option)) {
                                return cb({
                                    msgCode: 31028
                                });
                            } else {
                                return cb();
                            }
                        }, err => {
                            if (err) {
                                return next(err);
                            }
                        });
                    }
                });
            }
        });
        return next();
    } else {
        return next({
            msgCode: 31026
        });
    }
};

let isOrderDetailsExists = (req, res, next) => {
    let orderDetails = req.body.orderDetails || req.body.products,
        totalProductsAmount = 0,
        discountAppliedOnAmount = 0,
        merchantId = null,
        merchantName = '',
        merchantType = '',
        merchantCity = '',
        merchantAddress = '',
        merchantAppChargesPercentage = 0,
        isPreparationTimeRequire = false,
        merchantLocation = {},
        productObj = {},
        productsArr = [],
        sideOptionsArr = [],
        optionsArr = [],
        merchantDataArray = [],
        productIds = orderDetails.map(orderDetail => {
            return orderDetail.productId;
        });
    // productDuplicationCheck = globalLib.checkArrayElementNotDulicate(productIds);


    /* if(!productDuplicationCheck){
    	return next({ msgCode: 31030 });
    }*/

    return products.find({
            _id: productIds
        }).populate({
            path: 'merchant',
            select: 'merchantData',
            populate: {
                path: 'merchantData.merchantTypeId merchantData.cityId',
                select: 'name isPreparationTimeRequire'
            }
        }).lean()
        .then(productsFound => {
            /* if(productsFound.length !== productIds.length){
			return next({ msgCode: 30026 });
		}*/
            let currentProduct = {},
                currentSideOption = {},
                currentOption = {};
            orderDetails.forEach(order => {
                productObj = {};
                let sideOptionsDuplicationCheck = globalLib.checkArrayElementNotDulicate(order.sideOptions.map(sideOptionId => {
                    return sideOptionId._id;
                }));

                if (!sideOptionsDuplicationCheck) {
                    return next({
                        msgCode: 31031
                    });
                }

                currentProduct = productsFound.find(product => product._id.equals(order.productId));
                if (!currentProduct) {
                    throw ({
                        msgCode: 30026
                    });
                }

                merchantDataArray.push({
                    merchantId: currentProduct.merchant._id,
                    merchantName: currentProduct.merchant.merchantData.name,
                    merchantType: currentProduct.merchant.merchantData.merchantTypeId.name,
                    isPreparationTimeRequire: currentProduct.merchant.merchantData.merchantTypeId.isPreparationTimeRequire,
                    merchantCity: currentProduct.merchant.merchantData.cityId.name,
                    merchantAddress: currentProduct.merchant.merchantData.address,
                    merchantLocation: currentProduct.merchant.merchantData.currentLocation,
                    merchantAppChargesPercentage: currentProduct.merchant.merchantData.appChargesPercentage
                });

                if (merchantId === null) {
                    merchantId = currentProduct.merchant._id;
                    merchantName = currentProduct.merchant.merchantData.name;
                    merchantType = currentProduct.merchant.merchantData.merchantTypeId.name;
                    isPreparationTimeRequire = currentProduct.merchant.merchantData.merchantTypeId.isPreparationTimeRequire;
                    merchantCity = currentProduct.merchant.merchantData.cityId.name;
                    merchantAddress = currentProduct.merchant.merchantData.address;
                    merchantLocation = currentProduct.merchant.merchantData.currentLocation;
                    merchantAppChargesPercentage = currentProduct.merchant.merchantData.appChargesPercentage;
                    req.merchantDetails = currentProduct.merchant;
                }
                // else {
                //     if (!merchantId.equals(currentProduct.merchant._id)) {
                //         return next({ msgCode: 31029 });
                //     }
                // }

                sideOptionsArr = [];

                if (order.sideOptions && order.sideOptions.length) {
                    if (currentProduct.sideOptions && currentProduct.sideOptions.length) {
                        order.sideOptions.forEach(orderSideOption => {
                            let optionIdsDuplicationCheck = globalLib.checkArrayElementNotDulicate(orderSideOption.optionIds);

                            if (!optionIdsDuplicationCheck) {
                                return next({
                                    msgCode: 31032
                                });
                            }

                            currentSideOption = currentProduct.sideOptions.find(productSideOption => productSideOption._id.equals(orderSideOption._id));
                            if (!currentSideOption) {
                                return next({
                                    msgCode: 31027
                                });
                            }

                            if (orderSideOption.optionIds && orderSideOption.optionIds.length) {
                                optionsArr = [];
                                asyncLib.forEachSeries(orderSideOption.optionIds, (orderOption, cb) => {
                                    currentOption = currentSideOption.options.find(productOption => productOption._id.equals(orderOption));
                                    if (!currentOption) {
                                        return cb({
                                            msgCode: 31028
                                        });
                                    } else {
                                        totalProductsAmount += parseFloat(currentOption.price) * parseFloat(order.quantity);
                                        optionsArr.push({
                                            option: currentOption.option,
                                            price: currentOption.price
                                        });
                                        return cb();
                                    }
                                }, err => {
                                    if (err) {
                                        return next(err);
                                    }
                                });

                                sideOptionsArr.push({
                                    title: currentSideOption.title,
                                    options: optionsArr
                                });
                            }
                        });
                    } else {
                        return next({
                            msgCode: 31027
                        });
                    }
                }
                if (currentProduct.promotionalPrice) {
                    totalProductsAmount += parseFloat(currentProduct.promotionalPrice) * parseFloat(order.quantity);
                } else if (currentProduct.discountedPrice) {
                    totalProductsAmount += parseFloat(currentProduct.discountedPrice) * parseFloat(order.quantity);
                } else {
                    totalProductsAmount += parseFloat(currentProduct.price) * parseFloat(order.quantity);
                    discountAppliedOnAmount += parseFloat(currentProduct.price) * parseFloat(order.quantity);
                }

                productObj = {
                    productId: currentProduct._id,
                    quantity: order.quantity,
                    price: currentProduct.price,
                    discountedPrice: currentProduct.discountedPrice,
                    promotionalPrice: currentProduct.promotionalPrice || 0,
                    name: currentProduct.name,
                    instructions: order.instructions,
                    unit: currentProduct.unit,
                    image: currentProduct.image,
                    sideOptions: sideOptionsArr,
                    isAgeRestricted: (currentProduct.isAgeRestricted === undefined) ? false : currentProduct.isAgeRestricted
                };
                productsArr.push(productObj);
                if (currentProduct.isAgeRestricted === true) {
                    req.isAgeRestricted = true;
                }
            });

            req.productsFound = productsArr;
            req.merchantId = merchantId;
            req.merchantName = merchantName;
            req.merchantLocation = merchantLocation;
            req.merchantCity = merchantCity;
            req.merchantAddress = merchantAddress;
            req.merchantAppChargesPercentage = merchantAppChargesPercentage;
            req.merchantType = merchantType;
            req.isPreparationTimeRequired = isPreparationTimeRequire;
            req.totalProductsAmount = totalProductsAmount;
            req.discountAppliedOnAmount = discountAppliedOnAmount;
            req.merchantDataArray = merchantDataArray;

            return next();
        }).catch(err => {
            return next({
                msgCode: err.msgCode || 31035
            });
        });
};

let fetchAdminSettings = (req, res, next) => {
    return settings.findOne({}).then(settingsFound => {
        req.settingsFound = settingsFound;
        return next();
    }).catch(err => {
        return next({
            msgCode: 31033
        });
    });
};

let fetchDefaultDeliveryAddress = (req, res, next) => {
    if (req.user) {
        return accounts.findOne({
            _id: req.user._id
        }, {
            'userData.addresses': 1
        }).then(accountFound => {
            req.defaultAddress = null;
            if (accountFound) {
                if (accountFound.userData) {
                    if (accountFound.userData.addresses && accountFound.userData.addresses.length) {
                        let addressesLength = accountFound.userData.addresses.length;
                        req.defaultAddress = accountFound.userData.addresses.find(address => {
                            address.isSelected === true;
                        });

                        if (req.defaultAddress == null) {
                            req.defaultAddress = accountFound.userData.addresses[addressesLength - 1];
                        }
                    }
                }
                return next();
            } else {
                return next({
                    msgCode: 31034
                });
            }
        }).catch(err => {
            return next({
                msgCode: 31034
            });
        });
    } else {
        req.defaultAddress = null;
        return next();
    }
};

let fetchSelectedDeliveryAddress = async (req, res, next) => {
    if (req.user) {
        if (req.body.addressId) {
            return accounts.findOne({
                _id: req.user._id
            }, {
                'userData.addresses': 1
            }).then(async accountFound => {
                req.defaultAddress = null;
                if (accountFound) {
                    if (accountFound.userData) {
                        if (accountFound.userData.addresses && accountFound.userData.addresses.length) {
                            let addressesLength = accountFound.userData.addresses.length;

                            req.defaultAddress = accountFound.userData.addresses.find(address => {
                                // address.isSelected === true;
                                return _.trim(address._id.toString()) === _.trim(req.body.addressId.toString());
                            });

                            if (req.defaultAddress == null) {
                                req.defaultAddress = accountFound.userData.addresses[addressesLength - 1];
                            }

                            if (req.defaultAddress) {
                                let longitude = req.defaultAddress.location.coordinates[0],
                                    latitude = req.defaultAddress.location.coordinates[1];

                                req.latLong = {
                                    latitude,
                                    longitude
                                };
                            }
                        }
                    }
                    return next();
                } else {
                    return next({
                        msgCode: 31034
                    });
                }
            }).catch(err => {
                console.log(err);
                return next({
                    msgCode: 31034
                });
            });
        } else {
            return accounts.findOne({
                _id: req.user._id
            }, {
                'userData.addresses': 1
            }).then(async accountFound => {
                req.defaultAddress = null;
                if (accountFound) {
                    if (accountFound.userData) {
                        if (accountFound.userData.addresses && accountFound.userData.addresses.length) {
                            let addressesLength = accountFound.userData.addresses.length;
                            req.defaultAddress = accountFound.userData.addresses.find(address => {
                                address.isSelected === true;
                            });

                            if (req.defaultAddress == null) {
                                req.defaultAddress = accountFound.userData.addresses[addressesLength - 1];
                            }

                            if (req.defaultAddress) {
                                let longitude = req.defaultAddress.location.coordinates[0],
                                    latitude = req.defaultAddress.location.coordinates[1];

                                req.latLong = {
                                    latitude,
                                    longitude
                                };
                            }
                        }
                    }
                    return next();
                } else {
                    return next({
                        msgCode: 31034
                    });
                }
            }).catch(err => {
                return next({
                    msgCode: 31034
                });
            });
        }

    } else {
        req.defaultAddress = null;
        return next();
    }
};


let isOrderExists = (req, res, next) => {
    let orderId = '';
    if (req.params.orderId) {
        orderId = req.params.orderId;
    } else {
        orderId = req.body.orderId;
    }

    return orders.findOne({
        _id: orderId
    }).populate('userId merchantId spId').then(orderFound => {
        if (orderFound) {
            req.orderDetails = orderFound;
            return next();
        }
        throw {
            msgCode: 33001
        };

    }).catch(err => {
        logController.createLog('error', 'high', 'Fetching order details', 'merchant', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 33000
        });
    });
};

let isOrderTypeNormal = (req, res, next) => {
    if (req.orderDetails.type === 1) {
        return next();
    }
    throw {
        msgCode: 33002
    };
};

// let isOrderOpen = (req, res, next) => {
//     if (req.user.isMerchant) {
//         // let merchantData = req.orderDetails.products.find(id => { return id.merchantId.toString() === req.user._id.toString(); });
//         if (parseInt(req.orderDetails.status) === 8 || parseInt(req.orderDetails.status) === 9 || parseInt(req.orderDetails.status) === 12) {
//             return next();
//         }
//     } else {
//         if (parseInt(req.orderDetails.status) === 1) {
//             return next();
//         }
//     }

//     throw { msgCode: 33003 };
// };

let isOrderTimeOut = async (req, res, next) => {
    try {
        if (parseInt(req.orderDetails.status) === 8) {
            return next({
                msgCode: 33016
            });
        }

        if (parseInt(req.orderDetails.status) === 9) {
            return next({
                msgCode: 33017
            });
        }
        if (parseInt(req.orderDetails.status) === 12) {
            return next({
                msgCode: 33018
            });
        }

        return next();
    } catch (err) {
        return next({
            msgCode: 33003
        });
    }
};

let isValidMerchantForOrder = (req, res, next) => {
    let merchantIdsArray = req.orderDetails.products.map(id => {
            return id.merchantId.toString();
        }),
        userId = req.user._id.toString();
    if (merchantIdsArray.includes(userId)) {
        return next();
    }
    throw {
        msgCode: 33004
    };
};

let getSettings = (req, res, next) => {
    return settings.findOne({}).then(settingsFound => {
        if (settingsFound) {
            req.settingsDetails = settingsFound;
            return next();
        }
        throw {
            msgCode: 31023
        };
    }).catch(err => {
        logController.createLog('error', 'high', 'Fetching Settings.', 'merchant/sp', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 31023
        });
    });
};

let isOrderOpenOrReadyForPickUp = (req, res, next) => {
    console.log('req.orderDetails', req.orderDetails);
    logController.createLog('info', 'normal', 'Driver is marking order accpeted', 'Sp', req.orderDetails.status, req.orderDetails, '');
    if (req.orderDetails.status === 1 || req.orderDetails.status === 3) {
        return next();
    } else {
        throw {
            msgCode: 32000
        };
    }

};

let isValidSpForOrderAndTimeout = (req, res, next) => {
    let orderAcceptTime = null;

    return orderNotificationsModel.findOne({
            orderId: req.params.orderId,
            spId: req.user._id,
            isAccepted: false
        })
        .then(notificationFound => {
            if (notificationFound) {
                orderAcceptTime = moment(notificationFound.createdAt).unix() + req.settingsDetails.orderTimeoutInSeconds;
                console.log(orderAcceptTime);
                console.log(moment().unix());

                if (moment().unix() > orderAcceptTime) {
                    return next({
                        msgCode: 32004
                    });
                }
                return next();
            } else {
                return next({
                    msgCode: 32001
                });
                // return next();
            }
        })
        .catch(err => {
            console.log(err);
            logController.createLog('error', 'high', 'Fetching sp order notification details.', 'sp', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: err.msgCode || 32002
            });
        });
};

let isAuthorizedUser = (req, res, next) => {
    if (req.orderDetails.userId._id.equals(req.user._id)) {
        return next();
    }
    return next({
        msgCode: 31036
    });
};

let isDeliveryAddressExists = (req, res, next) => {
    if (req.orderDetails.deliveryAddress) {
        return next();
    }
    return next({
        msgCode: 31009
    });
};

let isOrderPreConfirm = (req, res, next) => {
    if (req.orderDetails.status === 0) {
        return next();
    } else {
        return next({
            msgCode: 31038
        });
    }
};

let isProductExistsInOrder = (req, res, next) => {
    let flag = false;
    if (req.orderDetails && req.orderDetails.products.length) {
        flag = req.orderDetails.products.find(product => {
            return product.productId.equals(req.body.productId);
        });

        if (flag) {
            return next();
        } else {
            return next({
                msgCode: 31040
            });
        }
    } else {
        return next({
            msgCode: 31043
        });
    }
};

let isValidDeliveryAddress = (req, res, next) => {
    let addressId = req.body.addressId,
        addressDetails = null;

    if (req.user) {
        if (req.user.userData) {
            if (req.user.userData.addresses && req.user.userData.addresses.length) {
                addressDetails = req.user.userData.addresses.find(address => {
                    return address._id.equals(addressId);
                });

                if (addressDetails) {
                    req.addressDetails = addressDetails;
                    return next();
                } else {
                    return next({
                        msgCode: 31046
                    });
                }
            } else {
                return next({
                    msgCode: 31046
                });
            }
        } else {
            return next({
                msgCode: 31046
            });
        }
    } else {
        return next({
            msgCode: 31046
        });
    }
};

let isValidSpForOrder = (req, res, next) => {
    if (req.orderDetails.spId != null && req.orderDetails.spId._id.equals(req.user._id)) {
        return next();
    }
    return next({
        msgCode: 32008
    });
};

let stripeTransectionMethod = async (req, res, next) => {
    try {
        if (parseInt(req.orderDetails.paymentMethod) === 2) {

            let orderId = _.trim(req.params.orderId),
                orderFound = await orders.findOne({
                    _id: orderId
                }).lean();
            if (!orderFound) {
                return next({
                    msgCode: 32033
                });
            }
            if (orderFound && orderFound.amounts && parseFloat(orderFound.amounts.chargedAmountFromUser) > 0 && orderFound.amounts.chargedAmountFromUser && orderFound.amounts.isAmountCaptured === false) {
                let captureAmount = await stripeLibrary.captureTransaction(orderFound.amounts.userChargedId, parseFloat(orderFound.amounts.chargedAmountFromUser));
                if (captureAmount.error && captureAmount.error.code !== 'charge_already_captured') {
                    return next({
                        msgCode: 32034
                    });
                }
                await orders.update({
                    _id: orderId
                }, {
                    'amounts.isAmountCaptured': true
                });
            }
            // if (orderFound && orderFound.amounts && orderFound.amounts.merchantPricing.length) {
            //     let findActiveOrders = orderFound.amounts.merchantPricing.filter(data => {
            //         return parseInt(data.status) === 1;
            //     });
            //     for (let i = 0; i < findActiveOrders.length; i++) {
            //         // let totalAmount = parseFloat(findActiveOrders[i].totalProductsAmount) - parseFloat(findActiveOrders[i].appChargesAmount) - parseFloat(findActiveOrders[i].deliveryCharges),
            //         // let totalAmount = parseFloat(findActiveOrders[i].totalProductsAmount) - parseFloat(findActiveOrders[i].deliveryCharges),
            //         let chargesAmount = parseFloat(findActiveOrders[i].appChargesAmount);
            //         let totalAmount = (parseFloat(findActiveOrders[i].orderAmount)) - (parseFloat(chargesAmount)),
            //             spAmount = parseFloat(findActiveOrders[i].driverAmount),
            //             isAmountTransferredToSP = findActiveOrders[i].isAmountTransferredToSP || false,
            //             isAmountTransferredToVendor = findActiveOrders[i].isAmountTransferredToVendor || false;

            //         console.log(findActiveOrders[i]);

            //         if (totalAmount > 0 && !isAmountTransferredToVendor) {
            //             let data = {
            //                     amount: parseFloat(totalAmount),
            //                     currency: 'GBP',
            //                     destination: _.trim(findActiveOrders[i].connectedAccountId),
            //                     sourceTransaction: parseFloat(totalAmount) < parseFloat(orderFound.amounts.chargedAmountFromUser) ? _.trim(orderFound.amounts.userTransactionId) : null,
            //                     orderId: orderId
            //                 },
            //                 transferAmount = await stripeLibrary.transferAmountToSP(data);
            //             if (!transferAmount) {
            //                 return next({
            //                     msgCode: 32035
            //                 });
            //             }
            //             await orders.update({
            //                 _id: orderId
            //             }, {
            //                 'amounts.isAmountTransferredToVendor': true
            //             });
            //         }

            //         if (spAmount > 0 && !isAmountTransferredToSP) {
            //             if (orderFound && orderFound.spConnectedAccountId) {
            //                 let data = {
            //                         amount: parseFloat(spAmount),
            //                         currency: 'GBP',
            //                         destination: _.trim(orderFound.spConnectedAccountId),
            //                         sourceTransaction: parseFloat(spAmount) <= parseFloat(findActiveOrders[i].deliveryCharges) ? _.trim(orderFound.amounts.userTransactionId) : null,
            //                         orderId: orderId

            //                     },
            //                     transferAmount = await stripeLibrary.transferAmountToSP(data);

            //                 if (!transferAmount) {
            //                     logController.createLog('error', 'high', transferAmount + ' failed because of transaction amount', '', '', {}, 'Stripe ISSUE');
            //                     return next({
            //                         msgCode: 32035
            //                     });
            //                 }
            //                 await orders.update({
            //                     _id: orderId
            //                 }, {
            //                     'amounts.isAmountTransferredToSP': true
            //                 });
            //             }
            //         }
            //     }
            // }

        }

        return next();
    } catch (err) {
        console.log(err);
        logController.createLog('error', 'high', err + ' failed because of transaction amount', err && err.message ? err.message : '', '', {}, 'Stripe ISSUE');
        return next({
            msgCode: 32032
        });
    }
};

let stripeTransectionCustomOrderMethod = async (req, res, next) => {
    try {
        let orderId = _.trim(req.params.orderId),
            orderFound = await orders.findOne({
                _id: orderId
            }).lean();
        if (!orderFound) {
            return next({
                msgCode: 32033
            });
        }
        if (orderFound && orderFound.amounts && parseInt(orderFound.amounts.totalAmount) > 0 && orderFound.amounts.chargedAmountFromUser) {
            let captureAmount = await stripeLibrary.captureTransaction(orderFound.amounts.userChargedId, parseFloat(orderFound.amounts.totalAmount)),
                spAmount = parseFloat(orderFound.amounts.deliveryAmount);
            if (captureAmount.error && captureAmount.error.code !== 'charge_already_captured') {
                return next({
                    msgCode: 32034
                });
            }
            if (spAmount > 0 && !orderFound.amounts.isAmountTransferredToSP) {
                if (orderFound && orderFound.spConnectedAccountId) {
                    let data = {
                            amount: parseFloat(spAmount),
                            currency: 'GBP',
                            destination: _.trim(orderFound.spConnectedAccountId),
                            sourceTransaction: parseFloat(spAmount) > 0 ? _.trim(orderFound.amounts.userTransactionId) : null,
                            orderId: orderId
                        },
                        transferAmount = await stripeLibrary.transferAmountToSP(data);
                    if (!transferAmount) {
                        return next({
                            msgCode: 32035
                        });
                    }
                    await orders.update({
                        _id: orderId
                    }, {
                        'amounts.isAmountTransferredToSP': true
                    });
                }
            }
        }
        return next();
    } catch (err) {
        console.log(err);
        return next({
            msgCode: 32032
        });
    }
};


let isRateOrderAllowed = (req, res, next) => {
    if (req.orderDetails.status === 7) {
        if (!req.orderDetails.isRatedByUser) {
            return next();
        } else {
            return next({
                msgCode: 31053
            });
        }
    } else {
        return next({
            msgCode: 31052
        });
    }
};

let ordersCron = () => {
    console.log('Orders Cron Triggered');
    return settings.findOne({}).then(settingFound => {
        if (settingFound) {
            winston.info('Checking if order cron need to run.');
            if ((settingFound.lastCronRunTime + settingFound.orderTimeoutInSeconds) <= moment().unix()) {
                settings.update({}, {
                    $set: {
                        lastCronRunTime: moment().unix()
                    }
                }).exec();
                winston.info('Checking ready orders.');
                asyncLib.waterfall([
                    asyncLib.apply(fetchUnassignedOrders, settingFound),
                    fetchOrdersNotifications,
                    fetchSettings,
                    searchForSpAndSendRequest
                ], (err) => {
                    if (err) {
                        winston.info(err);
                        return;
                    } else {
                        return;
                    }
                });
            } else {
                return;
            }
        } else {
            winston.error('No settings found for orders cron.');
            return;
        }
    }).catch(err => {
        winston.error('Orders Cron Setting Object Error: ', err);
        return;
    });

};

let checkMerchantTimings = (req, res, next) => {

    let isErrorOccured = false,
        msgCode = null;
    req.productsFound.forEach((product) => {
        const merchantDetails = product.merchantData || null;
        let days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        let weekDay = (req.body.weekDay) ? _.trim(req.body.weekDay) : days[moment().utc().weekday() - 1];

        if (merchantDetails) {
            let startHours = 0,
                startMinutes = 0,
                endHours = 0,
                endMinutes = 0;

            if (merchantDetails.merchantData && merchantDetails.merchantData.timings) {
                let timings = merchantDetails.merchantData.timings;
                if (timings.customDaysFlag) {
                    if (timings.daysTiming) {
                        let dayTimings = timings.daysTiming;
                        let weekTime = _.find(dayTimings, (dayTime) => {
                            return (dayTime.day === weekDay && dayTime.enabled === true);
                        });
                        if (weekTime) {
                            startHours = (weekTime.timings && weekTime.timings.openingHour) ? weekTime.timings.openingHour : 0;
                            startMinutes = (weekTime.timings && weekTime.timings.openingMin) ? weekTime.timings.openingMin : 0;
                            endHours = (weekTime.timings && weekTime.timings.closingHour) ? weekTime.timings.closingHour : 0;
                            endMinutes = (weekTime.timings && weekTime.timings.closingMin) ? weekTime.timings.closingMin : 0;
                        }
                    }
                } else {
                    startHours = (timings.defaultTimings && timings.defaultTimings.openingHour) ? timings.defaultTimings.openingHour : 0;
                    startMinutes = (timings.defaultTimings && timings.defaultTimings.openingMin) ? timings.defaultTimings.openingMin : 0;
                    endHours = (timings.defaultTimings && timings.defaultTimings.closingHour) ? timings.defaultTimings.closingHour : 0;
                    endMinutes = (timings.defaultTimings && timings.defaultTimings.closingMin) ? timings.defaultTimings.closingMin : 0;
                }
            } else {
                startHours = merchantDetails.merchantData.startHours;
                startMinutes = merchantDetails.merchantData.startMinutes;
                endHours = merchantDetails.merchantData.endHours;
                endMinutes = merchantDetails.merchantData.endMinutes;
            }

            let timezone = merchantDetails.merchantData.timezone || 'America/Nassau',
                merchantStartTime = moment().tz(timezone).hours(startHours).minutes(startMinutes).seconds(0).unix();

            let merchantEndTime = moment().tz(timezone).hours(endHours).minutes(endMinutes).seconds(0).unix(),
                merchantCurrentTime = moment().utc().tz(timezone).unix();

            console.log('Start Hours: ', startHours);
            console.log('start min: ', startMinutes);
            console.log('End Hours:', endHours);
            console.log('End Minutes: ', endMinutes);
            console.log('merchantStartTime', merchantStartTime);
            console.log('merchantCurrentTime', merchantCurrentTime);
            console.log('merchantEndTime', merchantEndTime);
            console.log('currentTime >= Merchant StartTime', merchantStartTime <= merchantCurrentTime);
            console.log('currentTime <= Merchant EndTime', merchantEndTime >= merchantCurrentTime);

            if ((merchantStartTime <= merchantCurrentTime) && (merchantEndTime >= merchantCurrentTime)) {
                // return next();
            } else {
                isErrorOccured = true,
                    msgCode = 31057;
            }
        } else {
            isErrorOccured = true,
                msgCode = 31056;

        }
    });

    if (isErrorOccured) {
        return next({
            msgCode: msgCode
        });
    } else {
        return next();
    }
};

let checkMerchantsTimingMethod = async (req, res, next) => {
    let merchantDetails = req.merchantDataArray || null,
        isMerchantTimeValid = false,
        merchantIds = merchantDetails.map(merchant => {
            return merchant.merchantId;
        }),
        days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        weekDay = (req.body.weekDay) ? _.trim(req.body.weekDay) : days[moment().utc().weekday() - 1],
        merchantResult = await accounts.find({
            _id: {
                $in: merchantIds
            },
            isAllowPreOrder: false
        }).lean();

    if (merchantResult && merchantResult.length) {
        merchantResult.forEach(element => {
            let startHours = 0,
                startMinutes = 0,
                endHours = 0,
                endMinutes = 0;

            if (element.merchantData && element.merchantData.timings) {
                let timings = element.merchantData.timings;
                if (timings.customDaysFlag) {
                    if (timings.daysTiming) {
                        let dayTimings = timings.daysTiming;
                        let weekTime = _.find(dayTimings, (dayTime) => {
                            return (dayTime.day === weekDay && dayTime.enabled === true);
                        });
                        if (weekTime) {
                            startHours = (weekTime.timings && weekTime.timings.openingHour) ? weekTime.timings.openingHour : 0;
                            startMinutes = (weekTime.timings && weekTime.timings.openingMin) ? weekTime.timings.openingMin : 0;
                            endHours = (weekTime.timings && weekTime.timings.closingHour) ? weekTime.timings.closingHour : 0;
                            endMinutes = (weekTime.timings && weekTime.timings.closingMin) ? weekTime.timings.closingMin : 0;
                        }
                    }
                } else {
                    startHours = (timings.defaultTimings && timings.defaultTimings.openingHour) ? timings.defaultTimings.openingHour : 0;
                    startMinutes = (timings.defaultTimings && timings.defaultTimings.openingMin) ? timings.defaultTimings.openingMin : 0;
                    endHours = (timings.defaultTimings && timings.defaultTimings.closingHour) ? timings.defaultTimings.closingHour : 0;
                    endMinutes = (timings.defaultTimings && timings.defaultTimings.closingMin) ? timings.defaultTimings.closingMin : 0;
                }
            } else {
                startHours = element.merchantData.startHours;
                startMinutes = element.merchantData.startMinutes;
                endHours = element.merchantData.endHours;
                endMinutes = element.merchantData.endMinutes;
            }

            console.log(startHours, 'start');
            console.log(startMinutes, 'start min');
            console.log(endHours, 'end');
            console.log(endMinutes, 'en min');

            // let timezone = element.merchantData.timezone || 'America/Nassau',Europe/London
            let timezone = element.merchantData.timezone || 'Europe/London',
                utcOffsetInMinutes = moment().tz(timezone).utcOffset(),
                merchantStartTime = moment({
                    hour: startHours,
                    minutes: startMinutes
                }).unix(),
                dayOffset = (startHours > endHours) ? (utcOffsetInMinutes * 60) : 0;

            let merchantEndTime = moment({
                    hour: endHours,
                    minutes: endMinutes
                }).unix() + (utcOffsetInMinutes * 60),
                // merchantCurrentTime = moment().subtract(utcOffsetInMinutes, 'minutes').unix();
                merchantCurrentTime = moment().unix() + (utcOffsetInMinutes * 60);

            console.log('merchantStartTime', merchantStartTime);
            console.log('merchantCurrentTime', merchantCurrentTime);
            console.log('merchantEndTime', merchantEndTime);

            if ((merchantStartTime <= merchantCurrentTime) && (merchantEndTime >= merchantCurrentTime)) {
                isMerchantTimeValid = true;
            } else {
                isMerchantTimeValid = false;
            }
        });

        if (isMerchantTimeValid) {
            return next();
        } else {
            return next({
                msgCode: 31057
            });
        }

    } else {
        return next();
    }
};

let checkPromotionExpiration = () => {
    return promotions.find({
        endDate: {
            $lte: moment().unix()
        },
        status: 1
    }).then(promotionsFound => {
        let promotionIds = promotionsFound.map(promotion => {
            return promotion._id;
        });
        promotions.update({
            _id: promotionIds,
            status: {
                $in: [0, 1]
            }
        }, {
            $set: {
                status: 3
            }
        }, {
            multi: true
        }).exec();
        products.update({
            promotionId: promotionIds,
            isArchive: false
        }, {
            $set: {
                promotionalPrice: 0,
                promotionId: null
            }
        }, {
            multi: true
        }).exec();
        orders.remove({
            status: 0,
            createdAt: {
                $lte: moment().subtract(3, 'days')
            }
        }).exec();
        return;
    }).catch(err => {
        winston(err);
        return;
    });
};

let checkMerchantTimedOutOrders = () => {
    return settings.findOne({}).then(settingFound => {
        if (settingFound) {
            return orders.find({
                status: 1,
                type: 1,
                isPreOrder: false,
                'orderDateTimes.orderDate': {
                    $lte: (moment().unix() - (settingFound.merchantOrderTimeoutInMins * 60))
                }
            });
        } else {
            winston.error('MerchantTimedOutOrderCron: No settings found for orders cron.');
            return false;
        }
    }).then(ordersFound => {
        if (ordersFound && ordersFound.length > 0) {
            asyncLib.forEachSeries(ordersFound, (order, cb) => {
                let status = 12,
                    statusText = config.orderStatuses[12],
                    notificationMessage = 'Sorry Vendor didn\'t respond. Order timed out and payment will be refunded',
                    notificationData = {
                        orderId: order._id,
                        type: order.type,
                        message: notificationMessage,
                        spName: '',
                        status: status,
                        statusText: statusText,
                        orderDate: order.orderDateTimes.orderDate
                    },
                    updatedFields = {
                        status: status,
                        statusText: statusText,
                        'products.$[].status': status,
                        'products.$[].statusText': statusText
                    };
                winston.info('Order TImed' + '');
                orders.findOneAndUpdate({
                    _id: order._id
                }, {
                    $set: updatedFields
                }).exec();
                globalLib.sendSocketDataAndNotification(jsonKeys.merchantOrderTimedOut, null, order.userId, 'user', notificationMessage, notificationData, notificationData);
                cb();
            }, err => {
                if (err) {
                    winston.error('MerchantTimedOutOrderCron: Order Timed out: ', err);
                }
                return;
            });
        } else {
            return;
        }
    }).catch(err => {
        winston.error('MerchantTimedOutOrderCron: Orders Cron Setting Object Error: ', err);
        return;
    });
};

let isUserAddressesExists = (req, res, next) => {
    if (parseInt(req.body.type) === 2) {
        if (req.user.userData.addresses && req.user.userData.addresses.length > 0) {
            return next();
        }
        return next({
            msgCode: 31062
        });
    }
    return next();
};

let checkAgeRestriction = (req, res, next) => {
    if (req.isAgeRestricted === true && (req.user.userData.isNewAgeDocumentProvided === false || !(req.user.userData.dob < moment().subtract(req.settingsFound.ageForProductRestriction, 'years').unix()))) {
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Age restricted product found in order.',
            data: {
                isAgeVerificationRequired: true,
                ageRestrictionText: req.settingsFound.ageRestrictionText || '',
                ageForProductRestriction: req.settingsFound.ageForProductRestriction || 0,
                orderDetails: {}
            }
        });
    } else {
        return next();
    }
};

let addRangesDeliveryCharges = (req, res, next) => {

    return deliveryCharges.find({}).then(settingsFound => {
        req.settingsFound.chargeRange = settingsFound;
        return next();
    }).catch(err => {
        return next({
            msgCode: 31033
        });
    });

};

let isStripeCustomerExists = (req, res, next) => {
    return stripeCustomers.findOne({
        userId: req.user._id
    }).then(customer => {
        if (customer) {
            req.isCustomerExists = true;
            req.stripeCustomer = customer;
            return next();
        } else {
            req.isCustomerExists = false;
            return next();
        }
    });
};

let fetchStripeCustomerId = async (req, res, next) => {
    try {
        let orderId = _.trim(req.body.orderId),
            orderInfo = await orders.findOne({
                _id: orderId
            }).lean();
        if (!orderInfo) {
            return next({
                msgCode: 310101
            });
        }
        req.orderInfo = orderInfo;
        return next();
    } catch (err) {
        console.log(err);
        return next({
            msgCode: 310101
        });
    }
};

let isSpConnectedAccountExist = async (req, res, next) => {
    req.connectedAccountId = await stripeConnectedAccounts.findOne({
        accountId: req.user._id
    });
    return next();
};

let stripeCustomer = (req, res, next) => {
    if (req.isCustomerExists) {
        req.customer = req.stripeCustomer;
        return next();
    } else {
        stripe.customers.create({
            email: req.user.email
        }, (err, stripeCustomer) => {
            if (err) {
                winston.err(err);
                return next({
                    msgCode: 1901
                });
            }

            if (stripeCustomer) {
                let newCustomer = {
                    customerId: stripeCustomer.id,
                    userId: req.user._id,
                    cards: [],
                    default_source: stripeCustomer.default_source,
                };

                const customer = new stripeCustomers(newCustomer);
                customer.save(err => {
                    if (err) {
                        return next({
                            msgCode: 1901
                        });
                    }
                    req.customer = customer;
                    return next();
                });
            }
        }).catch(err => {
            logController.createLog('error', 'high', req.user.firstName + ' ' + req.user.lastName + ' tried to create stripe account but failed.', req.user.userType, req.user._id, {}, req.clientIp);
            return next({
                msgCode: 1901
            });
        });
    }
};

/** ***************************************************** Check Order Pending Cron ***************************************/
let checkPendingOrders = async (req, res, next) => {
    try {
        winston.info('**************************** Pending Order Cron Started ******************************************');
        let findAllPendingOrders = await orders.find({
                $and: [{
                        'products.status': 1
                    },
                    {
                        'products.isOrderRejected': false
                    },
                    {
                        'isPreOrder': false
                    },
                    {
                        status: 1
                    }
                ]
            }).lean(),
            adminFound = await accounts.findOne({
                isAdmin: true
            }),
            settingsFound = await settings.findOne({}),
            notifyProductsArray = [],
            notifyOrderId = [],
            rejectedOrderId = [],
            rejectedMerchantArray = [],
            rejectedProductsArray = [];
        if (findAllPendingOrders && findAllPendingOrders.length) {
            findAllPendingOrders.forEach(element => {
                let orderDateTime = element && element.orderDateTimes && element.orderDateTimes.orderDate || 0;
                orderDateTime = moment.unix(orderDateTime).add(parseInt(settingsFound.adminNotificationTime), 'minutes').unix();
                if (element && element.products && element.products.length) {
                    let findPendingMerchants = element.products.filter(data => {
                        return parseInt(data.status) === 1;
                    });
                    if (findPendingMerchants && findPendingMerchants.length) {
                        for (let i = 0; i < findPendingMerchants.length; i++) {
                            if (findPendingMerchants[i].isAdminNotify === false) {
                                if (moment().unix() > orderDateTime) {
                                    notifyProductsArray.push(findPendingMerchants[i].productId);
                                    notifyOrderId.push(element._id);
                                    orders.findOneAndUpdate({
                                        _id: element._id
                                    }, {
                                        $set: {
                                            'products.$[i].isAdminNotify': true,
                                            'products.$[i].adminNotificationTime': moment().unix(),
                                            isAdminNotify: true,
                                            // status: config.orderStatusesNumbers[13],
                                            // statusText: config.orderStatuses[13]
                                        }
                                    }, {
                                        arrayFilters: [{
                                            'i.productId': findPendingMerchants[i].productId
                                        }]
                                    }).exec();

                                    let orderNotificationObject = {
                                        orderId: element._id,
                                        userId: adminFound._id,
                                        deviceType: '12',
                                        deviceToken: '12',
                                        orderStatus: config.orderStatusesNumbers[13],
                                        orderStatusText: config.orderStatuses[13]
                                    };
                                    new orderNotificationsModel(orderNotificationObject).save();
                                }
                            } else {
                                let adminNotifyTime = moment.unix(findPendingMerchants[i].adminNotificationTime).add(parseInt(settingsFound.pendingJobRejectionTime), 'minutes').unix();
                                if (moment().unix() > adminNotifyTime) {
                                    if (findPendingMerchants[i].isOrderRejected === false) {
                                        rejectedProductsArray.push(findPendingMerchants[i].productId);
                                        rejectedOrderId.push(element._id);
                                        rejectedMerchantArray.push(findPendingMerchants[i].merchantId);

                                        orders.findOneAndUpdate({
                                            _id: element._id
                                        }, {
                                            $set: {
                                                'products.$[i].isOrderRejected': true,
                                                'products.$[i].status': config.orderStatusesNumbers[14],
                                                'products.$[i].statusText': config.orderStatuses[14]
                                            }
                                        }, {
                                            arrayFilters: [{
                                                'i.productId': findPendingMerchants[i].productId
                                            }]
                                        }).exec();

                                        orders.findOne({
                                                _id: element._id
                                            })
                                            .populate('userId')
                                            .populate({
                                                path: 'merchantId',
                                                populate: {
                                                    path: 'merchantData.merchantTypeId',
                                                    model: 'merchantTypes'
                                                }
                                            })
                                            .then(dataFound => {
                                                if (dataFound.deliveryType === 2 && dataFound.amounts && dataFound.amounts.merchantPricing.length) {
                                                    if (dataFound.amounts.merchantPricing.length > 1) {
                                                        let checkOrderActiveStatus = dataFound.products.filter(data => {
                                                            return (data.status === 14) || (data.status === 11) || (data.status === 10);
                                                        });
                                                        if (checkOrderActiveStatus.length === dataFound.products.length) {
                                                            orders.findOneAndUpdate({
                                                                _id: element._id
                                                            }, {
                                                                $set: {
                                                                    status: config.orderStatusesNumbers[14],
                                                                    statusText: config.orderStatuses[14]
                                                                }
                                                            }).exec();
                                                        }
                                                        let findMerchatStatus = dataFound.products.find(data => {
                                                                return data.status === 1 || data.status === 2;
                                                            }),
                                                            findMerchatRejectedStatus = dataFound.products.filter(data => {
                                                                return data.status === 11 || data.status === 14;
                                                            });
                                                        if (!findMerchatStatus && findMerchatRejectedStatus.length !== dataFound.products.length) {
                                                            return searchSpForOrders(dataFound);
                                                        }
                                                    }
                                                }
                                            });


                                    }

                                }
                            }
                        }

                    }
                }

            });
        }
        winston.info('**************************** Pending Order Cron Ended ******************************************');
        return;
    } catch (err) {
        return;
    }
};


let checkstripeStatusCron = async (req, res, next) => {
    try {
        winston.info('**************************** Checking Stripe Status Cron Started ******************************************');
        let stripeConnectedAccountData = await stripeConnectedAccounts.find({}).lean();
        if (stripeConnectedAccountData && stripeConnectedAccountData.length > 0) {
            asyncLib.forEachSeries(stripeConnectedAccountData, (data, cb) => {
                if (data && data.connectedAccountId) {
                    stripe.accounts.retrieve(data.connectedAccountId).then(account => {
                        if (!account) {
                            accounts.update({
                                _id: data.accountId
                            }, {
                                $set: {
                                    'merchantData.isAccountCompleted': false
                                }
                            }).exec();
                        }
                        let isAccountRestricted = account.charges_enabled === true && account.payouts_enabled === true ? true : false;
                        accounts.update({
                            _id: data.accountId
                        }, {
                            $set: {
                                'merchantData.isAccountCompleted': isAccountRestricted
                            }
                        }).exec();
                    });
                } else {
                    accounts.update({
                        _id: data.accountId
                    }, {
                        $set: {
                            'merchantData.isAccountCompleted': false
                        }
                    }).exec();
                }
                cb();
            }, err => {
                if (err) {
                    winston.error('Checking Stripe Status Cron Error: ', err);
                }
                return;
            });
        } else {
            return;
        }
        winston.info('**************************** Checking Stripe Status Cron Ended ******************************************');
    } catch (err) {
        return;
    }
};


let checkMerchantsPreOrderTimingMethod = async (req, res, next) => {
        let merchantDetails = req.merchantDataArray || null,
            merchantIds = merchantDetails.map(merchant => {
                return merchant;
            }),
            days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
            weekDay = (req.body.weekDay) ? _.trim(req.body.weekDay) : days[moment().utc().weekday() - 1],
            merchantResult = await accounts.find({
                _id: {
                    $in: merchantIds
                }
            }).lean();

        req.isMerchantTimeValid = false;

        console.log(' merchantIds', merchantIds);
        console.log('merchantResult.length', merchantResult.length);

        if (merchantResult && merchantResult.length) {
            merchantResult.forEach(element => {
                let startHours = 0,
                    startMinutes = 0,
                    endHours = 0,
                    endMinutes = 0;

                if (element.merchantData && element.merchantData.timings) {
                    let timings = element.merchantData.timings;
                    if (timings.customDaysFlag) {
                        if (timings.daysTiming) {
                            let dayTimings = timings.daysTiming;
                            let weekTime = _.find(dayTimings, (dayTime) => {
                                return (dayTime.day === weekDay && dayTime.enabled === true);
                            });
                            if (weekTime) {
                                startHours = (weekTime.timings && weekTime.timings.openingHour) ? weekTime.timings.openingHour : 0;
                                startMinutes = (weekTime.timings && weekTime.timings.openingMin) ? weekTime.timings.openingMin : 0;
                                endHours = (weekTime.timings && weekTime.timings.closingHour) ? weekTime.timings.closingHour : 0;
                                endMinutes = (weekTime.timings && weekTime.timings.closingMin) ? weekTime.timings.closingMin : 0;
                            }
                        }
                    } else {
                        startHours = (timings.defaultTimings && timings.defaultTimings.openingHour) ? timings.defaultTimings.openingHour : 0;
                        startMinutes = (timings.defaultTimings && timings.defaultTimings.openingMin) ? timings.defaultTimings.openingMin : 0;
                        endHours = (timings.defaultTimings && timings.defaultTimings.closingHour) ? timings.defaultTimings.closingHour : 0;
                        endMinutes = (timings.defaultTimings && timings.defaultTimings.closingMin) ? timings.defaultTimings.closingMin : 0;
                    }
                }

                console.log(startHours, 'start');
                console.log(startMinutes, 'start min');
                console.log(endHours, 'end');
                console.log(endMinutes, 'en min');

                // let timezone = element.merchantData.timezone || 'America/Nassau',Europe/London
                let timezone = req.body.timeZone || 'Europe/London',
                    utcOffsetInMinutes = moment().tz(timezone).utcOffset(),
                    merchantStartTime = moment({
                        hour: startHours,
                        minutes: startMinutes
                    }).unix() - (utcOffsetInMinutes * 60);

                console.log(utcOffsetInMinutes);

                let merchantEndTime = moment({
                        hour: endHours,
                        minutes: endMinutes
                    }).unix() - (utcOffsetInMinutes * 60),
                    merchantCurrentTime = moment().tz(timezone).unix();

                console.log('merchantStartTime', merchantStartTime);
                console.log('merchantCurrentTime', merchantCurrentTime);
                console.log('merchantEndTime', merchantEndTime);

                if (element && element.merchantData && element.merchantData['isMerchantClosed']) {
                    req.isMerchantTimeValid = true;
                    req.isAllowPreOrder = false;
                } else {

                    if (!req.isMerchantTimeValid && ((merchantStartTime <= merchantCurrentTime) && (merchantEndTime >= merchantCurrentTime))) {
                        req.isMerchantTimeValid = false;
                        console.log(11);
                    } else if (!req.isMerchantTimeValid) {
                        req.isAllowPreOrder = element.merchantData.isAllowPreOrder;
                        req.isMerchantTimeValid = true;
                        console.log(22);
                    }
                }

                if (element && element.merchantData && element.merchantData['isMerchantClosed'] || false) {
                    req.isMerchantTimeValid = true;
                }
            });

            return next();
        } else {
            return next();
        }
    },
    checkingAliases = async () => {

            let fetchMerchants = await accounts.find({
                isMerchant: true,
                $or: [{
                    'merchantData.alias': ''
                }, {
                    'merchantData.alias': {
                        $exists: false
                    }
                }]
            }, {
                _id: 1,
                merchantData: 1
            });

            fetchMerchants.forEach(async merchant => {
                await accounts.updateOne({
                    _id: merchant._id
                }, {
                    $set: {
                        'merchantData.alias': globalLib.generateAlias(merchant.merchantData.name)
                    }
                });
            });

            let fetchProducts = await products.find({
                $or: [{
                    'alias': ''
                }, {
                    'alias': {
                        $exists: false
                    }
                }]
            }, {
                _id: 1,
                name: 1
            });

            fetchProducts.forEach(async product => {
                await products.updateOne({
                    _id: product._id
                }, {
                    $set: {
                        'alias': globalLib.generateAlias(product.name)
                    }
                });
            });

            return;
        },
        canCancelOrder = async (req, res, next) => {

            const orderId = req.body.orderId;

            let order = await orders.findOne({
                _id: orderId,
                status: [0, 1]
            }, {
                status: 1,
                statusText: 1
            });

            if (order) {
                return next();
            } else {
                throw {
                    msgCode: 310107
                };
            }
        };

module.exports = {
    fetchOrdersNotifications,
    validateOrderDetails,
    isOrderDetailsExists,
    fetchAdminSettings,
    fetchDefaultDeliveryAddress,
    searchSpForOrders,
    isOrderExists,
    isOrderTypeNormal,
    // isOrderOpen,
    isValidMerchantForOrder,
    getSettings,
    isOrderOpenOrReadyForPickUp,
    isValidSpForOrderAndTimeout,
    isAuthorizedUser,
    isDeliveryAddressExists,
    isOrderPreConfirm,
    isProductExistsInOrder,
    isValidDeliveryAddress,
    isValidSpForOrder,
    isRateOrderAllowed,
    ordersCron,
    checkMerchantTimings,
    checkMerchantsTimingMethod,
    checkPromotionExpiration,
    checkMerchantTimedOutOrders,
    isUserAddressesExists,
    checkAgeRestriction,
    addRangesDeliveryCharges,
    fetchSelectedDeliveryAddress,
    isStripeCustomerExists,
    stripeCustomer,
    checkPendingOrders,
    checkstripeStatusCron,
    isSpConnectedAccountExist,
    stripeTransectionMethod,
    stripeTransectionCustomOrderMethod,
    isOrderTimeOut,
    fetchStripeCustomerId,
    checkMerchantsPreOrderTimingMethod,
    checkingAliases,
    canCancelOrder
};