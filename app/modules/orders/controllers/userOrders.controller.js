// const { delete } = require('request');

// const { config } = require('aws-sdk');

/**
 * Created by Majid on 5/22/2018.
 */
const // passport = require('passport'),
    winston = require('winston'),
    _ = require('lodash'),
    moment = require('moment'),
    asyncLib = require('async'),
    distance = require('google-distance'),
    request = require('request'),
    responseModule = require('../../../../config/response'),
    globalLib = require('../../globals/global.library.js'),
    jsonKeys = require('../../socketIo/socket_keys'),
    logController = require('../../logger/controller/logging.controller'),
    stripeLib = require('../../stripe/stripe.library'),
    orderHelper = require('./helpers/orders.helper'),
    mongoose = require('mongoose'),
    accounts = mongoose.model('accounts'),
    ratings = mongoose.model('ratings'),
    settings = mongoose.model('settings'),
    packageSizes = mongoose.model('packageSizes'),
    orders = mongoose.model('orders'),
    orderNotifications = mongoose.model('orderNotifications'),
    orderTransactions = mongoose.model('orderTransactions'),
    convert = require('xml-js'),
    promoCodes = mongoose.model('promoCodes'),
    userPromos = mongoose.model('userPromos'),
    deliveryCharges = mongoose.model('deliveryCharges'),
    stripeConnectedAccounts = mongoose.model('stripeConnectedAccounts'),
    cities = mongoose.model('cities'),
    products = mongoose.model('products'),
    stripeCustomers = mongoose.model('stripeCustomers');

distance.apiKey = config.googleMapsAPI;

let getPackageSizes = async (req, res, next) => {
    let distanceKm = parseFloat(req.query.distance) || 0;
    if (distanceKm == 0) {
        return packageSizes.find({}).then(packageSizesFound => {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Package size list fetched successfully.',
                data: {
                    packageSizes: packageSizesFound,
                    // chargesPerKm: req.settingsFound.deliveryChargesPerKm,
                    chargesPerKm: 0,
                    // vatPercentage: parseFloat(req.settingsFound.vatChargesPercentage),
                    vatPercentage: 0,
                    paymentMethod: req.paymentMethod || {},
                    isPaymentMethodExist: (req.paymentMethod === null) ? false : true
                }
            });
        }).catch(err => {
            logController.createLog('error', 'high', 'Package size list fetching.', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: 31000
            });
        });
    } else {
        let deliveryChargesData = await deliveryCharges.find({}).lean(),
            baseCharges = await settings.findOne({}, {
                deliverBaseCharges: 1
            }).lean();
        let priceRange = deliveryChargesData.find(range => {
            if (distanceKm) {
                return (parseFloat(distanceKm.toFixed(2)) >= parseFloat(range.startRange.toFixed(2))) && (parseFloat(distanceKm.toFixed(2)) <= parseFloat(range.endRange.toFixed(2)));
            }
        });

        let deliveryAmount = priceRange && priceRange.charges ? priceRange.charges : 0;
        deliveryAmount = deliveryAmount + parseFloat(baseCharges.deliverBaseCharges || 0);
        return packageSizes.find({}).then(packageSizesFound => {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Package size list fetched successfully.',
                data: {
                    packageSizes: packageSizesFound,
                    chargesPerKm: deliveryAmount,
                    // vatPercentage: parseFloat(req.settingsFound.vatChargesPercentage),
                    vatPercentage: 0,
                    paymentMethod: req.paymentMethod || {},
                    isPaymentMethodExist: (req.paymentMethod === null) ? false : true
                }
            });
        }).catch(err => {
            logController.createLog('error', 'high', 'Package size list fetching.', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: 31000
            });
        });
    }
};

let customPickUp = (req, res, next) => {
    const pickUpAddress = _.trim(req.body.pickUpAddress),
        pickUpLat = parseFloat(req.body.pickUpLat),
        pickUpLong = parseFloat(req.body.pickUpLong),
        deliveryAddress = _.trim(req.body.deliveryAddress),
        deliveryLat = parseFloat(req.body.deliveryLat),
        deliveryLong = parseFloat(req.body.deliveryLong),
        pickUpItems = req.body.pickUpItems || null,
        packageSizeId = req.body.packageSizeId,
        isFragile = req.body.isFragile,
        distance = req.body.distance,
        orderNote = _.trim(req.body.orderNote) || '',
        pickUpCity = _.trim(req.body.pickUpCity) || '',
        pickUpPostalCode = _.trim(req.body.pickUpPostalCode) || '',
        deliveryCity = _.trim(req.body.deliveryCity) || '',
        deliveryPostalCode = _.trim(req.body.deliveryPostalCode) || '';

    let // packageSizeObj = null,
        deliveryAmount = 0,
        vatAmount = 0,
        settingsObj = null,
        cityFilter = {
            isArchive: false,
            $or: [{
                    'areaCoordinatesPolygon': {
                        $geoIntersects: {
                            $geometry: {
                                'type': 'Point',
                                'coordinates': [pickUpLong, pickUpLat]
                            }
                        }
                    }
                },
                {
                    'areaCoordinatesMultiPolygon': {
                        $geoIntersects: {
                            $geometry: {
                                'type': 'Point',
                                'coordinates': [pickUpLong, pickUpLat]
                            }
                        }
                    }
                }
            ]
            /* ,
                         $and: [
                         {
                         $or:[
                         {
                         "areaCoordinatesPolygon": {
                         $geoIntersects: {
                         $geometry:{
                         "type" : "Point",
                         "coordinates" : [ pickUpLong, pickUpLat ]
                         }
                         }
                         }
                         },
                         {
                         "areaCoordinatesMultiPolygon": {
                         $geoIntersects: {
                         $geometry:{
                         "type" : "Point",
                         "coordinates" : [ pickUpLong, pickUpLat ]
                         }
                         }
                         }
                         }
                         ]
                         },
                         {
                         $or:[
                         {
                         "areaCoordinatesPolygon": {
                         $geoIntersects: {
                         $geometry:{
                         "type" : "Point",
                         "coordinates" : [ deliveryLong, deliveryLat ]
                         }
                         }
                         }
                         },
                         {
                         "areaCoordinatesMultiPolygon": {
                         $geoIntersects: {
                         $geometry:{
                         "type" : "Point",
                         "coordinates" : [ deliveryLong, deliveryLat ]
                         }
                         }
                         }
                         }
                         ]
                         }
                         ]*/
        },
        cityId = null;

    if (pickUpItems && pickUpItems.length > 0) {
        pickUpItems.forEach((item, index) => {
            if (!item.name) {
                throw {
                    msgCode: 31002
                };
            }
        });
    } else {
        throw {
            msgCode: 31001
        };
    }

    if (distance <= 0) {
        throw {
            msgCode: 31019
        };
    }
    let orderObject = {};
    return cities.find(cityFilter).then(cityFound => {
        if (cityFound.length > 0) {
            cityId = cityFound[0]._id;
            return cityFound;
            // return cities.find({
            //     isArchive: false,
            //     $or: [{
            //         'areaCoordinatesPolygon': {
            //             $geoIntersects: {
            //                 $geometry: {
            //                     'type': 'Point',
            //                     'coordinates': [deliveryLong, deliveryLat]
            //                 }
            //             }
            //         }
            //     },
            //         {
            //             'areaCoordinatesMultiPolygon': {
            //                 $geoIntersects: {
            //                     $geometry: {
            //                         'type': 'Point',
            //                         'coordinates': [deliveryLong, deliveryLat]
            //                     }
            //                 }
            //             }
            //         }
            //     ]
            // });
        } else {
            throw {
                msgCode: 31060
            };
        }
    }).then(cityFound => {
        if (cityFound.length > 0) {
            return settings.findOne({});
        } else {

            throw {
                msgCode: 31060
            };
        }
    }).then(settingsFound => {
        if (settingsFound) {
            settingsObj = settingsFound;
            return packageSizes.findOne({
                _id: packageSizeId
            });
        } else {
            throw {
                msgCode: 31023
            };
        }
    }).then(packageSizeFound => {
        if (packageSizeFound) {

            deliveryAmount = distance * settingsObj.deliveryChargesPerKm;

            // let vatChargesPercentage = req.settingsFound.vatChargesPercentage;
            // vatAmount = deliveryAmount * (vatChargesPercentage / 100);

            let driverPercentage = req.settingsFound.driverPercentage || 65,
                driverAmount = deliveryAmount * (driverPercentage / 100),
                appChargesFromDriver = deliveryAmount - driverAmount;

            orderObject = {
                userId: req.user._id,
                status: 1,
                statusText: config.orderStatuses[1],
                pickUpAddress: {
                    address: pickUpAddress,
                    location: {
                        type: 'Point',
                        coordinates: [pickUpLong, pickUpLat]
                    },
                    city: pickUpCity,
                    postalCode: pickUpPostalCode
                },
                deliveryAddress: {
                    address: deliveryAddress,
                    location: {
                        type: 'Point',
                        coordinates: [deliveryLong, deliveryLat]
                    },
                    city: deliveryCity,
                    postalCode: deliveryPostalCode
                },
                orderNote: orderNote,
                'orderDateTimes.orderDate': moment().unix(),
                'amounts.deliveryAmount': driverAmount,
                'amounts.deliveryChargesPerKm': settingsObj.deliveryChargesPerKm,
                'amounts.appChargesAmount': packageSizeFound.charges,
                'amounts.deliveryAppChargesAmount': appChargesFromDriver,
                'amounts.totalAmount': packageSizeFound.charges + deliveryAmount + vatAmount,
                'amounts.vatCharges': vatAmount,
                type: 2,
                items: pickUpItems,
                isPickUpFragile: isFragile,
                distance: distance,
                packageSizeId: packageSizeId,
                cityId: cityId,
                routePoints: {
                    type: 'LineString',
                    coordinates: req.routePoints
                }
            };
            let orderAmount = packageSizeFound.charges + deliveryAmount + vatAmount + appChargesFromDriver;
            req.totalAmount = orderAmount;
            return customPickUpTransaction(req, res, next);

        } else {
            throw {
                msgCode: 31022
            };
        }

    }).then(transacData => {
        if (transacData) {
            let newOrder = new orders(orderObject);
            return newOrder.save((err, data) => {
                orderTransactions.update({
                    _id: transacData._id
                }, {
                    orderId: data._id
                }, function (resp) {

                });
            });
        }
    }).then(orderCreated => {

        if (orderCreated) {
            responseModule.successResponse(res, {
                success: 1,
                message: 'Order created successfully.',
                data: {
                    order: orderCreated
                }
            });
            orders.populate(orderCreated, [{
                path: 'userId'
            }, {
                path: 'packageSizeId'
            }]).then(orderPopulated => {
                return orderHelper.searchSpForOrders(orderPopulated);
            });
        } else {
            throw {
                msgCode: 31021
            };
        }
    }).catch(err => {
        console.log(err);
        logController.createLog('error', 'high', 'Custom Pickup.', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 31021
        });
    });

};

let customPickUpOrder = async (req, res, next) => {
    try {
        const pickUpAddress = _.trim(req.body.pickUpAddress),
            pickUpLat = parseFloat(req.body.pickUpLat),
            pickUpLong = parseFloat(req.body.pickUpLong),
            deliveryAddress = _.trim(req.body.deliveryAddress),
            deliveryLat = parseFloat(req.body.deliveryLat),
            deliveryLong = parseFloat(req.body.deliveryLong),
            pickUpItems = req.body.pickUpItems || null,
            packageSizeId = req.body.packageSizeId,
            isFragile = req.body.isFragile,
            distance = req.body.distance,
            orderNote = _.trim(req.body.orderNote) || '',
            pickUpCity = _.trim(req.body.pickUpCity) || '',
            isVendorOrdered = req.body.isVendorOrdered || false,
            pickUpPostalCode = _.trim(req.body.pickUpPostalCode) || '',
            deliveryCity = _.trim(req.body.deliveryCity) || '',
            deliveryPostalCode = _.trim(req.body.deliveryPostalCode) || '',
            deliveryChargesData = await deliveryCharges.find({}).lean(),
            baseCharges = await settings.findOne({}, {
                deliverBaseCharges: 1
            }).lean();

        let // packageSizeObj = null,
            deliveryAmount = 0,
            settingsObj = null,
            cityFilter = {
                isArchive: false,
                $or: [{
                        'areaCoordinatesPolygon': {
                            $geoIntersects: {
                                $geometry: {
                                    'type': 'Point',
                                    'coordinates': [pickUpLong, pickUpLat]
                                }
                            }
                        }
                    },
                    {
                        'areaCoordinatesMultiPolygon': {
                            $geoIntersects: {
                                $geometry: {
                                    'type': 'Point',
                                    'coordinates': [pickUpLong, pickUpLat]
                                }
                            }
                        }
                    }
                ]
            },
            cityId = null;

        if (pickUpItems && pickUpItems.length > 0) {
            pickUpItems.forEach((item, index) => {
                if (!item.name) {
                    throw {
                        msgCode: 31002
                    };
                }
            });
        } else {
            throw {
                msgCode: 31001
            };
        }

        if (distance <= 0) {
            throw {
                msgCode: 31019
            };
        }
        let orderObject = {};
        return cities.find(cityFilter).then(cityFound => {
            if (cityFound.length > 0) {
                cityId = cityFound[0]._id;
                return cityFound;
                // return cities.find({
                //     isArchive: false,
                //     $or: [{
                //         'areaCoordinatesPolygon': {
                //             $geoIntersects: {
                //                 $geometry: {
                //                     'type': 'Point',
                //                     'coordinates': [deliveryLong, deliveryLat]
                //                 }
                //             }
                //         }
                //     },
                //         {
                //             'areaCoordinatesMultiPolygon': {
                //                 $geoIntersects: {
                //                     $geometry: {
                //                         'type': 'Point',
                //                         'coordinates': [deliveryLong, deliveryLat]
                //                     }
                //                 }
                //             }
                //         }
                //     ]
                // });
            } else {
                throw {
                    msgCode: 31060
                };
            }
        }).then(cityFound => {
            if (cityFound.length > 0) {
                return settings.findOne({});
            } else {

                throw {
                    msgCode: 31060
                };
            }
        }).then(settingsFound => {
            if (settingsFound) {
                settingsObj = settingsFound;
                return packageSizes.findOne({
                    _id: packageSizeId
                });
            } else {
                throw {
                    msgCode: 31023
                };
            }
        }).then(packageSizeFound => {
            if (packageSizeFound) {

                let priceRange = deliveryChargesData.find(range => {
                    if (distance) {
                        return (parseFloat(distance.toFixed(2)) >= parseFloat(range.startRange.toFixed(2))) && (parseFloat(distance.toFixed(2)) <= parseFloat(range.endRange.toFixed(2)));
                    }
                });
                deliveryAmount = priceRange && priceRange.charges ? priceRange.charges : 0;
                deliveryAmount = packageSizeFound.charges + deliveryAmount + parseFloat(baseCharges.deliverBaseCharges || 0);

                // let vatChargesPercentage = req.settingsFound.vatChargesPercentage;
                // const vatAmount = deliveryAmount * (vatChargesPercentage / 100);

                let driverPercentage = req.settingsFound.driverPercentage || 65,
                    driverAmount = deliveryAmount * (driverPercentage / 100),
                    appChargesFromDriver = deliveryAmount - driverAmount,
                    isOrderDoneByMerchant = false;

                if (req.query.hasOwnProperty('isOrderDoneByMerchant') && req.query.isOrderDoneByMerchant == 'true') {
                    isOrderDoneByMerchant = true;
                }

                orderObject = {
                    userId: req.user._id,
                    status: 1,
                    statusText: config.orderStatuses[1],
                    pickUpAddress: {
                        address: pickUpAddress,
                        location: {
                            type: 'Point',
                            coordinates: [pickUpLong, pickUpLat]
                        },
                        city: pickUpCity,
                        postalCode: pickUpPostalCode
                    },
                    deliveryAddress: {
                        address: deliveryAddress,
                        location: {
                            type: 'Point',
                            coordinates: [deliveryLong, deliveryLat]
                        },
                        city: deliveryCity,
                        postalCode: deliveryPostalCode
                    },
                    orderNote: orderNote,
                    'orderDateTimes.orderDate': moment().unix(),
                    'amounts.deliveryAmount': driverAmount,
                    'amounts.deliveryChargesPerKm': settingsObj.deliveryChargesPerKm,
                    'amounts.appChargesAmount': packageSizeFound.charges,
                    'amounts.deliveryAppChargesAmount': appChargesFromDriver,
                    'amounts.totalAmount': deliveryAmount,
                    'amounts.userCustomerId': req.customerId || '',
                    // 'amounts.vatCharges': vatAmount,
                    type: 2,
                    items: pickUpItems,
                    isPickUpFragile: isFragile,
                    deliveryType: 2,
                    distance: distance,
                    packageSizeId: packageSizeId,
                    isVendorOrdered,
                    cityId: cityId,
                    routePoints: {
                        type: 'LineString',
                        coordinates: req.routePoints
                    },
                    isOrderDoneByMerchant: isOrderDoneByMerchant
                };
                let orderAmount = packageSizeFound.charges + deliveryAmount + appChargesFromDriver;
                req.totalAmount = orderAmount;
                return new orders(orderObject).save();

            } else {
                throw {
                    msgCode: 31022
                };
            }

        }).then(orderCreated => {
            if (orderCreated) {
                req.orderCreated = orderCreated;

                return next();

            } else {
                throw {
                    msgCode: 31021
                };
            }
        }).catch(err => {
            console.log(err);
            logController.createLog('error', 'high', 'Custom Pickup.', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: err.msgCode || 31021
            });
        });
    } catch (err) {
        console.log(err);
        logController.createLog('error', 'high', 'Custom Pickup.', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 31021
        });
    }


};

let checkoutOrder = (req, res, next) => {
    let // orderDetails = req.body.orderDetails,
        vatAmount = 0,
        productsFound = req.productsFound,
        merchantId = req.merchantId,
        // merchantDataArray = req.merchantDataArray,
        merchantName = req.merchantName,
        merchantCity = req.merchantCity,
        merchantAppChargesPercentage = req.merchantAppChargesPercentage,
        merchantAddress = req.merchantAddress,
        merchantType = req.merchantType,
        isPreparationTimeRequire = req.isPreparationTimeRequired,
        merchantLocation = req.merchantLocation,
        adminSettings = req.settingsFound,
        defaultAddress = req.defaultAddress,
        totalProductsAmount = req.totalProductsAmount,
        discountAppliedOnAmount = req.discountAppliedOnAmount,
        deliveryAddress = {},
        // orderProduct = {},
        // orderProducts = [],
        deliveryDistance = 0,
        deliveryChargesPerKm = req.settingsFound.deliveryChargesPerKm || 0,
        deliveryAmount = 0,
        coordinates = [],
        priceRange = {};

    if (!productsFound || !productsFound.length) {
        return next({
            msgCode: 31026
        });
    }

    let promise = new Promise((resolve, reject) => {
        if (defaultAddress != null) {
            deliveryAddress = {
                address: defaultAddress.description,
                location: defaultAddress.location,
                city: defaultAddress.city,
                postalCode: defaultAddress.postalCode
            };
            let geocodeUrl = 'https://maps.googleapis.com/maps/api/directions/json?origin=' +
                merchantLocation.coordinates[1] + ',' + merchantLocation.coordinates[0] + '&destination=' +
                defaultAddress.location.coordinates[1] + ',' + defaultAddress.location.coordinates[0] + '&alternatives=true&key=' + config.googleMapsAPI;

            return request(geocodeUrl, function (error, response, body) {
                response = JSON.parse(body);
                if (response.status == 'OK' && response.routes.length > 0) {

                    let shortestRoute = 0,
                        route = {},
                        steps = [];

                    response.routes.forEach(routeLoaded => {
                        if (shortestRoute === 0) {
                            shortestRoute = routeLoaded.legs[0].distance.value;
                            route = routeLoaded;
                            steps = route.legs[0].steps;
                        } else if (shortestRoute > routeLoaded.legs[0].distance.value) {
                            shortestRoute = routeLoaded.legs[0].distance.value;
                            route = routeLoaded;
                            steps = route.legs[0].steps;
                        }
                    });
                    deliveryDistance = route.legs[0].distance.value > 1000 ? route.legs[0].distance.value : 1000;
                    // deliveryDistance = globalLib.findDistanceLatLng(merchantLocation.coordinates[1], merchantLocation.coordinates[0], defaultAddress.location.coordinates[1], defaultAddress.location.coordinates[0]);
                    // deliveryDistance = deliveryDistance * 1.3;

                    steps.forEach((step, index) => {
                        coordinates.push([step.start_location.lng, step.start_location.lat]);
                        if (index === steps.length - 1) {
                            coordinates.push([step.end_location.lng, step.end_location.lat]);
                        }
                    });
                    if (coordinates.length === 0) {
                        reject({
                            msgCode: 31061
                        });
                    }
                    return resolve();
                } else {
                    return reject({
                        msgCode: 31061
                    });
                }

            });

            /* return distance.get({index: null, origin: merchantLocation.coordinates[1] + ',' + merchantLocation.coordinates[0],
             destination:  defaultAddress.location.coordinates[1] + ',' + defaultAddress.location.coordinates[0], mode: 'driving', units: 'metric'}, (err, data) => {
             deliveryDistance = data ? data.distanceValue >= 1000 ? data.distanceValue : 1000 : 1000;
             resolve();
             });*/
        } else {
            deliveryDistance = 0;
            return resolve();
        }
    });
    promise.then(() => {

        priceRange = adminSettings.chargeRange.find(range => {
            return (totalProductsAmount >= range.startRange) && (totalProductsAmount <= range.endRange);
        });

        deliveryAmount = priceRange && priceRange.charges ? priceRange.charges : 0;

        let vatChargesPercentage = adminSettings.vatChargesPercentage;
        vatAmount = parseFloat((deliveryAmount * (vatChargesPercentage / 100)).toFixed(2));
        let driverPercentage = adminSettings.driverPercentage || 65,
            driverAmount = parseFloat((deliveryAmount * (driverPercentage / 100)).toFixed(2)),
            appChargesFromDriver = parseFloat((deliveryAmount - driverAmount).toFixed(2));

        let promoDiscountedAmount = 0,
            promoType = 0,
            promoCodeId = null;

        if (req.promoCode) {
            if (req.promoCode.applicantType >= 0 && req.promoCode.applicantType <= 3) {
                promoType = 1;
                if (req.promoCode.promoType === 0) {
                    if (discountAppliedOnAmount >= req.promoCode.maxDiscount) {
                        promoDiscountedAmount = req.promoCode.maxDiscount;
                    } else {
                        promoDiscountedAmount = discountAppliedOnAmount;
                    }
                } else if (req.promoCode.promoType === 1) {
                    promoDiscountedAmount = discountAppliedOnAmount * (req.promoCode.percentage / 100);
                    if (discountAppliedOnAmount >= promoDiscountedAmount) {
                        if (promoDiscountedAmount >= req.promoCode.maxDiscount) {
                            if (discountAppliedOnAmount >= req.promoCode.maxDiscount) {
                                promoDiscountedAmount = req.promoCode.maxDiscount;
                            } else {
                                promoDiscountedAmount = discountAppliedOnAmount;
                            }
                        }
                    } else {
                        promoDiscountedAmount = discountAppliedOnAmount;
                    }
                }
            } else if (req.promoCode.applicantType === 4) {
                promoType = 2;
                if (req.promoCode.promoType === 0) {
                    if (deliveryAmount >= req.promoCode.maxDiscount) {
                        promoDiscountedAmount = req.promoCode.maxDiscount;
                    } else {
                        promoDiscountedAmount = deliveryAmount;
                    }
                } else if (req.promoCode.promoType === 1) {
                    promoDiscountedAmount = deliveryAmount * (req.promoCode.percentage / 100);
                    if (promoDiscountedAmount >= req.promoCode.maxDiscount) {
                        promoDiscountedAmount = req.promoCode.maxDiscount;
                    }
                }

                let newDeliveryAmount = parseFloat((deliveryAmount - promoDiscountedAmount).toFixed(2));
                vatAmount = newDeliveryAmount * (vatChargesPercentage / 100);
            }
        }

        // let totalAmountwithoutdiscount = parseFloat((totalProductsAmount + deliveryAmount + vatAmount).toFixed(2));
        // let totalAmountwithdiscount = parseFloat(((totalProductsAmount + deliveryAmount + vatAmount) - promoDiscountedAmount).toFixed(2));
        // console.log('without Discount total =>' + totalAmountwithoutdiscount);
        // console.log('with Discount total =>' + totalAmountwithdiscount);

        let orderObject = {
            userId: req.user._id,
            status: 0,
            statusText: config.orderStatuses[0],
            pickUpAddress: {
                address: merchantAddress,
                location: merchantLocation,
                city: merchantCity
            },
            isPreparationTimeRequire: isPreparationTimeRequire,
            deliveryAddress: deliveryAddress,
            distance: parseFloat(deliveryDistance / 1000),
            orderDateTimes: {
                orderDate: moment().unix()
            },
            amounts: {
                orderAmount: totalProductsAmount,
                deliveryAmount: driverAmount,
                deliveryChargesPerKm: deliveryChargesPerKm,
                appChargesPercentage: merchantAppChargesPercentage,
                appChargesAmount: totalProductsAmount * (merchantAppChargesPercentage / 100),
                deliveryAppChargesAmount: appChargesFromDriver,
                totalAmount: parseFloat(((totalProductsAmount + deliveryAmount + vatAmount) - promoDiscountedAmount).toFixed(2)),
                vatCharges: vatAmount,
                promoType: promoType,
                promoCodeDiscount: promoDiscountedAmount,
                promoCodeId: promoCodeId,
            },
            products: productsFound,
            merchantId: merchantId,
            type: 1,
            cityId: req.merchantDetails.merchantData.cityId,
            routePoints: {
                type: 'LineString',
                coordinates: coordinates
            }
        };

        let newOrder = new orders(orderObject);
        return newOrder.save();
    }).then(orderCreated => {
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Order checkout successfully.',
            data: {
                isAgeVerificationRequired: false,
                ageRestrictionText: req.settingsFound.ageRestrictionText || '',
                ageForProductRestriction: req.settingsFound.ageForProductRestriction || 0,
                orderDetails: {
                    orderId: orderCreated._id,
                    products: orderCreated.products,
                    deliveryCharges: orderCreated.amounts.deliveryAmount + orderCreated.amounts.deliveryAppChargesAmount,
                    totalAmount: orderCreated.amounts.totalAmount,
                    merchantName,
                    merchantType,
                    merchantAddress: orderCreated.pickUpAddress.address,
                    deliveryAddress: defaultAddress || {},
                    vatAmount: orderCreated.amounts.vatCharges,
                    promoCodeDiscount: orderCreated.amounts.promoCodeDiscount,
                    promoType: orderCreated.amounts.promoType,
                }
            }
        });
    }).catch(err => {
        winston.error(err);
        logController.createLog('error', 'high', 'Order checkout', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 31035
        });
    });
};

let isYourCurrentCityExist = async (req, res, next) => {
    try {
        if (parseInt(req.body.deliveryType) === 2) {
            let // merchantCity = req.merchantCity,
                merchantDataArray = req.merchantDataArray,
                merchantCoordinates = merchantDataArray[0].merchantLocation.coordinates;

            let distance = globalLib.findDistanceLatLng(req.latLong.latitude, req.latLong.longitude, merchantCoordinates[1], merchantCoordinates[0]);
            distance = distance / 1000;

            let ifCityDoesNotExist = false;

            if (distance < req.settingsFound.nearByRadiusInKm) {
                ifCityDoesNotExist = true;
            }

            if (!ifCityDoesNotExist) {
                return next({
                    msgCode: 31099
                });
            }
        }
        return next();
    } catch (err) {
        winston.error(err);
    }
};

let orderPostMethod = async (req, res, next) => {

    let // orderDetails = req.body.orderDetails,
        // vatAmount = 0,
        productsFound = req.productsFound,
        merchantId = req.merchantId,
        isChangeRequired = req.body.isChangeRequired || false,
        changeType = req.body.changeType || 0,
        merchantDataArray = req.merchantDataArray,
        // merchantName = req.merchantName,
        // merchantCity = req.merchantCity,
        merchantAppChargesPercentage = req.merchantAppChargesPercentage,
        // merchantAddress = req.merchantAddress,
        // merchantType = req.merchantType,
        isPreparationTimeRequire = req.isPreparationTimeRequired,
        merchantLocation = req.merchantLocation,
        // adminSettings = req.settingsFound,
        defaultAddress = req.defaultAddress,
        // totalProductsAmount = req.totalProductsAmount,
        // discountAppliedOnAmount = req.discountAppliedOnAmount,
        deliveryAddress = {},
        deliveryDistance = 0,
        deliveryChargesPerKm = req.settingsFound.deliveryChargesPerKm || 0,
        // deliveryAmount = 0,
        coordinates = [],
        merchantPricing = [],
        deliveryType = parseInt(req.body.deliveryType),
        // priceRange = {},
        promoType = 0,
        promoCodeId = null,
        baseCharges = await settings.findOne({}, {
            deliverBaseCharges: 1,
            freeDeliveryBaseAmount: 1
        }).lean(),
        isDeliveryFree = false;

    let promise = new Promise(async (resolve, reject) => {
        if (defaultAddress != null) {
            deliveryAddress = {
                address: defaultAddress.description,
                location: defaultAddress.location,
                city: defaultAddress.city,
                postalCode: defaultAddress.postalCode
            };

            let geocodeUrl = 'https://maps.googleapis.com/maps/api/directions/json?origin=' +
                merchantLocation.coordinates[1] + ',' + merchantLocation.coordinates[0] + '&destination=' +
                defaultAddress.location.coordinates[1] + ',' + defaultAddress.location.coordinates[0] + '&key=' + config.googleMapsAPI,
                wayPoints = [];

            let uniqMerchantDataArray = _.uniqBy(merchantDataArray, 'merchantId');
            if (uniqMerchantDataArray && uniqMerchantDataArray.length) {
                uniqMerchantDataArray.forEach(element => {
                    wayPoints.push(element.merchantLocation.coordinates[1] + ',' + element.merchantLocation.coordinates[0]);
                });
            }
            let singleMerchant = true;
            if (uniqMerchantDataArray && uniqMerchantDataArray.length && uniqMerchantDataArray.length > 1) {
                singleMerchant = true;
                _.pullAt(wayPoints, [0]);
                wayPoints = wayPoints.join('|');
                geocodeUrl = 'https://maps.googleapis.com/maps/api/directions/json?origin=' +
                    merchantLocation.coordinates[1] + ',' + merchantLocation.coordinates[0] + '&destination=' +
                    defaultAddress.location.coordinates[1] + ',' + defaultAddress.location.coordinates[0] + '&waypoints=' + wayPoints + '&key=' + config.googleMapsAPI;
            }

            return request(geocodeUrl, async (error, response, body) => {
                response = JSON.parse(body);
                if (response.status == 'OK' && response.routes.length > 0) {
                    let route = response.routes[0],
                        legs = route.legs,
                        merchantIdsArray = _.uniq(productsFound.map(id => {
                            return id.merchantId.toString();
                        }));

                    for (let count = 0; count < merchantIdsArray.length; count++) {
                        let requestProduts = req.body.products.filter(id => {
                                return id.merchantId.toString() === merchantIdsArray[count].toString();
                            }),
                            findMerchatAppCharges = uniqMerchantDataArray.find(data => {
                                return data.merchantId.toString() === merchantIdsArray[count].toString();
                            }),
                            productTotalAmounts = await getTotalProductsAmount(requestProduts, req.products),
                            connectedAccountId = await stripeConnectedAccounts.findOne({
                                accountId: merchantIdsArray[count]
                            });

                        if (singleMerchant) {
                            let shortestRoute = 0,
                                route = {},
                                steps = [];

                            response.routes.forEach(routeLoaded => {
                                if (shortestRoute === 0) {
                                    shortestRoute = routeLoaded.legs[0].distance.value;
                                    route = routeLoaded;
                                    steps = route.legs[0].steps;
                                } else if (shortestRoute > routeLoaded.legs[0].distance.value) {
                                    shortestRoute = routeLoaded.legs[0].distance.value;
                                    route = routeLoaded;
                                    steps = route.legs[0].steps;
                                }
                            });
                            deliveryDistance = parseFloat(route.legs[0].distance.value > 1000 ? route.legs[0].distance.value : 1000) / 1000;
                            // deliveryDistance = globalLib.findDistanceLatLng(merchantLocation.coordinates[1], merchantLocation.coordinates[0], defaultAddress.location.coordinates[1], defaultAddress.location.coordinates[0]);
                            // deliveryDistance = deliveryDistance * 1.33;
                            // deliveryDistance = parseFloat((deliveryDistance > 1000 ? deliveryDistance : 1000) / 1000);
                        } else {
                            deliveryDistance = parseFloat(route.legs[0].distance.value > 1000 ? route.legs[0].distance.value : 1000) / 1000;
                        }

                        let costBreakDown = await calculateOrderAmount(req.settingsFound, deliveryType, productTotalAmounts, req.promoCode, deliveryDistance, findMerchatAppCharges.merchantAppChargesPercentage || 0);

                        // if (costBreakDown.isPromoGreator === true) {
                        //     return next({
                        //         msgCode: 310100
                        //     });
                        // }
                        promoType = costBreakDown.promoType || 0;
                        promoCodeId = costBreakDown.promoCodeId || null;

                        costBreakDown.isDeliveryFree = isDeliveryFree;
                        if (isDeliveryFree === true) {
                            costBreakDown.totalAmount = totalAmount - deliveryAmount;
                        }

                        merchantPricing.push({
                            merchantId: merchantIdsArray[count],
                            connectedAccountId: connectedAccountId && connectedAccountId.connectedAccountId || '',
                            deliveryDistance: parseFloat(deliveryDistance),
                            deliveryCharges: parseFloat(costBreakDown.deliveryAmount) || 0,
                            driverAmount: parseFloat(costBreakDown.driverAmount) || 0,
                            orderAmount: parseFloat(costBreakDown.orderAmount) || 0,
                            deliveryAppChargesAmount: costBreakDown.deliveryAppChargesAmount || 0,
                            // appChargesAmount: (findMerchatAppCharges && findMerchatAppCharges.merchantAppChargesPercentage) * ((parseFloat(costBreakDown.orderAmount) - (parseFloat(costBreakDown.deliveryAmount) || 0)) / 100) || 0,
                            appChargesAmount: (findMerchatAppCharges && findMerchatAppCharges.merchantAppChargesPercentage) * (parseFloat(costBreakDown.orderAmount) / 100) || 0,
                            totalProductsAmount: parseFloat(costBreakDown.totalAmount) > 0 ? parseFloat(costBreakDown.totalAmount) : 0,
                            discountAppliedOnAmount: productTotalAmounts.discountAppliedOnAmount,
                            promoDiscount: costBreakDown.promoCodeDiscount || 0,
                            promoType: costBreakDown.promoType || 0,
                            promoCodeId: costBreakDown.promoCodeId || '',
                            status: 0,
                            statusText: 'Open'
                        });
                    }

                    if (singleMerchant) {
                        let shortestRoute = 0,
                            route = {},
                            steps = [];

                        response.routes.forEach(routeLoaded => {
                            if (shortestRoute === 0) {
                                shortestRoute = routeLoaded.legs[0].distance.value;
                                route = routeLoaded;
                                steps = route.legs[0].steps;
                            } else if (shortestRoute > routeLoaded.legs[0].distance.value) {
                                shortestRoute = routeLoaded.legs[0].distance.value;
                                route = routeLoaded;
                                steps = route.legs[0].steps;
                            }
                        });
                        deliveryDistance = route.legs[0].distance.value > 1000 ? route.legs[0].distance.value : 1000;
                    } else {
                        deliveryDistance = route.legs[0].distance.value > 1000 ? route.legs[0].distance.value : 1000;
                    }

                    if (merchantLocation.coordinates[0] === defaultAddress.location.coordinates[0] && defaultAddress.location.coordinates[1] === merchantLocation.coordinates[1]) {
                        coordinates.push(
                            [-0.057742,
                                51.6250828
                            ], [-0.0580088,
                                51.6258363
                            ], [-0.0559179,
                                51.6303849
                            ]
                        );
                    } else {
                        legs.forEach(element => {
                            let steps = element.steps;
                            element.steps.forEach((step, index) => {
                                coordinates.push([step.start_location.lng, step.start_location.lat]);
                                if (index === steps.length - 1) {
                                    coordinates.push([step.end_location.lng, step.end_location.lat]);
                                }
                            });
                        });
                    }

                    if (coordinates.length === 0) {
                        reject({
                            msgCode: 31061
                        });
                    }
                    return resolve();
                } else {
                    return reject({
                        msgCode: 31061
                    });
                }

            });

        } else {
            deliveryDistance = 0;
            let merchantIdsArray = _.uniq(productsFound.map(id => {
                return id.merchantId.toString();
            }));
            let uniqMerchantDataArray = _.uniqBy(merchantDataArray, 'merchantId');
            for (let count = 0; count < merchantIdsArray.length; count++) {
                let requestProduts = req.body.products.filter(id => {
                        return id.merchantId.toString() === merchantIdsArray[count].toString();
                    }),
                    productTotalAmounts = await getTotalProductsAmount(requestProduts, req.products),
                    // connectedAccountId = await stripeConnectedAccounts.findOne({accountId: merchantIdsArray[count]}),
                    // deliveryDistance = parseFloat((route.legs[count].distance.value > 1000 ? route.legs[count].distance.value : 1000) / 1000),
                    costBreakDown = await calculateOrderAmount(req.settingsFound, deliveryType, productTotalAmounts, req.promoCode, null, null);

                promoType = costBreakDown.promoType || 0;
                promoCodeId = costBreakDown.promoCodeId || null;
                let findMerchatAppCharges = uniqMerchantDataArray.find(data => {
                    return data.merchantId.toString() === merchantIdsArray[count].toString();
                });
                merchantPricing.push({
                    merchantId: merchantIdsArray[count],
                    // connectedAccountId: connectedAccountId && connectedAccountId.connectedAccountId || '',
                    deliveryDistance: parseFloat(deliveryDistance),
                    deliveryCharges: parseFloat(costBreakDown.deliveryAmount) || 0,
                    driverAmount: parseFloat(costBreakDown.driverAmount) || 0,
                    orderAmount: parseFloat(costBreakDown.orderAmount) || 0,
                    deliveryAppChargesAmount: costBreakDown.deliveryAppChargesAmount || 0,
                    // appChargesAmount: findMerchatAppCharges && findMerchatAppCharges.merchantAppChargesPercentage * ((parseFloat(costBreakDown.orderAmount) - (parseFloat(costBreakDown.deliveryAmount) || 0)) / 100) || 0,
                    appChargesAmount: findMerchatAppCharges && findMerchatAppCharges.merchantAppChargesPercentage * (parseFloat(costBreakDown.orderAmount) / 100) || 0,
                    totalProductsAmount: parseFloat(costBreakDown.totalAmount) > 0 ? parseFloat(costBreakDown.totalAmount) : 0,
                    discountAppliedOnAmount: productTotalAmounts.discountAppliedOnAmount,
                    promoDiscount: costBreakDown.promoCodeDiscount || 0,
                    promoType: costBreakDown.promoType || 0,
                    promoCodeId: costBreakDown.promoCodeId || '',
                    status: 0,
                    statusText: 'Open'
                });
            }
            return resolve();
        }
    });
    promise.then(() => {
        if (!productsFound || !productsFound.length) {
            return next({
                msgCode: 31026
            });
        }

        let appChargesFromDriver = 0,
            promoDiscountedAmount = 0,
            deliveryAmount = 0,
            totalProductsAmount = 0,
            appChargesAmount = 0,
            orderAmount = 0,
            pickupLocation = {};

        merchantPricing.forEach(element => {
            deliveryAmount = deliveryAmount + element.deliveryCharges;
            // deliveryAmount = deliveryAmount;
            totalProductsAmount = totalProductsAmount + element.totalProductsAmount;
            orderAmount = orderAmount + element.orderAmount;
            appChargesFromDriver = appChargesFromDriver + element.deliveryAppChargesAmount;
            promoDiscountedAmount = promoDiscountedAmount + element.promoDiscount;
            appChargesAmount = appChargesAmount + element.appChargesAmount;
        });
        // totalProductsAmount = totalProductsAmount + deliveryAmount;

        if (merchantDataArray && merchantDataArray.length) {
            productsFound.forEach(element => {
                if (typeof element.image === 'string') {
                    element.image = element.image || '';
                } else {
                    element.image = element.image[0] || '';
                }
                let merchantFound = merchantDataArray.find(data => {
                    return data.merchantId.toString() === element.merchantId.toString();
                });
                if (merchantFound) {
                    element.isPreparationTimeRequire = merchantFound.isPreparationTimeRequire || false;
                    element.statusText = 'Pending';
                }
            });

            if (coordinates && !coordinates.length) {
                coordinates.push(
                    [-0.057742,
                        51.6250828
                    ], [-0.0580088,
                        51.6258363
                    ], [-0.0559179,
                        51.6303849
                    ]
                );
                pickupLocation = {
                    coordinates: [
                        0,
                        0
                    ],
                    type: 'Point'
                };
            }

            if (orderAmount >= baseCharges.freeDeliveryBaseAmount && parseInt(req.body.deliveryType) === 2) {
                isDeliveryFree = true;
            }
            if (isDeliveryFree === true) {
                totalProductsAmount = parseFloat(totalProductsAmount) - parseFloat(deliveryAmount);
                if (merchantPricing && merchantPricing.length) {
                    for (let i = 0; i < merchantPricing.length; i++) {
                        merchantPricing[i].totalProductsAmount = parseFloat(merchantPricing[i].totalProductsAmount) - parseFloat(merchantPricing[i].deliveryCharges);
                    }
                }
            }

            if (totalProductsAmount && totalProductsAmount < 150 && parseInt(req.body.paymentMethod) === 2) {
                return next({ msgCode: 310109 });
            } 

            let orderObject = {
                userId: req.user._id,
                status: 0,
                statusText: config.orderStatuses[0],
                pickUpAddress: {
                    address: req.merchantAddress || '',
                    location: req.merchantLocation || {},
                    city: req.merchantCity || ''
                },
                isPreparationTimeRequire: isPreparationTimeRequire,
                deliveryAddress: {
                    address: defaultAddress && defaultAddress.description || '',
                    location: defaultAddress && defaultAddress.location || pickupLocation,
                    city: defaultAddress && defaultAddress.city || '',
                    postalCode: defaultAddress && defaultAddress.postalCode || ''
                },
                distance: parseFloat(deliveryDistance / 1000),
                orderDateTimes: {
                    orderDate: moment().unix()
                },
                amounts: {
                    orderAmount: parseFloat(orderAmount),
                    deliveryAmount: deliveryAmount,
                    deliveryChargesPerKm: deliveryChargesPerKm,
                    appChargesPercentage: merchantAppChargesPercentage,
                    // appChargesAmount: totalProductsAmount * (merchantAppChargesPercentage / 100),
                    appChargesAmount,
                    deliveryAppChargesAmount: appChargesFromDriver,
                    totalAmount: parseFloat(((totalProductsAmount)).toFixed(2)),
                    // totalAmount: parseFloat(((totalProductsAmount) - promoDiscountedAmount).toFixed(2)),
                    // vatCharges: vatAmount,
                    promoType: promoType,
                    promoCodeDiscount: promoDiscountedAmount,
                    promoCodeId: promoCodeId,
                    merchantPricing: merchantPricing,
                    userCustomerId: req.customerId || ''
                },
                deliveryType: parseInt(req.body.deliveryType),
                products: productsFound,
                merchantId: merchantId,
                isChangeRequired,
                changeType,
                isPreOrder: false,
                type: 1,
                isDeliveryFree,
                paymentMethod: parseInt(req.body.paymentMethod) || 0,
                // cityId: req.merchantDetails.merchantData.cityId || '',
                routePoints: {
                    type: 'LineString',
                    coordinates: coordinates
                }
            };

            return new orders(orderObject).save();
        }
    }).then((orderCreated) => {

        req.orderCreated = orderCreated;
        return next();
    }).catch(err => {
        winston.error(err);
        logController.createLog('error', 'high', 'Order checkout', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 31035
        });
    });
};

let manageStockAvailabilityMethod = async (req, res, next) => {
    try {
        let productsData = req.orderCreated.products || [];
        if (productsData && productsData.length) {
            asyncLib.forEachSeries(productsData, (data, cb) => {
                if (data) {
                    let quantity = parseInt(data.quantity);
                    products.update({
                        _id: data.productId
                    }, {
                        $inc: {
                            stockAvailable: -quantity
                        }
                    }).exec();
                }
                cb();
            }, err => {
                if (err) {
                    winston.error('Checking Stripe Status Cron Error: ', err);
                    return next({
                        msgCode: 310104
                    });
                }
            });
        }
        return next();

    } catch (err) {
        console.log(err);
        logController.createLog('error', 'high', 'Order checkout', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 310104
        });
    }
};

let stripCreateUserTransection = async (req, res, next) => {
    try {
        let orderData = req.orderCreated;

        let conversionRate = req.settingsFound && req.settingsFound.ruppesToDollarConversionRate || 185.5,
            actualAmount = orderData && orderData.amounts && parseFloat(orderData.amounts.totalAmount) || 0;

        let orderAmount = parseFloat((actualAmount/conversionRate).toFixed(2));

        if (parseInt(orderData.paymentMethod) === 2) {
            let data = {
                amount: orderAmount,
                currency: 'GBP',
                customer: orderData && orderData.amounts && _.trim(orderData.amounts.userCustomerId) || ''
            };

            if (data.amount > 0) {
                let stripeCust = await stripeCustomers.findOne({
                    customerId: data.customer
                });

                data.id = stripeCust.default_source;
                data.orderId = orderData._id;
                req.chargeFromUser = await stripeLib.escrowPaymentV2(data);
            }

            if (req.chargeFromUser && req.chargeFromUser.error && req.chargeFromUser.error.message) {
                await orders.remove({
                    _id: orderData._id
                }).exec();
                // return next({ msgCode: 31094 });
                return responseModule.errorResponse(res, req.chargeFromUser.error.message);
            } else {
                if (req.orderCreated.type == 1) {
                    await confirmOrderMethod(orderData._id, orderData.products, req.user._id);
                } else {
                    let orderPopulated = await orders.populate(orderData, [{
                        path: 'userId'
                    }, {
                        path: 'packageSizeId'
                    }]);

                    orderHelper.searchSpForOrders(orderPopulated);
                }
            }
            let activateCreatedJob = await orders.findOneAndUpdate({
                _id: orderData._id
            }, {
                $set: {
                    'amounts.chargedAmountFromUser': data.amount,
                    'amounts.isUserCharged': true,
                    'amounts.userChargedId': req.chargeFromUser.id,
                    'amounts.userTransactionId': req.chargeFromUser.charges.data[0].id
                }
            }, {
                new: true
            });

            if (!activateCreatedJob) {
                return next({
                    msgCode: 31095
                });
            }

        }

        if (orderData && orderData.amounts && orderData.amounts.promoCodeId) {
            await userPromos.findOneAndUpdate({
                userId: req.user._id,
                promoCodeId: orderData.amounts.promoCodeId
            }, {
                $inc: {
                    usedCount: 1
                }
            }, {
                new: true
            });
        }

        if (req.orderCreated.type == 1) {
            await confirmOrderMethod(orderData._id, orderData.products, req.user._id);
        } else {
            let orderPopulated = await orders.populate(orderData, [{
                path: 'userId'
            }, {
                path: 'packageSizeId'
            }]);

            orderHelper.searchSpForOrders(orderPopulated);
        }
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Order checkout successfully.',
            data: {
                isAgeVerificationRequired: false,
                ageRestrictionText: req.settingsFound.ageRestrictionText || '',
                ageForProductRestriction: req.settingsFound.ageForProductRestriction || 0,
                orderDetails: {
                    orderId: orderData._id,
                    products: orderData.products,
                    deliveryCharges: orderData.amounts.deliveryAmount + orderData.amounts.deliveryAppChargesAmount,
                    totalAmount: orderData.amounts.totalAmount,
                    merchantName: req.merchantName,
                    merchantType: req.merchantType,
                    merchantAddress: orderData.pickUpAddress.address,
                    deliveryAddress: orderData || {},
                    vatAmount: orderData.amounts.vatCharges,
                    promoCodeDiscount: orderData.amounts.promoCodeDiscount,
                    promoType: orderData.amounts.promoType,
                }
            }
        });
        // }
    } catch (err) {

        console.log(err);
        logController.createLog('error', 'high', 'Order checkout', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 31035
        });
    }
};

let customPickUpTransaction = (req, res, next) => {

    return new Promise((resolve, reject) => {
        let orderPayment = {
            CUST_NBR: config.epx_creds.CUST_NBR,
            MERCH_NBR: config.epx_creds.MERCH_NBR,
            DBA_NBR: config.epx_creds.DBA_NBR,
            TERMINAL_NBR: config.epx_creds.TERMINAL_NBR,
            TRAN_TYPE: config.epx_creds.TRAN_TYPE,
            ACCOUNT_NBR: (req.body.accountNumber),
            EXP_DATE: (req.body.expiryDate),
            CARD_ENT_METH: config.epx_creds.CARD_ENT_METH,
            BATCH_ID: config.epx_creds.BATCH_ID,
            TRAN_NBR: config.epx_creds.TRAN_NBR,
            CVV2: (req.body.cvv),
            AMOUNT: req.totalAmount.toFixed(2)
        };

        const url = config.epx_creds.url;
        let data = {
            form: orderPayment
        };
        request.post(
            url,
            data,
            function (err, httpResponse, body) {
                body = convert.xml2json(body, {
                    compact: true,
                    spaces: 2
                });
                let AUTH_RESP = JSON.parse(body);
                let respFieldArray = AUTH_RESP.RESPONSE.FIELDS.FIELD;
                let errCode = '';
                console.log(err);
                console.log(body);
                console.log('*********!');
                if (respFieldArray.length > 0) {
                    respFieldArray.find((element) => {
                        if (element._attributes.KEY == 'AUTH_RESP') {
                            errCode = element._text;
                            if (element._text == '00') {
                                let cardNo = respFieldArray.find((element) => {
                                    if (element._attributes.KEY == 'AUTH_MASKED_ACCOUNT_NBR') {
                                        return element._text;
                                    }
                                });

                                let cardT = respFieldArray.find((element) => {
                                    if (element._attributes.KEY == 'AUTH_CARD_TYPE') {
                                        return element._text;
                                    }
                                });
                                cardT._text = getCardType(cardT._text);
                                let transactionData = {
                                    amount: orderPayment.AMOUNT,
                                    status: 'Approved',
                                    cardNum: cardNo._text,
                                    cardType: cardT._text
                                };

                                let orderTrans = new orderTransactions(transactionData);

                                orderTrans.save((err, transacData) => {
                                    if (err) {
                                        return reject({
                                            msgCode: 31064
                                        });
                                    }

                                    resolve(transacData);
                                });
                            } else {
                                respFieldArray.find((element) => {
                                    if (element._attributes.KEY == 'AUTH_RESP_TEXT') {
                                        let err = errCode ? checkEpXErr(errCode) : 31065;
                                        return reject({
                                            msgCode: err
                                        });
                                        // return responseModule.errorResponse(res,err);
                                    }
                                });
                            }
                        }
                    });
                } else {
                    return reject({
                        msgCode: 31065
                    });
                }
            });
    });
};

let makeTransaction = (req, res, next) => {
    let orderId = req.body.orderId;
    if (!req.orderDetails.products || !req.orderDetails.products.length) {
        return next({
            msgCode: 31044
        });
    }

    try {

        if (config.epx_creds.isEnabled) {
            let orderPayment = {
                CUST_NBR: config.epx_creds.CUST_NBR,
                MERCH_NBR: config.epx_creds.MERCH_NBR,
                DBA_NBR: config.epx_creds.DBA_NBR,
                TERMINAL_NBR: config.epx_creds.TERMINAL_NBR,
                TRAN_TYPE: config.epx_creds.TRAN_TYPE,
                ACCOUNT_NBR: (req.body.accountNumber),
                EXP_DATE: (req.body.expiryDate),
                CARD_ENT_METH: config.epx_creds.CARD_ENT_METH,
                BATCH_ID: config.epx_creds.BATCH_ID,
                TRAN_NBR: config.epx_creds.TRAN_NBR,
                CVV2: (req.body.cvv),
                AMOUNT: req.orderDetails.amounts.totalAmount.toFixed(2)
            };

            const url = config.epx_creds.url;
            let data = {
                form: orderPayment
            };

            request.post(url, data, (err, httpResponse, body) => {
                if (err) {
                    return next({
                        msgCode: 31065
                    });
                } else {
                    body = convert.xml2json(body, {
                        compact: true,
                        spaces: 2
                    });
                    let AUTH_RESP = JSON.parse(body);
                    let respFieldArray = AUTH_RESP.RESPONSE.FIELDS.FIELD;
                    let errCode = '';
                    if (respFieldArray.length > 0) {
                        respFieldArray.find((element) => {
                            if (element._attributes.KEY == 'AUTH_RESP') {
                                errCode = element._text;
                                if (element._text == '00') {
                                    let cardNo = respFieldArray.find((element) => {
                                        if (element._attributes.KEY == 'AUTH_MASKED_ACCOUNT_NBR') {
                                            return element._text;
                                        }
                                    });

                                    let cardT = respFieldArray.find((element) => {
                                        if (element._attributes.KEY == 'AUTH_CARD_TYPE') {
                                            return element._text;
                                        }
                                    });
                                    cardT._text = getCardType(cardT._text);
                                    let transactionData = {
                                        orderId: orderId,
                                        amount: orderPayment.AMOUNT,
                                        status: 'Approved',
                                        cardNum: cardNo._text,
                                        cardType: cardT._text
                                    };

                                    let orderTrans = new orderTransactions(transactionData);

                                    orderTrans.save((err) => {
                                        if (err) {
                                            return next({
                                                msgCode: 31064
                                            });
                                        }

                                        return next();
                                    });
                                } else {
                                    respFieldArray.find((element) => {
                                        if (element._attributes.KEY == 'AUTH_RESP') {
                                            let err = errCode ? checkEpXErr(errCode) : 31065;
                                            return next({
                                                msgCode: err
                                            });
                                        }
                                    });
                                }
                            }
                        });
                    } else {
                        return next({
                            msgCode: 31065
                        });
                    }
                }
            });
        } else {
            return next();
        }
    } catch (err) {
        console.log(err);
        console.log('*********3');
        return next({
            msgCode: 31065
        });
    }
};

let getCardType = (cardTypeValue) => {
    cardTypeValue = typeof (cardTypeValue) != 'string' ? cardTypeValue.toString() : cardTypeValue;
    switch (cardTypeValue) {
        case '0':
            return 'Maestro';
        case '1':
            return 'Solo Card';
        case '2':
            return 'Switch Card';
        case '3':
            return 'China Union';
        case '4':
            return 'Citi Private Label';
        case 'J':
            return 'JCB';
        case 'L':
            return 'Private';
        case 'M':
            return 'MasterCard';
        case 'N':
            return 'Diners';
        case 'O':
            return 'Other Debit';
        case 'R':
            return 'Discover';
        case 'S':
            return 'American Express';
        case 'V':
            return 'Visa';
        default:
            return 'Other';
    }
};
let checkEpXErr = (key) => {
    key = typeof (key) != 'string' ? key.toString() : key;
    switch (key) {
        case 'RR':
            return 31065;
        case 'EB':
            return 31066;
        case '03':
            return 31067;
        case '06':
            return 31068;
        case '12':
            return 31069;
        case '13':
            return 31070;
        case '14':
            return 31071;
        case '19':
            return 31072;
        case '21':
            return 31073;
        case '25':
            return 31074;
        case '52':
            return 31075;
        case '53':
            return 31076;
        case '58':
            return 31077;
        case '61':
            return 31078;
        case '76':
        case '77':
            return 31079;
        case '78':
            return 31080;
        case '80':
            return 31081;
        case 'E1':
            return 31082;
        case '30':
            return 31083;
        case '33':
        case '54':
            return 31084;
        default:
            return 31065;
    }
};
let confirmOrder = (req, res, next) => {
    let orderId = req.body.orderId,
        merchantId = req.orderDetails.merchantId._id;

    let socketNotificationData = {
            orderId: orderId,
            message: 'You have received a new order request.'
        },
        orderNotificationObject = {
            orderId: req.orderDetails._id,
            merchantId: req.orderDetails.merchantId._id,
            deviceType: req.orderDetails.merchantId.merchantData.deviceType || '',
            deviceToken: req.orderDetails.merchantId.merchantData.deviceToken || '',
            orderStatus: config.orderStatusesNumbers[1],
            orderStatusText: config.orderStatuses[1]
        };

    return orders.findOneAndUpdate({
        _id: orderId
    }, {
        status: config.orderStatusesNumbers[1],
        statusText: config.orderStatuses[1],
        'orderDateTimes.orderDate': moment().unix()
    }, {
        new: true
    }).then(orderConfirmed => {
        if (!orderConfirmed) {
            return next({
                msgCode: 31037
            });
        }
        return new orderNotifications(orderNotificationObject).save();
    }).then(notificationCreated => {
        if (notificationCreated) {
            return orderNotifications.count({
                merchantId: merchantId,
                isRead: false
            });
        } else {
            throw {
                msgCode: 31049
            };
        }
    }).then(newNotificationBadge => {
        socketNotificationData.badge = newNotificationBadge;

        if (req.orderDetails && req.orderDetails.amounts && req.orderDetails.amounts.promoCodeId) {
            userPromos.findOneAndUpdate({
                    userId: res.user._id,
                    promoCodeId: req.orderDetails.amounts.promoCodeId
                }, {
                    $inc: {
                        usedCount: 1
                    }
                }, {
                    new: true
                })
                .then((err, updatedUserPromo) => {
                    if (err) {
                        winston.error(err);
                    }
                });
        }

        sendingEmailOnOrder(orderId);

        globalLib.sendSocketDataAndNotification(jsonKeys.newOrder, null, merchantId, 'merchant', socketNotificationData.message, socketNotificationData, socketNotificationData);
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Waiting for acceptance by merchant.',
            data: {
                orderId
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Confirm order', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 31037
        });
    });
};


let confirmOrderMethod = async (orderId, products, userId) => {
    let merchantIds = products.map(ids => ids.merchantId),
        findMerchantData = await accounts.find({
            _id: {
                $in: merchantIds
            }
        }).lean(),
        orderNotificationArray = [],
        socketNotificationData = {};

        console.log('findMerchantData', findMerchantData);
    if (findMerchantData && findMerchantData.length) {
        findMerchantData.forEach(element => {
            socketNotificationData = {
                orderId: orderId,
                message: 'You have received a new order request.'
            };
            orderNotificationArray.push({
                userId: userId,
                orderId: orderId,
                merchantId: element._id,
                deviceType: element.merchantData.deviceType || '',
                deviceToken: element.merchantData.deviceToken || '',
                orderStatus: config.orderStatusesNumbers[1],
                orderStatusText: config.orderStatuses[1]
            });
        });
    }

    console.log(orderId);

    let orderConfirmed = await orders.findOneAndUpdate({
        _id: orderId
    }, {
        status: config.orderStatusesNumbers[1],
        statusText: config.orderStatuses[1],
        'orderDateTimes.orderDate': moment().unix()
    }, {
        new: true
    });

    if (!orderConfirmed) {
        return next({
            msgCode: 31037
        });
    }
    let notificationCreated = await orderNotifications.insertMany(orderNotificationArray);
    if (notificationCreated) {
        if (orderNotificationArray && orderNotificationArray.length) {
            orderNotificationArray.forEach(async element => {
                let newNotificationBadge = await orderNotifications.count({
                    merchantId: element.merchantId,
                    isRead: false
                });
                socketNotificationData.badge = newNotificationBadge;
                await globalLib.sendSocketDataAndNotification(jsonKeys.newOrder, null, element.merchantId, 'merchant', socketNotificationData.message, socketNotificationData, socketNotificationData);
            });
        }
        await sendingEmailOnOrderPosting(orderId);
        return true;
    }

    // if (req.orderDetails && req.orderDetails.amounts && req.orderDetails.amounts.promoCodeId) {
    //     userPromos.findOneAndUpdate({ userId: res.user._id, promoCodeId: req.orderDetails.amounts.promoCodeId }, { $inc: { usedCount: 1 } }, { new: true })
    //         .then((err, updatedUserPromo) => {
    //             if (err) {
    //                 winston.error(err);
    //             }
    //         });
    // }

    // }catch(err) {
    //     logController.createLog('error', 'high', 'Confirm order', 'user', req.user._id, { err }, req.clientIp);
    //     return next({ msgCode: err.msgCode || 31037 });
    // };
};

let sendingEmailOnOrder = (orderId) => {

    orders.findOne({
        _id: orderId
    }).populate('merchantId').then(orderData => {

        let vars = {
                url: 'https://ondemanddelivery.merchant.ondemandstartup.com/order/' + orderId,
                orderId: orderData.orderId,
                orderDate: moment(orderData.createdAt, 'hh:mm A MM/DD/YYYY').tz('America/Nassau').format('hh:mm A, MM/DD/YYYY'),
                totalAmount: orderData.amounts.totalAmount,
                Products: orderData.products
            },
            text = 'Order Received';
        globalLib.sendEmail(orderData.merchantId.email, text, vars, 'order_email');

    });

};

let sendingEmailOnOrderPosting = async (orderId) => {

    let orderData = await orders.findOne({
        _id: orderId
    }).populate('products.merchantId').lean();


    let vars = {
            url: 'https://ondemanddelivery.merchant.ondemandstartup.com/order/' + orderId,
            orderId: orderData.orderId,
            orderDate: moment(orderData.createdAt, 'hh:mm A MM/DD/YYYY').tz('America/Nassau').format('hh:mm A, MM/DD/YYYY'),
            totalAmount: orderData.amounts.totalAmount || 0,
            Products: orderData.products,
            discount: orderData.amounts.promoCodeDiscount || 0,
            deliveryAmount: orderData.amounts.deliveryAmount || 0
        },
        text = 'Order Received';
    let products = _.uniqBy(orderData.products, 'merchantId._id');
    if (products && products.length) {
        for (let i = 0; i < products.length; i++) {
            vars.name = products[i].merchantId.merchantData.name;
            vars.merchantId = products[i].merchantId._id;
            let findAllMerchants = orderData.amounts.merchantPricing.find(data => {
                return data.merchantId.toString() === products[i].merchantId._id.toString();
            });
            if (findAllMerchants) {
                vars.totalAmount = findAllMerchants && findAllMerchants.totalProductsAmount || 0;
                vars.discount = findAllMerchants && findAllMerchants.promoDiscount || 0;
                vars.deliveryAmount = findAllMerchants && findAllMerchants.deliveryCharges || 0;
            }
            await globalLib.sendEmail(products[i].merchantId.email, text, vars, 'order_email');
        }
    }
};

let updateInstructions = (req, res, next) => {
    let orderId = req.body.orderId,
        productId = req.body.productId,
        instructions = req.body.instructions || '';

    return orders.findOneAndUpdate({
            _id: orderId,
            'products.productId': productId
        }, {
            'products.$.instructions': instructions
        }, {
            new: true
        })
        .then(orderInstructionUpdated => {
            if (!orderInstructionUpdated) {
                return next({
                    msgCode: 31041
                });
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Instructions are updated successfully.',
                data: {}
            });
        }).catch(err => {
            logController.createLog('error', 'high', 'Update Instructions', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: 31041
            });
        });
};

let removeProductFromOrder = (req, res, next) => {

    let orderId = req.body.orderId,
        orderDetails = req.orderDetails,
        productId = req.body.productId,
        updatedObj = {},
        productDetails = null,
        // productAmount = 0,
        vatAmount = 0,
        productIndex = req.body.productIndex || 0;
    if (orderDetails.products && orderDetails.products.length) {
        productDetails = orderDetails.products.find(product => {
            return product.productId.equals(productId);
        });
    }

    if (!productDetails) {
        return next({
            msgCode: 31042
        });
    }

    if (orderDetails.products.length === 1) {
        return next({
            msgCode: 31059
        });
    }
    return orders.findOneAndUpdate({
            _id: orderId
        }, {
            $unset: {
                ['products.' + productIndex]: 1
            }
        }, {
            new: true
        })
        .then(updatedDoc => {
            let totalPrice = 0;
            updatedDoc.products.map(elem => {
                if (elem != null) {
                    let discountPrice = 0;
                    if (elem.discountedPrice > 0) {
                        discountPrice = elem.discountedPrice;
                    }
                    totalPrice = (elem.price * elem.quantity) - discountPrice;
                }
            });
            let priceRange = req.settingsFound.chargeRange.find(range => {
                return (totalPrice >= range.startRange) && (totalPrice <= range.endRange);
            });
            let deliveryAmount = priceRange.charges;
            let vatChargesPercentage = req.settingsFound.vatChargesPercentage;
            vatAmount = deliveryAmount * (vatChargesPercentage / 100);
            let driverPercentage = req.settingsFound.driverPercentage || 65,
                driverAmount = deliveryAmount * (driverPercentage / 100),
                appChargesFromDriver = deliveryAmount - driverAmount;


            updatedObj = {
                'amounts.orderAmount': totalPrice,
                'amounts.appChargesAmount': totalPrice * (orderDetails.amounts.appChargesPercentage / 100),
                'amounts.vatCharges': vatAmount,
                'amounts.deliveryAmount': driverAmount,
                'amounts.deliveryAppChargesAmount': appChargesFromDriver,
                'amounts.totalAmount': totalPrice + deliveryAmount + vatAmount
            };
            return orders.findOneAndUpdate({
                _id: orderId
            }, {
                $set: updatedObj
            }, {
                new: true
            });
        }).then(updatedOrderDetail => {
            let resultObj = {
                totalAmount: updatedOrderDetail.amounts.totalAmount,
                vatAmount: updatedOrderDetail.amounts.vatCharges,
                deliveryCharges: updatedOrderDetail.amounts.deliveryAmount + updatedOrderDetail.amounts.deliveryAppChargesAmount
            };
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Product is removed successfully.',
                data: resultObj
            });

        })
        .catch(err => {
            console.log(err);
            logController.createLog('error', 'high', 'Update Instructions', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: 31042
            });
        });
};

let fetchInstructions = (req, res, next) => {
    let orderId = req.body.orderId,
        productId = req.body.productId,
        productDetails = null;
    // instructions = '';

    return orders.findOne({
        _id: orderId
    }, {
        products: 1
    }).then(productsFound => {
        if (!productsFound) {
            return next({
                msgCode: 31045
            });
        }
        if (!productsFound.products || !productsFound.products.length) {
            return next({
                msgCode: 31045
            });
        }

        productDetails = productsFound.products.find(product => {
            return product.productId.equals(productId);
        });
        if (!productDetails) {
            return next({
                msgCode: 31045
            });
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Product instructions are fetched successfully.',
            data: {
                instructions: productDetails.instructions || ''
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Fetch Instructions', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: 31045
        });
    });
};

let updateDeliveryAddressOfOrder = (req, res, next) => {
    let orderId = req.body.orderId,
        // addressId = req.body.addressId,
        addressDetails = req.addressDetails,
        orderDetails = req.orderDetails,
        pickUpLocation = orderDetails.pickUpAddress.location,
        // deliveryDistance = 0,
        // deliveryAmount = 0,
        deliveryChargesPerKm = req.settingsFound.deliveryChargesPerKm || 0;

    if (orderDetails.deliveryAddress) {
        if (orderDetails.deliveryAddress.location) {
            if (orderDetails.deliveryAddress.location.coordinates && orderDetails.deliveryAddress.location.coordinates.length) {
                if (addressDetails.location.coordinates && addressDetails.location.coordinates.length) {
                    if (addressDetails.location.coordinates[0] === orderDetails.deliveryAddress.location.coordinates[0] &&
                        addressDetails.location.coordinates[1] === orderDetails.deliveryAddress.location.coordinates[1]) {
                        return next({
                            msgCode: 31048
                        });
                    }
                }
            }
        }
    }

    return distance.get({
        index: null,
        origin: pickUpLocation.coordinates[1] + ',' + pickUpLocation.coordinates[0],
        destination: addressDetails.location.coordinates[1] + ',' + addressDetails.location.coordinates[0],
        mode: 'driving',
        units: 'metric'
    }, (err, data) => {
        // deliveryDistance = data ? data.distanceValue >= 1000 ? data.distanceValue : 1000 : 1000;
        // deliveryAmount = (deliveryDistance / 1000) * deliveryChargesPerKm;

        let updatedObj = {
            'deliveryAddress.address': addressDetails.description,
            'deliveryAddress.location': addressDetails.location,
            'deliveryAddress.postalCode': addressDetails.postalCode,
            'deliveryAddress.city': addressDetails.city,
            'amounts.deliveryChargesPerKm': deliveryChargesPerKm
            // 'amounts.deliveryAmount': deliveryAmount,
            //  'amounts.totalAmount': req.orderDetails.amounts.orderAmount + deliveryAmount
        };

        return orders.findOneAndUpdate({
            _id: orderId
        }, {
            $set: updatedObj
        }, {
            new: true
        }).then(addressUpdated => {
            if (!addressUpdated) {
                return next({
                    msgCode: 31047
                });
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Delivery address is updated successfully.',
                data: {
                    // deliveryAmount: deliveryAmount,
                    //  totalAmount: req.orderDetails.amounts.orderAmount + deliveryAmount,
                    orderId: addressUpdated.orderId || 0,
                    deliveryAddress: {
                        _id: addressDetails._id,
                        description: addressDetails.description || '',
                        postalCode: addressDetails.postalCode || '',
                        city: addressDetails.city || ''
                    }
                }
            });
        }).catch(err => {
            logController.createLog('error', 'high', 'Order delivery address update', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: 31047
            });
        });
    });
};

let fetchOrdersList = (req, res, next) => {
    let listType = req.query.listType || 1,
        limit = parseInt(req.query.limit) || 10,
        offset = parseInt(req.query.offset) || 0,
        filters = {
            userId: req.user._id
        },
        fields = {
            status: 1,
            statusText: 1,
            merchantId: 1,
            spId: 1,
            'amounts.totalAmount': 1,
            'amounts.merchantPricing': 1,
            orderDateTimes: 1,
            'products.productId': 1,
            pickUpAddress: 1,
            deliveryAddress: 1,
            deliveryType: 1,
            orderId: 1,
            type: 1,
            items: 1
        };

    if (listType == 1) {
        console.log('Helllloooooo');
        Object.assign(filters, {
            $or: [{
                status: {
                    $gt: 0
                }
            }, {
                status: {
                    $in: [0, 1, 2, 3, 4, 5, 6, 13]
                }
            }]
        });
    } else {
        Object.assign(filters, {
            status: {
                $in: [7, 8, 9, 10, 11, 12, 15]
            }
        });
    }

    return orders.find(filters, fields).populate({
            path: 'merchantId',
            select: 'merchantData.name merchantData.currentLocation'
        })
        .populate({
            path: 'spId',
            select: 'spData.currentLocation spData.phoneNumber spData.firstName spData.lastName spData.profileImage'
        }).sort({
            'orderDateTimes.orderDate': -1
        }).limit(limit).skip(offset).lean().then(ordersFound => {
            ordersFound.forEach(order => {
                order.merchantName = order.type == 1 ? order.merchantId.merchantData.name : 'Custom Pickup';
                order.totalAmount = order.amounts.totalAmount;
                order.orderId = order.orderId || 0;

                order.totalItems = order.type == 1 ? order.products.length : order.items.length;
                order.orderDate = order.orderDateTimes.orderDate;
                order.arrivalTime = order.orderDateTimes.arrivalTime || 0;
                let vendorCount = order.amounts.merchantPricing ? order.amounts.merchantPricing.length - 1 : 0;

                if (order.type == 1) {
                    order.vendorCount = vendorCount;
                } else if (order.type == 2) {
                    order.vendorCount = 0;
                }

                delete order.amounts;
                delete order.products;
                delete order.orderDateTimes;
                delete order.type;

                if (listType == 1) {
                    delete order.orderDateTimes;
                    order.currentLocation = {};
                    order.currentLocation.lat = order.status === 5 ?
                        order.spId ? order.spId.spData ? order.spId.spData.currentLocation.coordinates[1] : 0 : 0 :
                        order.pickUpAddress ? order.pickUpAddress.location ? order.pickUpAddress.location.coordinates ? order.pickUpAddress.location.coordinates[1] : 0 : 0 : 0;

                    order.currentLocation.long = order.status === 5 ?
                        order.spId ? order.spId.spData ? order.spId.spData.currentLocation.coordinates[0] : 0 : 0 :
                        order.pickUpAddress ? order.pickUpAddress.location ? order.pickUpAddress.location.coordinates ? order.pickUpAddress.location.coordinates[0] : 0 : 0 : 0;

                    order.deliveryLocation = {};

                    order.deliveryLocation.lat = order.deliveryAddress ? order.deliveryAddress.location ? order.deliveryAddress.location.coordinates ? order.deliveryAddress.location.coordinates[1] : 0 : 0 : 0;

                    order.deliveryLocation.long = order.deliveryAddress ? order.deliveryAddress.location ? order.deliveryAddress.location.coordinates ? order.deliveryAddress.location.coordinates[0] : 0 : 0 : 0;
                    order.spName = order.spId ? order.spId.spData ? order.spId.spData.firstName + ' ' + order.spId.spData.lastName + ' (Driver)' : '' : '';
                    order.spImage = order.spId ? order.spId.spData ? order.spId.spData.profileImage : '' : '',
                        order.spPhoneNumber = order.spId ? order.spId.spData ? order.spId.spData.phoneNumber : '' : '';
                    order.pickUpLocation = {
                        lat: order.pickUpAddress ? order.pickUpAddress.location ? order.pickUpAddress.location.coordinates[1] : 0 : 0,
                        long: order.pickUpAddress ? order.pickUpAddress.location ? order.pickUpAddress.location.coordinates[0] : 0 : 0
                    };
                } else {
                    order.orderDate = moment(order.orderDate * 1000).fromNow();
                }
                order.spId = (order.spId != null) ? order.spId._id : '';
                delete order.merchantId;
                delete order.pickUpAddress;
                delete order.deliveryAddress;
            });

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Order list fetched successfully.',
                data: {
                    ordersFound
                }
            });
        }).catch(err => {
            console.log(err);
            logController.createLog('error', 'high', 'Fetching order list.', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: 32005
            });
        });
};

let fetchOrdersDetails = async (req, res, next) => {
    const orderId = _.trim(req.params.orderId);

    let fields = {
        status: 1,
        statusText: 1,
        orderDateTimes: 1,
        spId: 1,
        deliveryAddress: 1,
        pickUpAddress: 1,
        products: 1,
        items: 1,
        type: 1,
        amounts: 1,
        orderId: 1,
        orderNote: 1,
        packageSizeId: 1,
        isDeliveryFree: 1,
        distance: 1,
        deliveryType: 1,
        paymentMethod: 1,
        isChangeRequired:1,
        changeType:1,
    };

    return orders.findOne({
            _id: orderId
        }, fields).populate('packageSizeId').populate({
            path: 'spId',
            select: 'spData.firstName spData.lastName spData.currentLocation spData.profileImage spData.phoneNumber'
        })
        .populate({
            path: 'products.merchantId',
            populate: {
                path: 'merchantData.merchantTypeId',
                model: 'merchantTypes'
            }
        })
        .lean()
        .then(async orderFound => {
            let spName = orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.firstName + ' ' + orderFound.spId.spData.lastName : '' : '';
            let payment = await orderTransactions.findOne({
                orderId: orderId
            });

            if (orderFound.products && orderFound.products.length) {
                orderFound.products.forEach(element => {
                    let merchantObj = {
                        merchantId: element.merchantId ? element.merchantId._id.toString() : '',
                        merchantName: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.name : '' : '',
                        merchantTypeName: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.merchantTypeId ? element.merchantId.merchantData.merchantTypeId.name : '' : '' : '',
                        merchantAddress: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.address : '' : '',
                        merchantPhoneNumber: element.merchantId ? element.merchantId.merchantData ? element.merchantId.merchantData.phoneNumber : '' : ''
                    };
                    if (parseInt(orderFound.deliveryType) === 1) {
                        if (parseInt(element.status) === 3) {
                            element.statusText = 'Ready For Pickup';
                        }
                    }
                    delete element.merchantId;
                    element.merchantId = merchantObj.merchantId || '';
                    element.merchantName = merchantObj.merchantName || '';
                    element.merchantTypeName = merchantObj.merchantTypeName || '';
                    element.merchantAddress = merchantObj.merchantAddress || '';
                    element.merchantPhoneNumber = merchantObj.merchantPhoneNumber || '';
                });
            }
            if (orderFound && orderFound.type === 2) {
                if (parseInt(orderFound.deliveryType) === 1) {
                    if (parseInt(orderFound.status) === 3) {
                        orderFound.statusText = 'Ready For Pickup';
                    }
                }
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order details fetched successfully.',
                    data: {
                        orderDetails: {
                            orderId: orderFound._id,
                            status: orderFound.status,
                            randomId: orderFound.orderId || 0,
                            deliveryType: orderFound.deliveryType,
                            isChangeRequired: orderFound.isChangeRequired,
                            changeType: orderFound.changeType,
                            spName: spName !== '' ? spName : '',
                            spImage: orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.profileImage : '' : '',
                            spPhoneNumber: orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.phoneNumber : '' : '',
                            spId: (orderFound.spId != null) ? orderFound.spId._id : '',
                            spLocation: {
                                lat: orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.currentLocation ? orderFound.spId.spData.currentLocation.coordinates[1] : 0 : 0 : 0,
                                long: orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.currentLocation ? orderFound.spId.spData.currentLocation.coordinates[0] : 0 : 0 : 0
                            },
                            orderDate: orderFound.orderDateTimes.orderDate,
                            type: orderFound.type,
                            products: orderFound.products,
                            costBreakDown: {
                                // deliveryCharges: orderFound.amounts.deliveryAmount + orderFound.amounts.deliveryAppChargesAmount,
                                // deliveryCharges: orderFound.amounts.deliveryAmount,
                                deliveryCharges: orderFound.amounts.totalAmount,
                                orderAmount: orderFound.amounts.orderAmount,
                                totalAmount: orderFound.amounts.totalAmount,
                                tipAmount: orderFound.amounts.driverTipAmount || 0,
                                vatAmount: orderFound.amounts.vatCharges,
                                isDeliveryFree: false,
                                promoCodeDiscount: orderFound.amounts.promoCodeDiscount,
                                promoType: orderFound.amounts.promoType,
                            },
                            // merchantName: orderFound.merchantId ? orderFound.merchantId.merchantData ? orderFound.merchantId.merchantData.name : '' : '',
                            // merchantType: orderFound.merchantId ? orderFound.merchantId.merchantData ? orderFound.merchantId.merchantData.merchantTypeId ? orderFound.merchantId.merchantData.merchantTypeId.name : '' : '' : '',
                            // merchantAddress: orderFound.pickUpAddress.address,
                            // merchantPhoneNumber: orderFound.merchantId ? orderFound.merchantId.merchantData ? orderFound.merchantId.merchantData.phoneNumber : '' : '',
                            deliveryAddress: orderFound.deliveryAddress ? {
                                lat: orderFound.deliveryAddress ? orderFound.deliveryAddress.location ? orderFound.deliveryAddress.location.coordinates[1] : 0 : 0,
                                long: orderFound.deliveryAddress ? orderFound.deliveryAddress.location ? orderFound.deliveryAddress.location.coordinates[0] : 0 : 0,
                                description: orderFound.deliveryAddress.address || '',
                                city: orderFound.deliveryAddress.city || '',
                                postalCode: orderFound.deliveryAddress.postalCode || ''
                            } : {},
                            items: orderFound.items,
                            orderNote: orderFound.orderNote,
                            packageSize: (orderFound.packageSizeId === null) ? '' : orderFound.packageSizeId.name,
                            distance: orderFound.distance,
                            pickUpAddress: {
                                description: orderFound.pickUpAddress.address,
                                city: orderFound.pickUpAddress.city || '',
                                postalCode: orderFound.pickUpAddress.postalCode || ''
                            },
                            statusText: orderFound.statusText,
                            arrivalTime: orderFound.orderDateTimes.arrivalTime || 0,
                            paymentMethodType: orderFound.paymentMethod || 0,
                            adminPhoneNumber: req.settingsDetails.helplineNumber || 0,
                            paymentDetail: payment || {},
                            paymentMethod: req.customer && req.customer.cards && req.customer.cards.length ? req.customer.cards.find(card => {
                                return card.isDefault === true;
                            }) : {}
                        }
                    }
                });
            } else {
                if (parseInt(orderFound.deliveryType) === 1) {
                    if (parseInt(orderFound.status) === 3) {
                        orderFound.statusText = 'Ready For Pickup';
                    }
                }
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order details fetched successfully.',
                    data: {
                        orderDetails: {
                            orderId: orderFound._id,
                            status: orderFound.status,
                            randomId: orderFound.orderId || 0,
                            deliveryType: orderFound.deliveryType,
                            isChangeRequired: orderFound.isChangeRequired,
                            changeType: orderFound.changeType,
                            spName: spName !== '' ? spName : '',
                            spImage: orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.profileImage : '' : '',
                            spPhoneNumber: orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.phoneNumber : '' : '',
                            spId: (orderFound.spId != null) ? orderFound.spId._id : '',
                            spLocation: {
                                lat: orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.currentLocation ? orderFound.spId.spData.currentLocation.coordinates[1] : 0 : 0 : 0,
                                long: orderFound.spId ? orderFound.spId.spData ? orderFound.spId.spData.currentLocation ? orderFound.spId.spData.currentLocation.coordinates[0] : 0 : 0 : 0
                            },
                            orderDate: orderFound.orderDateTimes.orderDate,
                            type: orderFound.type,
                            products: orderFound.products,
                            costBreakDown: {
                                // deliveryCharges: orderFound.amounts.deliveryAmount + orderFound.amounts.deliveryAppChargesAmount,
                                deliveryCharges: orderFound.amounts.deliveryAmount,
                                orderAmount: orderFound.amounts.orderAmount,
                                totalAmount: orderFound.amounts.totalAmount,
                                tipAmount: orderFound.amounts.driverTipAmount ? orderFound.amounts.driverTipAmount + orderFound.amounts.driverTipAmount * 0.052 : 0,
                                vatAmount: orderFound.amounts.vatCharges,
                                isDeliveryFree: orderFound.isDeliveryFree || false,
                                promoCodeDiscount: orderFound.amounts.promoCodeDiscount,
                                promoType: orderFound.amounts.promoType,
                            },
                            // merchantName: orderFound.merchantId ? orderFound.merchantId.merchantData ? orderFound.merchantId.merchantData.name : '' : '',
                            // merchantType: orderFound.merchantId ? orderFound.merchantId.merchantData ? orderFound.merchantId.merchantData.merchantTypeId ? orderFound.merchantId.merchantData.merchantTypeId.name : '' : '' : '',
                            // merchantAddress: orderFound.pickUpAddress.address,
                            // merchantPhoneNumber: orderFound.merchantId ? orderFound.merchantId.merchantData ? orderFound.merchantId.merchantData.phoneNumber : '' : '',
                            deliveryAddress: orderFound.deliveryAddress ? {
                                lat: orderFound.deliveryAddress ? orderFound.deliveryAddress.location ? orderFound.deliveryAddress.location.coordinates[1] : 0 : 0,
                                long: orderFound.deliveryAddress ? orderFound.deliveryAddress.location ? orderFound.deliveryAddress.location.coordinates[0] : 0 : 0,
                                description: orderFound.deliveryAddress.address || '',
                                city: orderFound.deliveryAddress.city || '',
                                postalCode: orderFound.deliveryAddress.postalCode || ''
                            } : {},
                            items: orderFound.items,
                            orderNote: orderFound.orderNote,
                            packageSize: (orderFound.packageSizeId === null) ? '' : orderFound.packageSizeId.name,
                            distance: orderFound.distance,
                            pickUpAddress: {
                                description: orderFound.pickUpAddress.address,
                                city: orderFound.pickUpAddress.city || '',
                                postalCode: orderFound.pickUpAddress.postalCode || ''
                            },
                            statusText: orderFound.statusText,
                            arrivalTime: orderFound.orderDateTimes.arrivalTime || 0,
                            adminPhoneNumber: req.settingsDetails.helplineNumber || 0,
                            paymentDetail: payment || {},
                            paymentMethodType: orderFound.paymentMethod || 0,
                            paymentMethod: req.customer && req.customer.cards && req.customer.cards.length ? req.customer.cards.find(card => {
                                return card.isDefault === true;
                            }) : {}
                        }
                    }
                });
            }


        }).catch(err => {
            console.log(err);
            logController.createLog('error', 'high', 'Fetching order details.', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: err.msgCode || 33008
            });
        });
};

let giverTipToDriverMethod = async (req, res, next) => {
    try {
        let orderId = _.trim(req.body.orderId),
            isTipOffered = req.body.isTipOffered || false;
        if (isTipOffered === true) {
            let tipAmount = parseFloat(req.body.tipAmount),
                stripePercentage = parseFloat((tipAmount / 100) * 5),
                finalAmount = parseFloat(parseFloat(tipAmount) - parseFloat(stripePercentage)),
                orderData = req.orderInfo;

            let data = {
                amount: parseFloat(tipAmount) || 0,
                currency: 'GBP',
                customer: orderData && orderData.amounts && _.trim(orderData.amounts.userCustomerId) || ''
            };

            if (data.amount > 0) {
                let stripeCust = await stripeCustomers.findOne({
                    customerId: data.customer
                });

                data.id = stripeCust.default_source;
                data.orderId = orderId;
                req.chargeFromUser = await stripeLib.escrowPaymentV2(data);
            }

            if (req.chargeFromUser && req.chargeFromUser.id) {
                let captureAmount = await stripeLib.captureTransaction(req.chargeFromUser.id, parseFloat(tipAmount));
                if (captureAmount.error && captureAmount.error.code !== 'charge_already_captured') {
                    return next({
                        msgCode: 32034
                    });
                }
            }
            if (finalAmount > 0) {
                if (orderData && orderData.spConnectedAccountId) {
                    let data = {
                            amount: parseFloat(finalAmount),
                            currency: 'GBP',
                            destination: _.trim(orderData.spConnectedAccountId),
                            sourceTransaction: req.chargeFromUser.charges.data[0].id,
                            orderId: orderId
                        },
                        transferAmount = await stripeLib.transferAmountToSP(data);
                    if (!transferAmount) {
                        return next({
                            msgCode: 32035
                        });
                    }
                }
            }
            await orders.update({
                _id: orderId
            }, {
                $set: {
                    'amounts.driverTipAmount': parseFloat(finalAmount)
                }
            });
        }
        return next();
    } catch (err) {
        console.log(err);
        logController.createLog('error', 'high', 'Driver Tip Error.', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 310102
        });
    }
};
let rateOrder = (req, res, next) => {
    let merchantRating = (req.orderDetails.type === 1) ? req.body.merchantRating : 0,
        spRating = req.body.spRating,
        orderId = req.body.orderId,
        merchantId = (req.orderDetails.type === 1) ? req.orderDetails.merchantId._id : null,
        spId = req.orderDetails.spId._id,
        feedback = req.body.feedback || '';

    let ratingObj = {
            merchantRating: merchantRating,
            spRating: spRating,
            orderId: orderId,
            merchantId: merchantId,
            userId: req.user._id,
            spId: spId,
            feedback: feedback
        },
        merchantAvgRating = 0,
        spAvgRating = 0;

    return new ratings(ratingObj).save(err => {
        if (err) {
            return next({
                msgCode: 31054
            });
        }

        return ratings.aggregate([{
                $match: {
                    merchantId: merchantId
                }
            },
            {
                $sort: {
                    createdAt: -1
                }
            },
            {
                $limit: 200
            },
            {
                $group: {
                    _id: null,
                    avg: {
                        $avg: '$merchantRating'
                    }
                }
            }
        ]).then(ratingsFound => {
            merchantAvgRating = (req.orderDetails.type === 1) ? parseFloat(ratingsFound.length ? ratingsFound[0].avg : 0).toFixed(2) : 0;
            return ratings.aggregate([{
                    $match: {
                        spId: spId
                    }
                },
                {
                    $sort: {
                        createdAt: -1
                    }
                },
                {
                    $limit: 200
                },
                {
                    $group: {
                        _id: null,
                        avg: {
                            $avg: '$spRating'
                        }
                    }
                }
            ]);
        }).then(ratingsFound => {
            spAvgRating = parseFloat(ratingsFound.length ? ratingsFound[0].avg : 0).toFixed(2);
            if (req.orderDetails.type === 1) {
                accounts.update({
                    _id: merchantId
                }, {
                    $set: {
                        'merchantData.avgRating': merchantAvgRating
                    },
                    $inc: {
                        'merchantData.reviewsCount': 1
                    }
                }).exec();
            }
            accounts.update({
                _id: spId
            }, {
                $set: {
                    'spData.avgRating': spAvgRating
                },
                $inc: {
                    'spData.reviewsCount': 1
                }
            }).exec();
            orders.update({
                _id: orderId
            }, {
                $set: {
                    isRatedByUser: true
                }
            }).exec();
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Merchant is rated for order successfully.',
                data: {}
            });
        }).catch(err => {
            logController.createLog('error', 'high', req.user.email + ' tried to rate merchant for completed job but failed.', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: 31054
            });
        });
    });
};

let fetchUnRatedOrders = (req, res, next) => {
    return orders.findOne({
        isRatingReminderSent: false,
        isRatedByUser: false,
        status: 7,
        userId: req.user._id
    }).populate('merchantId spId').sort({
        createdAt: -1
    }).then(orderFound => {
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Order list fetched successfully.',
            data: {
                orderId: orderFound ? orderFound._id : '',
                type: orderFound ? orderFound.type : 0,
                merchantName: orderFound ? (orderFound.merchantId) ? orderFound.merchantId.merchantData.name : '' : '',
                spName: orderFound ? (orderFound.spId) ? orderFound.spId.spData.firstName + ' ' + orderFound.spId.spData.lastName : '' : ''
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Fetching un rated order.', 'user', req.user._id, {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 31055
        });
    });
};

let orderRateDismiss = (req, res, next) => {
    return orders.findOneAndUpdate({
            _id: req.orderDetails._id
        }, {
            isRatingReminderSent: true
        }, {
            new: true
        })
        .then(updated => {
            if (updated) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order rating reminder updated successfully.',
                    data: {}
                });
            } else {
                throw {
                    msgCode: 31058
                };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Updating order reminder.', 'user', req.user._id, {
                err
            }, req.clientIp);
            return next({
                msgCode: err.msgCode || 31058
            });
        });
};

let checkRoute = (req, res, next) => {
    let pickUpLat = parseFloat(req.body.pickUpLat),
        pickUpLong = parseFloat(req.body.pickUpLong),
        deliveryLat = parseFloat(req.body.deliveryLat),
        deliveryLong = parseFloat(req.body.deliveryLong);


    let geocodeUrl = 'https://maps.googleapis.com/maps/api/directions/json?origin=' +
        pickUpLat + ',' + pickUpLong + '&destination=' +
        deliveryLat + ',' + deliveryLong + '&key=' + config.googleMapsAPI;

    return request(geocodeUrl, function (error, response, body) {
        response = JSON.parse(body);
        if (response.status == 'OK' && response.routes.length > 0) {
            let route = response.routes[0],
                steps = route.legs[0].steps;
            req.routePoints = [];
            steps.forEach((step, index) => {
                req.routePoints.push([step.start_location.lng, step.start_location.lat]);
                if (index === steps.length - 1) {
                    req.routePoints.push([step.end_location.lng, step.end_location.lat]);
                }
            });
            return next();
        } else {
            return next({
                msgCode: 31061
            });
        }

    });
};

let isPromoCodeApplied = async (req, res, next) => {
    try {
        let filters = {};
        if (req.body.hasOwnProperty('promoCode') && _.trim(req.body.promoCode) !== '') {

            filters.code = _.trim(req.body.promoCode);

            let isPromoCodeExists = await promoCodes.findOne(filters).sort({
                createdAt: -1
            });
            if (isPromoCodeExists) {

                req.promoCode = isPromoCodeExists;

                let currentDate = moment().utc().unix();

                if (req.promoCode.startDate > currentDate) {
                    return next({
                        msgCode: 30045
                    });
                }

                if (req.promoCode.expiryDate < currentDate || req.promoCode.status >= 2) {
                    return next({
                        msgCode: 30046
                    });
                }

                if (req.promoCode.status === 0) {
                    return next({
                        msgCode: 30050
                    });
                }

                if (req.promoCode.applicantType === 1) {
                    // Check For new Users
                    let isOrderPosted = await orders.findOne({
                        userId: req.user._id,
                        status: {
                            $gte: 1,
                            $lte: 7
                        }
                    });
                    if (isOrderPosted) {
                        return next({
                            msgCode: 30049
                        });
                    }
                } else if (req.promoCode.applicantType === 2) {
                    // amount spend on Last Order
                    let lastCompletedOrder = await orders.findOne({
                        userId: req.user._id,
                        status: {
                            $in: [4, 5]
                        }
                    }).sort({
                        'orderDateTimes.endTime': 1,
                        expiryDate: -1
                    });
                    if (!lastCompletedOrder || (lastCompletedOrder && lastCompletedOrder.amounts.totalAmount < req.promoCode.lastOrderAmount)) {
                        return next({
                            msgCode: 30047
                        });
                    }
                } else if (req.promoCode.applicantType === 3) {
                    // Overall amount Spend
                    let totalOrderAmount = await orders.aggregate([{
                            $match: {
                                'userId': req.user._id
                            },
                            status: {
                                $in: [4, 5]
                            }
                        },
                        // { $group: {
                        //     _id: null,
                        //     amount: { $sum: '$amounts.promoCodeDiscount' }
                        //  } }
                    ]);

                    if (totalOrderAmount && totalOrderAmount.length > 0 && totalOrderAmount[0].amount < req.promoCode.lastOrderAmount) {
                        return next({
                            msgCode: 30047
                        });
                    }
                }

                if (req.user && req.user._id) {
                    req.userPromoCode = await userPromos.findOne({
                        userId: req.user._id,
                        promoCodeId: isPromoCodeExists._id
                    });

                    if (req.userPromoCode) {
                        if (req.userPromoCode.usedCount < req.promoCode.numberOfApplications) {
                            return next();
                        } else {
                            return next({
                                msgCode: 30048
                            });
                        }
                    } else {
                        let userPromo = {
                            usedCount: 0,
                            promoCodeId: req.promoCode._id,
                            userId: req.user._id
                        };
                        let addUserPromo = await userPromos.findOneAndUpdate({
                            promoCodeId: req.promoCode._id,
                            userId: req.user._id
                        }, userPromo, {
                            new: true,
                            upsert: true
                        });
                        if (addUserPromo) {
                            return next();
                        } else {
                            return next({
                                msgCode: 30051
                            });
                        }
                    }
                } else {
                    req.userPromoCode = null;
                    return next();
                }
            } else {
                return next({
                    msgCode: 30043
                });
            }
        } else {
            req.promoCode = null;
            return next();
        }

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while validating promocode.', 'user', '', {
            err: JSON.stringify(err)
        }, req.clientIp);
        return next({
            msgCode: 30042
        });
    }
};

let isValidProducts = async (req, res, next) => {
    try {
        let userProducts = req.body.products;

        let productIds = userProducts.map(product => {
            return product.productId;
        });
        let isProductsExists = await products.find({
            _id: {
                $in: productIds
            }
        }).populate({
            path: 'merchant',
            select: 'merchantData',
            populate: {
                path: 'merchantData.merchantTypeId merchantData.cityId',
                select: 'name isPreparationTimeRequire'
            }
        }).lean();

        // req.products = isProductsExists;

        // if (isProductsExists.length === userProducts.length) {
        req.products = isProductsExists;

        for (let i = 0; i < userProducts.length; i++) {
            let userCartProduct = userProducts[i];
            let productDetail = req.products.find(product => product._id.equals(userCartProduct.productId));
            if (productDetail) {
                if (userCartProduct.sideOptions && userCartProduct.sideOptions.length > 0) {
                    let optionIdsDuplicationCheck = globalLib.checkArrayElementNotDulicate(userCartProduct.optionIds);

                    if (!optionIdsDuplicationCheck) {
                        return next({
                            msgCode: 31032
                        });
                    }

                    for (let j = 0; j < userCartProduct.sideOptions.length; j++) {
                        let userProductSideOptions = userCartProduct.sideOptions[j];
                        let isSideOption = productDetail.sideOptions.find(sideOption => sideOption._id.equals(userProductSideOptions._id));
                        if (isSideOption) {
                            if (userProductSideOptions.optionIds && userProductSideOptions.optionIds.length) {
                                asyncLib.forEachSeries(userProductSideOptions.optionIds, (orderOption, cb) => {
                                    let currentOption = isSideOption.options.find(productOption => productOption._id.equals(orderOption));
                                    if (!currentOption) {
                                        return cb({
                                            msgCode: 31028
                                        });
                                    }
                                    return cb();

                                }, err => {
                                    if (err) {
                                        return next(err);
                                    }
                                });
                            }
                        } else {
                            return next({
                                msgCode: 31027
                            });
                        }
                    }
                }
            }
        }

        return next();
        // } else {
        //     return next({ msgCode: 31089 });
        // }
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while validating products.', 'user', '', {
            err: JSON.stringify(err)
        }, req.clientIp);
        return next({
            msgCode: 31090
        });
    }
};

let isPreOrderExist = async (req, res, next) => {
    try {
        console.log(req.body);
        let products = req.body.products,
            checkIfPreOrderExist = products.find(data => {
                return data.isPreOrder === true;
            });
        if (checkIfPreOrderExist) {
            req.isPreOrder = true;
            let checkIfOtherMerchantExist = products.find(data => {
                return data.merchantId.toString() !== checkIfPreOrderExist.merchantId.toString();
            });
            if (checkIfOtherMerchantExist) {
                return next({
                    msgCode: 31098
                });
            }
        } else {
            req.isPreOrder = null;
        }
        return next();
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while validating products.', 'user', '', {
            err: JSON.stringify(err)
        }, req.clientIp);
        return next({
            msgCode: 31097
        });
    }
};

let isProductDetailsExists = (req, res, next) => {
    let orderDetails = req.body.products,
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
                select: 'name city isPreparationTimeRequire'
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
                let sideOptionsDuplicationCheck = [];
                if (order && order.sideOptions && order.sideOptions.length) {
                    sideOptionsDuplicationCheck = globalLib.checkArrayElementNotDulicate(order.sideOptions.map(sideOptionId => {
                        return sideOptionId._id;
                    }));

                    if (!sideOptionsDuplicationCheck) {
                        return next({
                            msgCode: 31031
                        });
                    }
                }

                currentProduct = productsFound.find(product => product._id.equals(order.productId));
                if (!currentProduct) {
                    throw ({
                        msgCode: 30026
                    });
                }

                merchantDataArray.push({
                    merchantId: currentProduct.merchant._id.toString(),
                    merchantName: currentProduct.merchant.merchantData.name,
                    // merchantType: currentProduct.merchant.merchantData.merchantTypeId.name,
                    // isPreparationTimeRequire: currentProduct.merchant.merchantData.merchantTypeId.isPreparationTimeRequire,
                    // merchantCity: currentProduct.merchant.merchantData.cityId.city,
                    merchantAddress: currentProduct.merchant.merchantData.address,
                    merchantLocation: currentProduct.merchant.merchantData.currentLocation,
                    merchantAppChargesPercentage: currentProduct.merchant.merchantData.appChargesPercentage,
                    productId: currentProduct._id.toString()
                });

                if (merchantId === null) {
                    merchantId = currentProduct.merchant._id;
                    merchantName = currentProduct.merchant.merchantData.name;
                    // merchantType = currentProduct.merchant.merchantData.merchantTypeId.name;
                    // isPreparationTimeRequire = currentProduct.merchant.merchantData.merchantTypeId.isPreparationTimeRequire;
                    // merchantCity = currentProduct.merchant.merchantData.cityId.city;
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
                    productId: currentProduct._id.toString(),
                    quantity: order.quantity,
                    price: currentProduct.price,
                    discountedPrice: currentProduct.discountedPrice,
                    promotionalPrice: currentProduct.promotionalPrice || 0,
                    name: currentProduct.name,
                    instructions: order.instructions,
                    unit: currentProduct.unit,
                    image: currentProduct.image,
                    sideOptions: sideOptionsArr,
                    merchantId: currentProduct.merchant._id,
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
            console.log('console----', err);
            return next({
                msgCode: err.msgCode || 31035
            });
        });
};

let isPaymentMethodExists = async (req, res, next) => {
    try {
        if (req.user) {
            let filter = {
                userId: req.user._id
            };
            let isStripeCustomer = await stripeCustomers.findOne(filter);
            if (isStripeCustomer) {
                req.paymentMethod = null;
                req.customerId = isStripeCustomer.customerId;
                isStripeCustomer.cards.map(elem => {
                    if (elem.isDefault == true) {
                        req.paymentMethod = elem;
                    }
                });
                return next();
            } else {
                req.paymentMethod = null;
                return next();
            }
        } else {
            req.paymentMethod = null;
            return next();
        }

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while fetching user payment details.', 'user', '', {
            err: JSON.stringify(err)
        }, req.clientIp);
        return next({
            msgCode: 31091
        });
    }
};

let isDefaultAddressSelected = async (req, res, next) => {
    try {
        if (req.user) {
            if (req.body.addressId === '') {
                let findDefaultAddress = await accounts.findOne({
                    _id: req.user._id
                }).lean();
                if (!findDefaultAddress) {
                    return next({
                        msgCode: 31096
                    });
                }
                let result = findDefaultAddress;
                if (result && result.userData && result.userData.addresses.length) {

                    req.defaultAddress = result.userData.addresses.find(address => {
                        return address.isSelected === true;
                    });
                    if (req.defaultAddress == null) {
                        let addressesLength = findDefaultAddress.userData.addresses.length;
                        req.defaultAddress = findDefaultAddress.userData.addresses[addressesLength - 1];
                    }

                    if (req.defaultAddress) {
                        let longitude = req.defaultAddress.location.coordinates[0],
                            latitude = req.defaultAddress.location.coordinates[1];

                        req.latLong = {
                            latitude,
                            longitude
                        };
                    }

                    if (req.defaultAddress) {
                        req.address = {
                            _id: req.defaultAddress._id,
                            description: req.defaultAddress.description,
                            city: req.defaultAddress.city,
                            country: req.defaultAddress.country || '',
                            fullName: req.defaultAddress.fullName || '',
                            phoneNumber: req.defaultAddress.phoneNumber || '',
                            postalCode: req.defaultAddress.postalCode,
                            lat: req.defaultAddress.location.coordinates[1],
                            long: req.defaultAddress.location.coordinates[0],
                            isSelected: req.defaultAddress.isSelected
                        };
                    } else {
                        req.address = null;
                        req.defaultAddress = null;
                    }
                    return next();
                } else {
                    req.address = null;
                    req.defaultAddress = null;
                    return next();
                }
            } else {
                let findDefaultAddress = await accounts.findOne({
                    _id: req.user._id
                }).lean();
                if (!findDefaultAddress) {
                    return next({
                        msgCode: 31096
                    });
                }
                let result = findDefaultAddress;
                if (result && result.userData && result.userData.addresses.length) {
                    req.defaultAddress = result.userData.addresses.find(address => {
                        return _.trim(address._id) === _.trim(req.body.addressId);
                    });
                    if (req.defaultAddress == null) {
                        let addressesLength = findDefaultAddress.userData.addresses.length;
                        req.defaultAddress = findDefaultAddress.userData.addresses[addressesLength - 1];
                    }

                    if (req.defaultAddress) {
                        let longitude = req.defaultAddress.location.coordinates[0],
                            latitude = req.defaultAddress.location.coordinates[1];

                        req.latLong = {
                            latitude,
                            longitude
                        };
                    }
                    if (req.defaultAddress) {
                        req.address = {
                            _id: req.defaultAddress._id,
                            description: req.defaultAddress.description,
                            city: req.defaultAddress.city,
                            country: req.defaultAddress.country || '',
                            fullName: req.defaultAddress.fullName || '',
                            phoneNumber: req.defaultAddress.phoneNumber || '',
                            postalCode: req.defaultAddress.postalCode,
                            lat: req.defaultAddress.location.coordinates[1],
                            long: req.defaultAddress.location.coordinates[0],
                            isSelected: req.defaultAddress.isSelected
                        };
                    } else {
                        req.address = null;
                        req.defaultAddress = null;
                    }
                    return next();
                } else {
                    req.address = null;
                    req.defaultAddress = null;
                    return next();
                }
            }
        } else {
            req.address = null;
            req.defaultAddress = null;
            return next();
        }

    } catch (err) {
        console.log(err, 'log');
        return next({
            msgCode: 31096
        });
    }
};

let isUserPaymentMethodExists = async (req, res, next) => {
    try {
        if (parseInt(req.body.paymentMethod) === 2) {
            if (req.user) {
                let filter = {
                    userId: req.user._id
                };
                let isStripeCustomer = await stripeCustomers.findOne(filter);
                if (isStripeCustomer) {
                    req.paymentMethod = null;
                    req.customerId = isStripeCustomer.customerId;
                    isStripeCustomer.cards.map(elem => {
                        if (elem.isDefault == true) {
                            req.paymentMethod = elem;
                        }
                    });
                    return next();
                } else {
                    req.paymentMethod = null;
                    return next({
                        msgCode: 31093
                    });
                }
            } else {
                req.paymentMethod = null;
                return next({
                    msgCode: 31093
                });
            }
        } else {
            return next();
        }

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while fetching user payment details.', 'user', '', {
            err: JSON.stringify(err)
        }, req.clientIp);
        return next({
            msgCode: 31091
        });
    }
};

let isUserPaymentMethod = async (req, res, next) => {
    try {
        if (req.user) {
            let filter = {
                userId: req.user._id
            };
            let isStripeCustomer = await stripeCustomers.findOne(filter);
            if (isStripeCustomer) {
                req.paymentMethod = null;
                req.customerId = isStripeCustomer.customerId;
                isStripeCustomer.cards.map(elem => {
                    if (elem.isDefault == true) {
                        req.paymentMethod = elem;
                    }
                });
                return next();
            } else {
                req.paymentMethod = null;
                // return next({ msgCode: 31093 });
                return next();
            }
        } else {
            req.paymentMethod = null;
            return next({
                msgCode: 31093
            });
        }

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while fetching user payment details.', 'user', '', {
            err: JSON.stringify(err)
        }, req.clientIp);
        return next({
            msgCode: 31091
        });
    }
};

let getOrderCalculations = async (req, res, next) => {
    try {
        let deliveryType = parseInt(req.body.deliveryType),
            requestedProduts = req.body.products,
            productsFound = req.productsFound,
            merchantLocation = req.merchantLocation,
            adminSettings = req.settingsFound,
            merchantDataArray = req.merchantDataArray,
            defaultAddress = req.defaultAddress,
            // geocodeUrl = '',
            driverAmount = 0,
            orderAmount = 0,
            totalAmount = 0,
            promoCodeDiscount = 0,
            deliveryAmount = 0,
            costBreakDown = {},
            deliveryAppChargesAmount = 0,
            baseCharges = await settings.findOne({}, {
                deliverBaseCharges: 1,
                freeDeliveryBaseAmount: 1
            }).lean(),
            isDeliveryFree = false,
            manageSuccess = req.body.manageSuccess ? req.body.manageSuccess : false;

        let singleMerchant = true,
            distanceFound = 0;

        if (defaultAddress !== null) {
            let geocodeUrl = 'https://maps.googleapis.com/maps/api/directions/json?origin=' +
                merchantLocation.coordinates[1] + ',' + merchantLocation.coordinates[0] + '&destination=' +
                defaultAddress.location.coordinates[1] + ',' + defaultAddress.location.coordinates[0] + '&key=' + config.googleMapsAPI,
                wayPoints = [];

            let uniqMerchantDataArray = _.uniqBy(merchantDataArray, 'merchantId');
            if (uniqMerchantDataArray && uniqMerchantDataArray.length) {
                uniqMerchantDataArray.forEach(element => {
                    wayPoints.push(element.merchantLocation.coordinates[1] + ',' + element.merchantLocation.coordinates[0]);
                });
            }
            if (uniqMerchantDataArray && uniqMerchantDataArray.length && uniqMerchantDataArray.length > 1) {
                singleMerchant = false;
                _.pullAt(wayPoints, [0]);
                wayPoints = wayPoints.join('|');
                geocodeUrl = 'https://maps.googleapis.com/maps/api/directions/json?origin=' +
                    merchantLocation.coordinates[1] + ',' + merchantLocation.coordinates[0] + '&destination=' +
                    defaultAddress.location.coordinates[1] + ',' + defaultAddress.location.coordinates[0] + '&waypoints=' + wayPoints + '&key=' + config.googleMapsAPI;
            } else {
                distanceFound = globalLib.findDistanceLatLng(merchantLocation.coordinates[1], merchantLocation.coordinates[0], defaultAddress.location.coordinates[1], defaultAddress.location.coordinates[0]);

                distanceFound = distanceFound / 1000;
                distanceFound = distanceFound * 1.33;
            }

            if (!singleMerchant) {
                request(geocodeUrl, async (error, response, body) => {
                    response = JSON.parse(body);
                    if (response.status == 'OK' && response.routes.length > 0) {
                        let route = response.routes[0],
                            // legs = route.legs,
                            merchantIdsArray = _.uniq(productsFound.map(id => {
                                return id.merchantId.toString();
                            }));

                        for (let count = 0; count < merchantIdsArray.length; count++) {
                            let requestProduts = req.body.products.filter(id => {
                                    return id.merchantId.toString() === merchantIdsArray[count].toString();
                                }),
                                findMerchatAppCharges = uniqMerchantDataArray.find(data => {
                                    return data.merchantId.toString() === merchantIdsArray[count].toString();
                                }),
                                merchantChargesPercentage = findMerchatAppCharges && findMerchatAppCharges.merchantAppChargesPercentage || 0,
                                productTotalAmounts = await getTotalProductsAmount(requestProduts, req.products),
                                deliveryDistance = parseFloat(route.legs[0].distance.value > 1000 ? route.legs[0].distance.value : 1000) / 1000;
                            //
                            if (deliveryDistance > adminSettings.nearByRadiusInKm && !manageSuccess) {
                                return next({
                                    msgCode: 31099
                                });
                            } else if (deliveryDistance > adminSettings.nearByRadiusInKm && manageSuccess === true || manageSuccess === 'true') {
                                costBreakDown.isError = true;
                                costBreakDown.errorMessage = 'Sorry vendor is unable to deliver to your address. Please try another vendor.';
                            }

                            costBreakDown = await calculateOrderAmount(req.settingsFound, deliveryType, productTotalAmounts, req.promoCode, deliveryDistance, merchantChargesPercentage);


                            try {
                                logController.createLog('debug', 'low', costBreakDown.toString(), 'deliveryDistance: ' + deliveryDistance, 'calc', {}, '');
                            } catch (err) {
                                console.log(err);
                            }

                            if (costBreakDown && costBreakDown.isError === true && req.body.deliveryType === 2 && !manageSuccess) {
                                return next({
                                    msgCode: 31099
                                });
                            } else if (costBreakDown && costBreakDown.isError === true && req.body.deliveryType === 2 && (manageSuccess === true || manageSuccess === 'true')) {
                                costBreakDown.isError = true;
                                costBreakDown.errorMessage = 'Sorry vendor is unable to deliver to your address. Please try another vendor.';
                            }
                            // if (costBreakDown.isPromoGreator === true) {
                            //     return next({
                            //         msgCode: 310100
                            //     });
                            // }
                            // let promoType = costBreakDown.promoType,
                            //     promoCodeId = costBreakDown.promoCodeId || null;
                            if (deliveryType === 1) {
                                driverAmount = driverAmount + costBreakDown.driverAmount;
                                orderAmount = orderAmount + costBreakDown.orderAmount;
                                totalAmount = totalAmount + costBreakDown.totalAmount;
                                promoCodeDiscount = promoCodeDiscount + costBreakDown.promoCodeDiscount;
                            }

                            if (deliveryType === 2) {
                                driverAmount = driverAmount + costBreakDown.driverAmount;
                                orderAmount = orderAmount + costBreakDown.orderAmount;
                                totalAmount = totalAmount + costBreakDown.totalAmount;
                                promoCodeDiscount = promoCodeDiscount + costBreakDown.promoCodeDiscount;
                                deliveryAmount = deliveryAmount + costBreakDown.deliveryAmount;
                                deliveryAppChargesAmount = deliveryAppChargesAmount + costBreakDown.deliveryAmount;
                            }
                        }

                        if (orderAmount >= baseCharges.freeDeliveryBaseAmount) {
                            isDeliveryFree = true;
                        }


                        if (deliveryType === 1) {
                            costBreakDown.driverAmount = driverAmount;
                            costBreakDown.orderAmount = orderAmount;
                            costBreakDown.totalAmount = totalAmount;
                            costBreakDown.promoCodeDiscount = promoCodeDiscount;
                        }

                        if (deliveryType === 2) {
                            costBreakDown.driverAmount = driverAmount;
                            costBreakDown.orderAmount = orderAmount;
                            costBreakDown.promoCodeDiscount = promoCodeDiscount;
                            costBreakDown.deliveryAmount = deliveryAmount;
                            costBreakDown.isDeliveryFree = isDeliveryFree;
                            if (isDeliveryFree === true) {
                                costBreakDown.totalAmount = totalAmount - deliveryAmount;
                            }
                            costBreakDown.deliveryAppChargesAmount = deliveryAppChargesAmount;
                        }

                        if (costBreakDown.isError && req.body.deliveryType === 2) {
                            costBreakDown.totalAmount = costBreakDown.totalAmount - costBreakDown.deliveryAmount;
                            costBreakDown.driverAmount = 0.0;
                            costBreakDown.promoCodeDiscount = 0.0;
                            costBreakDown.deliveryAmount = 0.0;
                        } else {
                            costBreakDown.isError = false;
                        }

                        return responseModule.successResponse(res, {
                            success: 1,
                            message: 'Order Amount Calculation fetched successfully.',
                            data: {
                                isError: costBreakDown.isError || false,
                                errorMessage: costBreakDown.errorMessage || '',
                                costBreakDown: costBreakDown,
                                paymentMethod: req.paymentMethod,
                                address: req.address || {},
                                isDefaultAddressExist: (req.address === null) ? false : true,
                                isPaymentMethodExist: (req.paymentMethod === null) ? false : true,
                            }
                        });
                    }

                });
            } else {
                let merchantIdsArray = _.uniq(productsFound.map(id => {
                    return id.merchantId.toString();
                }));

                for (let count = 0; count < merchantIdsArray.length; count++) {

                    let requestProduts = req.body.products.filter(id => {
                            return id.merchantId.toString() === merchantIdsArray[count].toString();
                        }),
                        findMerchatAppCharges = uniqMerchantDataArray.find(data => {
                            return data.merchantId.toString() === merchantIdsArray[count].toString();
                        }),
                        merchantChargesPercentage = findMerchatAppCharges && findMerchatAppCharges.merchantAppChargesPercentage || 0,
                        productTotalAmounts = await getTotalProductsAmount(requestProduts, req.products),

                        deliveryDistance = parseFloat((distanceFound < 1000 ? distanceFound : 1000));

                    if (deliveryDistance > adminSettings.nearByRadiusInKm && !manageSuccess) {
                        return next({
                            msgCode: 31099
                        });
                    } else if (deliveryDistance > adminSettings.nearByRadiusInKm && (manageSuccess === true || manageSuccess === 'true')) {
                        costBreakDown.isError = true;
                        costBreakDown.errorMessage = 'Sorry vendor is unable to deliver to your address. Please try another vendor.';
                    }

                    costBreakDown = await calculateOrderAmount(req.settingsFound, deliveryType, productTotalAmounts, req.promoCode, deliveryDistance, merchantChargesPercentage);

                    try {
                        logController.createLog('debug', 'low', costBreakDown.toString(), 'deliveryDistance: ' + deliveryDistance, 'calc', {}, '');
                    } catch (err) {
                        console.log(err);
                    }

                    if (costBreakDown && costBreakDown.isError === true && req.body.deliveryType === 2 && !manageSuccess) {
                        return next({
                            msgCode: 31099
                        });
                    } else if (costBreakDown && costBreakDown.isError === true && req.body.deliveryType === 2 && (manageSuccess === true || manageSuccess === 'true')) {
                        costBreakDown.isError = true;
                        costBreakDown.errorMessage = 'Sorry vendor is unable to deliver to your address. Please try another vendor.';
                    }
                    // if (costBreakDown.isPromoGreator === true) {
                    //     return next({
                    //         msgCode: 310100
                    //     });
                    // }
                    // let promoType = costBreakDown.promoType,
                    //     promoCodeId = costBreakDown.promoCodeId || null;
                    if (deliveryType === 1) {
                        driverAmount = driverAmount + costBreakDown.driverAmount;
                        orderAmount = orderAmount + costBreakDown.orderAmount;
                        totalAmount = totalAmount + costBreakDown.totalAmount;
                        promoCodeDiscount = promoCodeDiscount + costBreakDown.promoCodeDiscount;
                    }

                    if (deliveryType === 2) {
                        driverAmount = driverAmount + costBreakDown.driverAmount;
                        orderAmount = orderAmount + costBreakDown.orderAmount;
                        totalAmount = totalAmount + costBreakDown.totalAmount;
                        promoCodeDiscount = promoCodeDiscount + costBreakDown.promoCodeDiscount;
                        deliveryAmount = deliveryAmount + costBreakDown.deliveryAmount;
                        deliveryAppChargesAmount = deliveryAppChargesAmount + costBreakDown.deliveryAmount;
                    }
                }

                if (orderAmount >= baseCharges.freeDeliveryBaseAmount) {
                    isDeliveryFree = true;
                }

                if (deliveryType === 1) {
                    costBreakDown.driverAmount = driverAmount;
                    costBreakDown.orderAmount = orderAmount;
                    costBreakDown.totalAmount = totalAmount;
                    costBreakDown.promoCodeDiscount = promoCodeDiscount;
                }


                if (deliveryType === 2) {
                    costBreakDown.driverAmount = driverAmount;
                    costBreakDown.orderAmount = orderAmount;
                    costBreakDown.promoCodeDiscount = promoCodeDiscount;
                    costBreakDown.deliveryAmount = deliveryAmount;
                    costBreakDown.isDeliveryFree = isDeliveryFree;
                    if (isDeliveryFree === true) {
                        costBreakDown.totalAmount = totalAmount - deliveryAmount;
                    }
                    costBreakDown.deliveryAppChargesAmount = deliveryAppChargesAmount;
                }

                if (costBreakDown.isError && req.body.deliveryType === 2) {
                    costBreakDown.totalAmount = costBreakDown.totalAmount - costBreakDown.deliveryAmount;
                    costBreakDown.driverAmount = 0.0;
                    costBreakDown.promoCodeDiscount = 0.0;
                    costBreakDown.deliveryAmount = 0.0;
                } else {
                    costBreakDown.isError = false;
                }

                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Order Amount Calculation fetched successfully.',
                    data: {
                        isError: costBreakDown.isError || false,
                        errorMessage: costBreakDown.errorMessage || '',
                        costBreakDown: costBreakDown,
                        paymentMethod: req.paymentMethod,
                        address: req.address || {},
                        isDefaultAddressExist: req.address === null ? false : true,
                        isPaymentMethodExist: req.paymentMethod === null ? false : true,
                    }
                });
            }

        } else {
            let productTotalAmounts = await getTotalProductsAmount(requestedProduts, req.products),
                costBreakDown = await calculateOrderAmount(req.settingsFound, deliveryType, productTotalAmounts, req.promoCode, null, null);

                console.log(costBreakDown)
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Order Amount Calculation fetched successfully.',
                data: {
                    isError: false,
                    errorMessage: '',
                    costBreakDown: costBreakDown,
                    paymentMethod: req.paymentMethod,
                    address: req.address || {},
                    isDefaultAddressExist: req.address === null ? false : true,
                    isPaymentMethodExist: req.paymentMethod === null ? false : true,
                }
            });
        }

        // let costBreakDown = await calculateOrderAmount(req.settingsFound, deliveryType, productTotalAmounts, req.promoCode);


    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while fetching user payment details.', 'user', '', {
            err: JSON.stringify(err)
        }, req.clientIp);
        return next({
            msgCode: 31091
        });
    }
};

let getTotalProductsAmount = async (userProducts, systemProducts) => {
    try {
        let totalProductsAmount = 0,
            discountAppliedOnAmount = 0;
        for (let i = 0; i < userProducts.length; i++) {
            let userCartProduct = userProducts[i];
            let productDetail = systemProducts.find(product => product._id.equals(userCartProduct.productId));
            if (productDetail) {
                let productPrice = 0;
                if (productDetail.promotionalPrice) {
                    productPrice += parseFloat(productDetail.promotionalPrice);
                } else if (productDetail.discountedPrice) {
                    productPrice += parseFloat(productDetail.discountedPrice);
                } else {
                    productPrice += parseFloat(productDetail.price);
                    discountAppliedOnAmount += productPrice * parseFloat(userCartProduct.quantity);
                }

                totalProductsAmount += productPrice * userCartProduct.quantity;

                if (userCartProduct.sideOptions && userCartProduct.sideOptions.length > 0) {
                    for (let j = 0; j < userCartProduct.sideOptions.length; j++) {
                        let userProductSideOptions = userCartProduct.sideOptions[j];
                        let isSideOption = productDetail.sideOptions.find(sideOption => sideOption._id.equals(userProductSideOptions._id));
                        if (isSideOption) {
                            if (userProductSideOptions.optionIds && userProductSideOptions.optionIds.length) {
                                asyncLib.forEachSeries(userProductSideOptions.optionIds, (orderOption, cb) => {
                                    let currentOption = isSideOption.options.find(productOption => productOption._id.equals(orderOption));
                                    if (currentOption) {
                                        totalProductsAmount += parseFloat(currentOption.price) * parseFloat(userCartProduct.quantity);
                                    }
                                    return cb();

                                }, err => {
                                    if (err) {
                                        return next(err);
                                    }
                                });
                            }
                        }
                    }
                }
            }
        }

        return {
            totalProductsAmount: totalProductsAmount,
            discountAppliedOnAmount: discountAppliedOnAmount
        };
    } catch (err) {
        throw err;
    }
};

let calculateOrderAmount = async (adminSettings, deliveryType, productTotalAmounts, promoCode, deliveryDistance, merchantChargePercentage) => {
    try {
        let priceRange = 0,
            deliveryAmount = 0,
            isError = false,
            totalProductsAmount = productTotalAmounts.totalProductsAmount,
            baseCharges = await settings.findOne({}, {
                deliverBaseCharges: 1,
                freeDeliveryBaseAmount: 1
            }).lean(),
            discountAppliedOnAmount = productTotalAmounts.discountAppliedOnAmount,
            deliveryChargesPerKm = adminSettings.deliveryChargesPerKm || 0;

        if (deliveryDistance !== null) {
            // if (deliveryType === 2 && adminSettings.deliveryChargesRanges.length > 0) {
            let deliveryPriceRange = await deliveryCharges.find({}).lean();

            priceRange = deliveryPriceRange.find(range => {
                if (deliveryDistance) {
                    return (parseFloat(deliveryDistance.toFixed(2)) >= parseFloat(range.startRange.toFixed(2))) && (parseFloat(deliveryDistance.toFixed(2)) <= parseFloat(range.endRange.toFixed(2)));
                }
                // else {
                //     return (parseFloat(totalProductsAmount.toFixed(2)) >= parseFloat(range.startRange.toFixed(2))) && (parseFloat(totalProductsAmount.toFixed(2)) <= parseFloat(range.endRange.toFixed(2)));
                // }
            });

            deliveryAmount = priceRange && priceRange.charges ? priceRange.charges : 0;
            // }
            if (deliveryAmount === 0) {
                isError = true;
            }
            deliveryAmount = deliveryAmount + parseFloat(baseCharges.deliverBaseCharges || 0);

            if (deliveryType === 1) {
                deliveryAmount = 0;
            }

            // let vatChargesPercentage = adminSettings.vatChargesPercentage;
            // let vatAmount = parseFloat((deliveryAmount * (vatChargesPercentage / 100)).toFixed(2));
            let driverPercentage = adminSettings.driverPercentage || 65,
                driverAmount = parseFloat((deliveryAmount * (driverPercentage / 100)).toFixed(2)),
                appChargesFromDriver = parseFloat((deliveryAmount - driverAmount).toFixed(2));

            let promoDiscountedAmount = 0,
                promoType = 0,
                promoCodeId = null,
                promocodeName = '';

            if (promoCode) {
                promoCodeId = promoCode._id;
                promocodeName = promoCode.name;
                if ((promoCode.applicantType === 0 || promoCode.applicantType) && promoCode.applicantType >= 0 && promoCode.applicantType <= 3) {
                    promoType = 1;
                    if (promoCode.promoType === 0) {
                        if (discountAppliedOnAmount >= promoCode.maxDiscount) {
                            promoDiscountedAmount = promoCode.maxDiscount;
                        } else {
                            promoDiscountedAmount = discountAppliedOnAmount;
                        }
                    } else if (promoCode.promoType === 1) {
                        // if (discountAppliedOnAmount > 0) {
                        promoDiscountedAmount = discountAppliedOnAmount * (promoCode.percentage / 100);

                        if (discountAppliedOnAmount >= promoDiscountedAmount) {
                            if (promoDiscountedAmount >= promoCode.maxDiscount) {
                                if (discountAppliedOnAmount >= promoCode.maxDiscount) {
                                    promoDiscountedAmount = promoCode.maxDiscount;
                                } else {
                                    promoDiscountedAmount = discountAppliedOnAmount;
                                }
                            }
                        } else {
                            promoDiscountedAmount = discountAppliedOnAmount;
                        }
                        // }
                        // else {
                        //     promoDiscountedAmount = totalProductsAmount * (promoCode.percentage / 100);
                        //     if (totalProductsAmount >= promoDiscountedAmount) {
                        //         if (promoDiscountedAmount >= promoCode.maxDiscount) {
                        //             if (totalProductsAmount >= promoCode.maxDiscount) {
                        //                 promoDiscountedAmount = promoCode.maxDiscount;
                        //             } else {
                        //                 promoDiscountedAmount = totalProductsAmount;
                        //             }
                        //         }
                        //     } else {
                        //         promoDiscountedAmount = discountAppliedOnAmount;
                        //     }
                        // }
                    }
                } else if (promoCode.applicantType && promoCode.applicantType === 4) {
                    promoType = 2;
                    if (promoCode.promoType === 0) {
                        if (deliveryAmount >= promoCode.maxDiscount) {
                            promoDiscountedAmount = promoCode.maxDiscount;
                        } else {
                            promoDiscountedAmount = deliveryAmount;
                        }
                    } else if (promoCode.promoType === 1) {
                        promoDiscountedAmount = deliveryAmount * (promoCode.percentage / 100);
                        if (promoDiscountedAmount >= promoCode.maxDiscount) {
                            promoDiscountedAmount = promoCode.maxDiscount;
                        }
                    }

                    // let newDeliveryAmount = parseFloat((deliveryAmount - promoDiscountedAmount).toFixed(2));
                    // vatAmount = newDeliveryAmount * (vatChargesPercentage / 100);
                }
            }

            let calculateMerchnatChargePercentage = parseFloat(parseFloat(totalProductsAmount) / 100) * parseFloat(merchantChargePercentage),
                isPromoGreator = false;
            if (parseFloat(promoDiscountedAmount) > parseFloat(calculateMerchnatChargePercentage) && promoCode && promoCode.applicantType >= 0 && promoCode.applicantType <= 3) {
                isPromoGreator = true;
            } else if (promoCode && promoCode.applicantType === 4 && parseFloat(promoDiscountedAmount) > parseFloat(appChargesFromDriver)) {
                isPromoGreator = true;
            }

            if (deliveryType === 1) {
                let total = parseFloat(((totalProductsAmount + deliveryAmount + 0) - promoDiscountedAmount).toFixed(2));
                return {
                    driverAmount: driverAmount,
                    orderAmount: totalProductsAmount,
                    // deliveryAmount: deliveryAmount,
                    // deliveryChargesPerKm: deliveryChargesPerKm,
                    // deliveryAppChargesAmount: appChargesFromDriver,
                    totalAmount: total > 0 ? total : 0,
                    // totalAmount: parseFloat(((totalProductsAmount) - promoDiscountedAmount).toFixed(2)),
                    vatCharges: 0,
                    promoType: promoType,
                    isError,
                    isPromoGreator,
                    promoCodeDiscount: promoDiscountedAmount,
                    promoCodeId: promoCodeId,
                    promocodeName: promocodeName
                };
            } else {
                let total = parseFloat(((totalProductsAmount + deliveryAmount + 0) - promoDiscountedAmount).toFixed(2));
                return {
                    driverAmount: driverAmount,
                    orderAmount: totalProductsAmount,
                    // isDeliveryFree: isDeliveryFree,
                    deliveryAmount: deliveryAmount,
                    deliveryChargesPerKm: deliveryChargesPerKm,
                    deliveryAppChargesAmount: appChargesFromDriver,
                    totalAmount: total > 0 ? total : 0,
                    // totalAmount: parseFloat(((totalProductsAmount) - promoDiscountedAmount).toFixed(2)),
                    vatCharges: 0,
                    isError,
                    isPromoGreator,
                    promoType: promoType,
                    promoCodeDiscount: promoDiscountedAmount,
                    promoCodeId: promoCodeId,
                    promocodeName: promocodeName
                };
            }
        } else {

            deliveryAmount = 0;

            let vatChargesPercentage = adminSettings.vatChargesPercentage;
            let vatAmount = parseFloat((deliveryAmount * (vatChargesPercentage / 100)).toFixed(2));

            let promoDiscountedAmount = 0,
                promoType = 0,
                promoCodeId = null,
                promocodeName = '';

            if (promoCode) {
                promoCodeId = promoCode._id;
                promocodeName = promoCode.name;
                if (promoCode.applicantType >= 0 && promoCode.applicantType <= 3) {
                    promoType = 1;
                    if (promoCode.promoType === 0) {
                        if (discountAppliedOnAmount >= promoCode.maxDiscount) {
                            promoDiscountedAmount = promoCode.maxDiscount;
                        } else {
                            promoDiscountedAmount = discountAppliedOnAmount;
                        }
                    } else if (promoCode.promoType === 1) {
                        promoDiscountedAmount = discountAppliedOnAmount * (promoCode.percentage / 100);
                        if (discountAppliedOnAmount >= promoDiscountedAmount) {
                            if (promoDiscountedAmount >= promoCode.maxDiscount) {
                                if (discountAppliedOnAmount >= promoCode.maxDiscount) {
                                    promoDiscountedAmount = promoCode.maxDiscount;
                                } else {
                                    promoDiscountedAmount = discountAppliedOnAmount;
                                }
                            }
                        } else {
                            promoDiscountedAmount = discountAppliedOnAmount;
                        }
                    }
                } else if (promoCode.applicantType === 4) {
                    promoType = 2;
                    if (promoCode.promoType === 0) {
                        if (deliveryAmount >= promoCode.maxDiscount) {
                            promoDiscountedAmount = promoCode.maxDiscount;
                        } else {
                            promoDiscountedAmount = deliveryAmount;
                        }
                    } else if (promoCode.promoType === 1) {
                        promoDiscountedAmount = deliveryAmount * (promoCode.percentage / 100);
                        if (promoDiscountedAmount >= promoCode.maxDiscount) {
                            promoDiscountedAmount = promoCode.maxDiscount;
                        }
                    }

                    let newDeliveryAmount = parseFloat((deliveryAmount - promoDiscountedAmount).toFixed(2));
                    vatAmount = newDeliveryAmount * (vatChargesPercentage / 100);
                }
            }
            let calculateMerchnatChargePercentage = parseFloat(parseFloat(totalProductsAmount) / 100) * parseFloat(merchantChargePercentage),
                isPromoGreator = false;

            if (parseFloat(promoDiscountedAmount) > parseFloat(calculateMerchnatChargePercentage) && promoCode && promoCode.applicantType >= 0 && promoCode.applicantType <= 3) {
                isPromoGreator = true;
            } else if (promoCode && promoCode.applicantType === 4 && parseFloat(promoDiscountedAmount) > parseFloat(appChargesFromDriver)) {
                isPromoGreator = true;
            }

            if (deliveryType === 1) {
                return {
                    driverAmount: 0,
                    orderAmount: totalProductsAmount,
                    // deliveryAmount: deliveryAmount,
                    // deliveryChargesPerKm: deliveryChargesPerKm,
                    // deliveryAppChargesAmount: appChargesFromDriver,
                    // totalAmount: parseFloat(((totalProductsAmount + deliveryAmount + 0) - promoDiscountedAmount).toFixed(2)),
                    totalAmount: parseFloat(((totalProductsAmount) - promoDiscountedAmount).toFixed(2)),
                    vatCharges: 0,
                    promoType: promoType,
                    isError,
                    isPromoGreator,
                    promoCodeDiscount: promoDiscountedAmount,
                    promoCodeId: promoCodeId,
                    promocodeName: promocodeName
                };
            } else {
                // return null;
                return {
                    driverAmount: 0,
                    orderAmount: totalProductsAmount,
                    // deliveryAmount: deliveryAmount,
                    // deliveryChargesPerKm: deliveryChargesPerKm,
                    // deliveryAppChargesAmount: appChargesFromDriver,
                    // totalAmount: parseFloat(((totalProductsAmount + deliveryAmount + 0) - promoDiscountedAmount).toFixed(2)),
                    totalAmount: parseFloat(((totalProductsAmount) - promoDiscountedAmount).toFixed(2)),
                    vatCharges: 0,
                    promoType: promoType,
                    isError,
                    isPromoGreator,
                    promoCodeDiscount: promoDiscountedAmount,
                    promoCodeId: promoCodeId,
                    promocodeName: promocodeName
                };
            }
        }


    } catch (err) {
        throw err;
    }
};

let fetchGoogleResponseMethod = async (req, res, next) => {
        try {
            let originLat = parseFloat(req.query.originLat) || 0,
                originLng = parseFloat(req.query.originLng) || 0,
                destLat = parseFloat(req.query.destLat) || 0,
                destLng = parseFloat(req.query.destLng) || 0;

            let orderRadius = await settings.findOne({}, {
                nearByRadiusInKm: 1
            }).lean();

            request(`https://maps.googleapis.com/maps/api/directions/json?origin=${originLat},${originLng}&destination=${destLat},${destLng}&sensor=false&mode=driving&key=${config.googleMapsAPI}`, (error, response, body) => {
                console.error('error:', error); // Print the error if one occurred
                if (error) {
                    return next({
                        msgCode: 310103
                    });
                }
                body = JSON.parse(body);

                if (body.routes && body.routes[0] && body.routes[0].legs[0] && body.routes[0].legs[0].distance && body.routes[0].legs[0].distance.text) {

                    let distanceFound = parseFloat((body.routes[0].legs[0].distance.value).toFixed(2) / 1000);

                    if (distanceFound > orderRadius.nearByRadiusInKm) {
                        return next({
                            msgCode: 310106
                        });
                    }

                }

                return responseModule.successResponse(res, {
                    success: 1,
                    message: '',
                    data: {
                        geocoded_waypoints: body.geocoded_waypoints,
                        routes: body.routes
                    }
                });
            });
        } catch (err) {
            return next({
                msgCode: 310103
            });
        }
    },
    sendPreOrderCheckResponse = (req, res, next) => {
        let isProceed = true,
            message = '',
            block = false;

        if (req.isMerchantTimeValid && !req.isSingleMerchant) {
            isProceed = false;
            message = 'One of vendor is closed now. Please remove the products to proceed.';
            block = true;
        } else if (req.isMerchantTimeValid && req.isSingleMerchant && req.isAllowPreOrder == true) {
            isProceed = false;
            message = 'Vendor is closed. Your order will be Pre order. Do you want to Proceed?';
            block = false;
        } else if (req.isMerchantTimeValid && req.isAllowPreOrder === false) {
            isProceed = false;
            message = 'Vendor is closed. Please try again later.';
            block = true;
        } else {
            isProceed = true;
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Preorder response success',
            data: {
                isProceed: true,
                message,
                block
            }
        });
    },
    cancelOrder = async (req, res, next) => {

        try {
            let orderId = req.body.orderId;

            let order = await orders.findOneAndUpdate({
                _id: orderId
            }, {
                $set: {
                    status: 8,
                    statusText: config.orderStatuses[8],
                    'products.$[].status': config.orderStatusesNumbers[8],
                    'products.$[].statusText': config.orderStatuses[8],
                }
            });

            await stripeLib.cancelTransaction(order.amounts.userChargedId);

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Order cancelled successfully.',
                data: {
                    order
                }
            });
        } catch (err) {
            console.log(err);
            throw {
                msgCode: 310108
            };
        }
    };

module.exports = {
    getPackageSizes,
    customPickUp,
    customPickUpOrder,
    checkoutOrder,
    confirmOrder,
    updateInstructions,
    removeProductFromOrder,
    fetchInstructions,
    updateDeliveryAddressOfOrder,
    fetchOrdersList,
    fetchOrdersDetails,
    giverTipToDriverMethod,
    rateOrder,
    fetchUnRatedOrders,
    orderRateDismiss,
    checkRoute,
    makeTransaction,
    isPromoCodeApplied,
    isValidProducts,
    isPreOrderExist,
    isPaymentMethodExists,
    isDefaultAddressSelected,
    isUserPaymentMethodExists,
    getOrderCalculations,
    isProductDetailsExists,
    isYourCurrentCityExist,
    orderPostMethod,
    isUserPaymentMethod,
    manageStockAvailabilityMethod,
    stripCreateUserTransection,
    fetchGoogleResponseMethod,
    sendPreOrderCheckResponse,
    cancelOrder
};